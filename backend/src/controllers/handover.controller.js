import mongoose from 'mongoose';
import Collection from '../models/Collection.js';
import Bank from '../models/Bank.js';
import User from '../models/User.js';
import { emitToRoom } from '../config/socket.js';

/**
 * TL Custody Ledger — sum of all approved_by_tl collections for banks managed by this TL.
 * This represents money physically with the TL, not yet handed to admin.
 */
export const getTLLedger = async (req, res) => {
  try {
    const managedBanks = await Bank.find({ managedByTeamLeader: req.user._id }).select('_id');
    const bankIds = managedBanks.map(b => b._id);

    const custodyCollections = await Collection.find({
      bankId: { $in: bankIds },
      status: 'approved_by_tl',
    })
      .populate('bankId', 'bankCode ownerName ownerPhone ownerEmail')
      .populate('submittedBy', 'name phone email')
      .sort({ tlReviewedAt: -1 });

    const totalInCustody = custodyCollections.reduce((acc, col) => acc + col.grandTotal, 0);

    res.json({
      collections: custodyCollections,
      totalInCustody,
      count: custodyCollections.length,
    });
  } catch (error) {
    res.status(500).json({ message: 'কাস্টডি লেজার লোড করতে সমস্যা।', error: error.message });
  }
};

/**
 * TL submits a batch handover to admin.
 * Sets selected collections to status: 'pending_admin_settlement'.
 * Uses MongoDB transaction + status-guard.
 */
export const submitHandoverRequest = async (req, res) => {
  const { collectionIds } = req.body;

  if (!collectionIds || !Array.isArray(collectionIds) || collectionIds.length === 0) {
    return res.status(400).json({ message: 'কমপক্ষে একটি সংগ্রহ নির্বাচন করুন।' });
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    // Verify all collections belong to banks managed by this TL and are in approved_by_tl status
    const managedBanks = await Bank.find({ managedByTeamLeader: req.user._id }).select('_id');
    const managedBankIds = new Set(managedBanks.map(b => b._id.toString()));

    const collections = await Collection.find({
      _id: { $in: collectionIds },
      status: 'approved_by_tl',
    }).session(session);

    if (collections.length !== collectionIds.length) {
      await session.abortTransaction();
      return res.status(400).json({
        message: `${collectionIds.length}টির মধ্যে ${collections.length}টি পাওয়া গেছে। কিছু ইতিমধ্যে হস্তান্তরিত হয়ে থাকতে পারে।`,
      });
    }

    // Check all belong to TL's managed banks
    for (const col of collections) {
      if (!managedBankIds.has(col.bankId.toString())) {
        await session.abortTransaction();
        return res.status(403).json({ message: 'কিছু সংগ্রহ আপনার পরিচালিত ব্যাংকের অন্তর্গত নয়।' });
      }
    }

    // Update all selected collections
    const now = new Date();
    await Collection.updateMany(
      {
        _id: { $in: collectionIds },
        status: 'approved_by_tl',
      },
      {
        $set: {
          status: 'pending_admin_settlement',
          handoverRequestedAt: now,
        },
      },
      { session }
    );

    await session.commitTransaction();

    const batchTotal = collections.reduce((sum, c) => sum + c.grandTotal, 0);
    emitToRoom('admin', 'collection:handover_requested', {
      collectionIds,
      teamLeaderId: req.user._id,
      teamLeaderName: req.user.name,
      batchTotal,
    });

    res.json({
      message: `${collections.length}টি সংগ্রহ সফলভাবে হস্তান্তর করা হয়েছে।`,
      count: collections.length,
      handoverRequestedAt: now,
    });
  } catch (error) {
    await session.abortTransaction();
    res.status(500).json({ message: 'হস্তান্তর জমা দিতে সমস্যা।', error: error.message });
  } finally {
    session.endSession();
  }
};

/**
 * Admin sees all incoming handover requests grouped by team leader.
 */
export const getAdminHandoverRequests = async (req, res) => {
  try {
    const pendingCollections = await Collection.find({
      status: 'pending_admin_settlement',
      handoverAcceptedAt: null, // Not yet accepted by admin
    })
      .populate('bankId', 'bankCode ownerName ownerPhone ownerEmail managedByTeamLeader')
      .populate('submittedBy', 'name phone email')
      .sort({ handoverRequestedAt: -1 });

    // Group by team leader
    const grouped = {};
    for (const col of pendingCollections) {
      const tlId = col.bankId?.managedByTeamLeader?.toString() || 'unassigned';
      if (!grouped[tlId]) {
        grouped[tlId] = {
          teamLeaderId: tlId,
          teamLeaderName: '', // Will fill below
          collections: [],
          batchTotal: 0,
        };
      }
      grouped[tlId].collections.push(col);
      grouped[tlId].batchTotal += col.grandTotal;
    }

    // Fill team leader names
    const tlIds = Object.keys(grouped).filter(id => id !== 'unassigned');
    if (tlIds.length > 0) {
      const leaders = await User.find({ _id: { $in: tlIds } }).select('name phone email');
      const leaderMap = {};
      leaders.forEach(l => { leaderMap[l._id.toString()] = l; });

      for (const tlId of tlIds) {
        if (leaderMap[tlId]) {
          grouped[tlId].teamLeaderName = leaderMap[tlId].name;
          grouped[tlId].teamLeaderPhone = leaderMap[tlId].phone;
          grouped[tlId].teamLeaderEmail = leaderMap[tlId].email;
        }
      }
    }

    res.json(Object.values(grouped));
  } catch (error) {
    res.status(500).json({ message: 'হস্তান্তর অনুরোধ লোড করতে সমস্যা।', error: error.message });
  }
};

/**
 * Admin accepts a handover batch from a specific team leader.
 * Uses findOneAndUpdate with handoverAcceptedAt: null guard to prevent double-accepting.
 */
export const acceptHandoverBatch = async (req, res) => {
  const { teamLeaderId } = req.params;
  const { collectionIds } = req.body;

  if (!collectionIds || !Array.isArray(collectionIds) || collectionIds.length === 0) {
    return res.status(400).json({ message: 'কমপক্ষে একটি সংগ্রহ নির্বাচন করুন।' });
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    // Verify all collections are pending_admin_settlement, from the specified TL, and NOT already accepted
    const managedBanks = await Bank.find({ managedByTeamLeader: teamLeaderId }).select('_id');
    const managedBankIds = new Set(managedBanks.map(b => b._id.toString()));

    const now = new Date();
    let acceptedCount = 0;

    for (const colId of collectionIds) {
      const updated = await Collection.findOneAndUpdate(
        {
          _id: colId,
          status: 'pending_admin_settlement',
          handoverAcceptedAt: null, // Guard: only accept if not already accepted
        },
        {
          $set: {
            handoverAcceptedBy: req.user._id,
            handoverAcceptedAt: now,
          },
        },
        { new: true, session }
      );

      if (updated) {
        // Verify it belongs to the specified TL's bank
        if (!managedBankIds.has(updated.bankId.toString())) {
          await session.abortTransaction();
          return res.status(403).json({ message: 'কিছু সংগ্রহ নির্দিষ্ট টিম লিডারের ব্যাংকের অন্তর্গত নয়।' });
        }
        acceptedCount++;
      }
    }

    if (acceptedCount === 0) {
      await session.abortTransaction();
      return res.status(409).json({ message: 'কোনো নতুন অনুরোধ গ্রহণ করা সম্ভব হয়নি। ইতিমধ্যে গ্রহণ করা হয়ে থাকতে পারে।' });
    }

    await session.commitTransaction();

    emitToRoom([`teamleader:${teamLeaderId}`, 'admin'], 'collection:handover_accepted', {
      collectionIds,
      teamLeaderId,
    });

    res.json({
      message: `${acceptedCount}টি সংগ্রহ সফলভাবে গ্রহণ করা হয়েছে।`,
      acceptedCount,
      handoverAcceptedAt: now,
    });
  } catch (error) {
    await session.abortTransaction();
    res.status(500).json({ message: 'হস্তান্তর গ্রহণ করতে সমস্যা।', error: error.message });
  } finally {
    session.endSession();
  }
};
