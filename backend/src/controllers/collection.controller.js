import mongoose from 'mongoose';
import Collection from '../models/Collection.js';
import Bank from '../models/Bank.js';

import { SETTLEMENT_DEADLINE_DAYS } from '../config/constants.js';
import { emitToRoom } from '../config/socket.js';

/**
 * Donor (or TL/admin on behalf) submits a collection request.
 * Creates a Collection with status: 'pending_tl_approval'.
 * grandTotal is always server-computed.
 * Does NOT mark Bank as collected yet.
 * 
 * RULE: Only one pending_tl_approval collection is allowed per bank at a time.
 * If one already exists, the donor must edit it instead of creating a new one.
 */
export const submitCollectionRequest = async (req, res) => {
  const { bankId, denominations, tornNoteAmount, invalidNoteAmount, collectionDate } = req.body;

  try {
    if (!bankId) {
      return res.status(400).json({ message: 'bankId is required.' });
    }

    const bank = await Bank.findById(bankId);
    if (!bank) {
      return res.status(404).json({ message: 'Bank not found.' });
    }

    if (bank.status === 'collected') {
      return res.status(400).json({ message: 'এই ব্যাংকটি ইতিমধ্যে সংগ্রহ ও টিএল দ্বারা অনুমোদিত হয়েছে। নতুন সাইকেলের জন্য নতুন ব্যাংক কোড প্রয়োজন।' });
    }

    // RBAC: donor must own the bank or be its referrer; TL/admin have broader access
    const userId = req.user._id.toString();
    if (req.user.role === 'donor') {
      const isOwner =
        bank.ownerEmail.toLowerCase() === req.user.email.toLowerCase() ||
        bank.ownerPhone === req.user.phone;
      const isReferrer = bank.referredBy && bank.referredBy.toString() === userId;

      if (!isOwner && !isReferrer) {
        return res.status(403).json({ message: 'আপনার এই ব্যাংকে সংগ্রহ অনুরোধ জমা দেওয়ার অনুমতি নেই।' });
      }
    } else if (req.user.role === 'team_leader') {
      if (bank.managedByTeamLeader.toString() !== userId) {
        return res.status(403).json({ message: 'আপনি এই ব্যাংক পরিচালনা করেন না।' });
      }
    }
    // team_leader_head can submit for any bank

    // GUARD: Block duplicate — only one pending request per bank at a time
    const existingPending = await Collection.findOne({
      bankId,
      status: 'pending_tl_approval',
    });

    if (existingPending) {
      return res.status(409).json({
        message: 'এই ব্যাংকের জন্য ইতিমধ্যে একটি পেন্ডিং অনুরোধ আছে। অনুগ্রহ করে সেটি সম্পাদনা করুন।',
        existingCollectionId: existingPending._id,
      });
    }

    const dateOfCollection = collectionDate ? new Date(collectionDate) : new Date();

    const collection = await Collection.create({
      bankId,
      bankCode: bank.bankCode,
      collectionDate: dateOfCollection,
      denominations: denominations || {},
      tornNoteAmount: tornNoteAmount || 0,
      invalidNoteAmount: invalidNoteAmount || 0,
      submittedBy: req.user._id,
      status: 'pending_tl_approval',
      isBeingEdited: false,
    });

    const populated = await Collection.findById(collection._id)
      .populate('submittedBy', 'name email phone')
      .populate('bankId', 'bankCode ownerName ownerPhone ownerEmail');

    // Socket emit: collection:request_created
    if (bank.managedByTeamLeader) {
      emitToRoom(`teamleader:${bank.managedByTeamLeader}`, 'collection:request_created', {
        collectionId: collection._id,
        bankId: bank._id,
        bankCode: bank.bankCode,
        donorName: bank.ownerName,
        grandTotal: collection.grandTotal,
      });
    }

    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: 'সংগ্রহ অনুরোধ জমা দিতে সমস্যা হয়েছে।', error: error.message });
  }
};

/**
 * Donor starts editing a pending collection request.
 * Sets isBeingEdited: true, which blocks TL from approving/rejecting.
 */
export const startEditingCollection = async (req, res) => {
  const { id } = req.params;

  try {
    const collection = await Collection.findById(id).populate('bankId');
    if (!collection) {
      return res.status(404).json({ message: 'Collection not found.' });
    }

    if (collection.status !== 'pending_tl_approval') {
      return res.status(400).json({ message: 'শুধুমাত্র পেন্ডিং অনুরোধ সম্পাদনা করা যায়।' });
    }

    // RBAC: only the submitter or bank owner can edit
    const userId = req.user._id.toString();
    if (req.user.role === 'donor') {
      const bank = collection.bankId;
      const isOwner =
        bank.ownerEmail.toLowerCase() === req.user.email.toLowerCase() ||
        bank.ownerPhone === req.user.phone;
      const isSubmitter = collection.submittedBy.toString() === userId;

      if (!isOwner && !isSubmitter) {
        return res.status(403).json({ message: 'আপনার এই অনুরোধ সম্পাদনার অনুমতি নেই।' });
      }
    }

    await Collection.updateOne({ _id: id }, { $set: { isBeingEdited: true, editingStartedAt: new Date() } });

    if (collection.bankId?.managedByTeamLeader) {
      emitToRoom(`teamleader:${collection.bankId.managedByTeamLeader}`, 'collection:editing_started', {
        collectionId: collection._id,
        bankCode: collection.bankCode,
      });
    }

    res.json({ message: 'সম্পাদনা মোড চালু হয়েছে।', isBeingEdited: true });
  } catch (error) {
    res.status(500).json({ message: 'সম্পাদনা শুরু করতে সমস্যা হয়েছে।', error: error.message });
  }
};

/**
 * Donor saves updated denominations for a pending collection request.
 * Sets isBeingEdited: false, allowing TL to approve/reject again.
 */
export const updateCollectionRequest = async (req, res) => {
  const { id } = req.params;
  const { denominations, tornNoteAmount, invalidNoteAmount } = req.body;

  try {
    const collection = await Collection.findById(id).populate('bankId');
    if (!collection) {
      return res.status(404).json({ message: 'Collection not found.' });
    }

    if (collection.status !== 'pending_tl_approval') {
      return res.status(400).json({ message: 'শুধুমাত্র পেন্ডিং অনুরোধ সম্পাদনা করা যায়।' });
    }

    // RBAC: only the submitter or bank owner can update
    const userId = req.user._id.toString();
    if (req.user.role === 'donor') {
      const bank = collection.bankId;
      const isOwner =
        bank.ownerEmail.toLowerCase() === req.user.email.toLowerCase() ||
        bank.ownerPhone === req.user.phone;
      const isSubmitter = collection.submittedBy.toString() === userId;

      if (!isOwner && !isSubmitter) {
        return res.status(403).json({ message: 'আপনার এই অনুরোধ সম্পাদনার অনুমতি নেই।' });
      }
    }

    // Update the collection: set new denominations and unlock editing
    collection.denominations = denominations || collection.denominations;
    collection.tornNoteAmount = tornNoteAmount !== undefined ? tornNoteAmount : collection.tornNoteAmount;
    collection.invalidNoteAmount = invalidNoteAmount !== undefined ? invalidNoteAmount : collection.invalidNoteAmount;
    collection.isBeingEdited = false;
    collection.editingStartedAt = null;

    // pre-save hook recalculates grandTotal
    await collection.save();

    const populated = await Collection.findById(id)
      .populate('submittedBy', 'name email phone')
      .populate('bankId', 'bankCode ownerName ownerPhone ownerEmail');

    if (collection.bankId?.managedByTeamLeader) {
      const tlRoom = `teamleader:${collection.bankId.managedByTeamLeader}`;
      emitToRoom(tlRoom, 'collection:editing_stopped', { collectionId: collection._id, bankCode: collection.bankCode });
      emitToRoom(tlRoom, 'collection:request_updated', { collectionId: collection._id, grandTotal: collection.grandTotal, bankCode: collection.bankCode });
    }

    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: 'অনুরোধ আপডেট করতে সমস্যা হয়েছে।', error: error.message });
  }
};

/**
 * Team Leader approves a collection request.
 * TL can optionally submit corrected denomination values — grandTotal is always recomputed server-side.
 * Uses findOneAndUpdate with status-guard to prevent race conditions.
 * Inside MongoDB transaction: updates Collection + Bank status.
 * 
 * GUARD: Cannot approve while donor is editing (isBeingEdited: true).
 */
export const approveCollection = async (req, res) => {
  const { id } = req.params;
  const { denominations, tornNoteAmount, invalidNoteAmount } = req.body;

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    // Load the collection to verify bank ownership
    const existing = await Collection.findById(id).populate('bankId');
    if (!existing) {
      await session.abortTransaction();
      return res.status(404).json({ message: 'Collection not found.' });
    }

    // RBAC: only TL who manages this bank (or head admin)
    if (req.user.role === 'team_leader') {
      if (!existing.bankId || existing.bankId.managedByTeamLeader.toString() !== req.user._id.toString()) {
        await session.abortTransaction();
        return res.status(403).json({ message: 'আপনি এই ব্যাংক পরিচালনা করেন না।' });
      }
    } else if (req.user.role !== 'team_leader_head') {
      await session.abortTransaction();
      return res.status(403).json({ message: 'শুধুমাত্র টিম লিডার বা প্রধান সমন্বয়কারী অনুমোদন করতে পারেন।' });
    }

    // Build update — TL may have corrected denominations
    const updateFields = {
      status: 'approved_by_tl',
      tlReviewedBy: req.user._id,
      tlReviewedAt: new Date(),
      donorSettlementDeadline: new Date(Date.now() + SETTLEMENT_DEADLINE_DAYS * 24 * 60 * 60 * 1000),
      isBeingEdited: false,
      editingStartedAt: null,
    };

    // If TL provides corrected denominations, apply them
    if (denominations) {
      updateFields.denominations = denominations;
    }
    if (tornNoteAmount !== undefined) {
      updateFields.tornNoteAmount = tornNoteAmount;
    }
    if (invalidNoteAmount !== undefined) {
      updateFields.invalidNoteAmount = invalidNoteAmount;
    }

    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);

    // Status-guard + editing-guard: only approve if pending AND not being edited (or edit timed out)
    const updated = await Collection.findOneAndUpdate(
      { 
        _id: id, 
        status: 'pending_tl_approval', 
        $or: [
          { isBeingEdited: { $ne: true } },
          { isBeingEdited: true, editingStartedAt: { $lt: fiveMinutesAgo } }
        ]
      },
      { $set: updateFields },
      { new: true, session }
    );

    if (!updated) {
      await session.abortTransaction();
      // Check if it's because donor is editing
      const check = await Collection.findById(id);
      if (check && check.isBeingEdited && check.editingStartedAt >= fiveMinutesAgo) {
        return res.status(409).json({ message: 'দাতা বর্তমানে এই অনুরোধটি সম্পাদনা করছেন। সম্পাদনা শেষ হলে অনুমোদন করুন।' });
      }
      return res.status(409).json({ message: 'এই অনুরোধটি ইতিমধ্যে প্রক্রিয়া করা হয়েছে বা পাওয়া যায়নি।' });
    }

    // Recompute grandTotal server-side (the pre-save hook doesn't fire on findOneAndUpdate)
    const dens = updated.denominations;
    dens.tk5.total = (dens.tk5.count || 0) * 5;
    dens.tk10.total = (dens.tk10.count || 0) * 10;
    dens.tk20.total = (dens.tk20.count || 0) * 20;
    dens.tk50.total = (dens.tk50.count || 0) * 50;
    dens.tk100.total = (dens.tk100.count || 0) * 100;
    dens.tk500.total = (dens.tk500.count || 0) * 500;
    dens.tk1000.total = (dens.tk1000.count || 0) * 1000;
    if (!dens.coin.total || dens.coin.total === 0) {
      dens.coin.total = (dens.coin.count || 0) * 1;
    }
    const grandTotal =
      (dens.coin.total || 0) + (dens.tk5.total || 0) + (dens.tk10.total || 0) +
      (dens.tk20.total || 0) + (dens.tk50.total || 0) + (dens.tk100.total || 0) +
      (dens.tk500.total || 0) + (dens.tk1000.total || 0) +
      (updated.tornNoteAmount || 0) + (updated.invalidNoteAmount || 0);

    await Collection.updateOne(
      { _id: id },
      { $set: { denominations: dens, grandTotal } },
      { session }
    );

    // Update the linked Bank: status → collected, lastCollectionDate → now
    await Bank.findOneAndUpdate(
      { _id: updated.bankId },
      { $set: { status: 'collected', lastCollectionDate: new Date() } },
      { session }
    );

    await session.commitTransaction();

    const populated = await Collection.findById(id)
      .populate('submittedBy', 'name email phone')
      .populate('tlReviewedBy', 'name email phone')
      .populate('bankId', 'bankCode ownerName ownerPhone ownerEmail');

    // Socket emit: collection:approved
    const targetRooms = [`donor:${updated.submittedBy.toString()}`, 'admin'];
    if (existing.bankId?.referredBy) {
      targetRooms.push(`donor:${existing.bankId.referredBy.toString()}`);
    }
    emitToRoom(targetRooms, 'collection:approved', {
      collectionId: updated._id,
      bankCode: updated.bankCode,
      grandTotal,
      donorSettlementDeadline: updated.donorSettlementDeadline,
    });

    res.json(populated);
  } catch (error) {
    await session.abortTransaction();
    res.status(500).json({ message: 'অনুমোদন করতে সমস্যা হয়েছে।', error: error.message });
  } finally {
    session.endSession();
  }
};

/**
 * Team Leader rejects a collection request.
 * Uses findOneAndUpdate with status-guard.
 * 
 * GUARD: Cannot reject while donor is editing (isBeingEdited: true).
 */
export const rejectCollection = async (req, res) => {
  const { id } = req.params;
  const { tlRejectionReason } = req.body;

  try {
    if (!tlRejectionReason || !tlRejectionReason.trim()) {
      return res.status(400).json({ message: 'প্রত্যাখ্যানের কারণ প্রদান করুন।' });
    }

    // Load collection to verify access
    const existing = await Collection.findById(id).populate('bankId');
    if (!existing) {
      return res.status(404).json({ message: 'Collection not found.' });
    }

    // RBAC
    if (req.user.role === 'team_leader') {
      if (!existing.bankId || existing.bankId.managedByTeamLeader.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'আপনি এই ব্যাংক পরিচালনা করেন না।' });
      }
    } else if (req.user.role !== 'team_leader_head') {
      return res.status(403).json({ message: 'শুধুমাত্র টিম লিডার বা প্রধান সমন্বয়কারী প্রত্যাখ্যান করতে পারেন।' });
    }

    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);

    // Status-guard + editing-guard
    const updated = await Collection.findOneAndUpdate(
      { 
        _id: id, 
        status: 'pending_tl_approval', 
        $or: [
          { isBeingEdited: { $ne: true } },
          { isBeingEdited: true, editingStartedAt: { $lt: fiveMinutesAgo } }
        ]
      },
      {
        $set: {
          status: 'rejected_by_tl',
          tlRejectionReason: tlRejectionReason.trim(),
          tlReviewedBy: req.user._id,
          tlReviewedAt: new Date(),
          isBeingEdited: false,
          editingStartedAt: null,
        },
      },
      { new: true }
    );

    if (!updated) {
      // Check if it's because donor is editing
      const check = await Collection.findById(id);
      if (check && check.isBeingEdited && check.editingStartedAt >= fiveMinutesAgo) {
        return res.status(409).json({ message: 'দাতা বর্তমানে এই অনুরোধটি সম্পাদনা করছেন। সম্পাদনা শেষ হলে প্রত্যাখ্যান করুন।' });
      }
      return res.status(409).json({ message: 'এই অনুরোধটি ইতিমধ্যে প্রক্রিয়া করা হয়েছে বা পাওয়া যায়নি।' });
    }

    const populated = await Collection.findById(id)
      .populate('submittedBy', 'name email phone')
      .populate('tlReviewedBy', 'name email phone')
      .populate('bankId', 'bankCode ownerName ownerPhone ownerEmail');

    // Socket emit: collection:rejected
    const rejectRooms = [`donor:${updated.submittedBy.toString()}`];
    if (existing.bankId?.referredBy) {
      rejectRooms.push(`donor:${existing.bankId.referredBy.toString()}`);
    }
    emitToRoom(rejectRooms, 'collection:rejected', {
      collectionId: updated._id,
      bankCode: updated.bankCode,
      tlRejectionReason: updated.tlRejectionReason,
    });

    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: 'প্রত্যাখ্যান করতে সমস্যা হয়েছে।', error: error.message });
  }
};

/**
 * Get pending collection requests for the current TL's managed banks.
 * Includes isBeingEdited flag so TL can see editing status.
 */
export const getPendingCollections = async (req, res) => {
  try {
    let bankFilter = {};

    if (req.user.role === 'team_leader') {
      // Get all bank IDs managed by this TL
      const managedBanks = await Bank.find({ managedByTeamLeader: req.user._id }).select('_id');
      const bankIds = managedBanks.map(b => b._id);
      bankFilter = { bankId: { $in: bankIds } };
    }
    // team_leader_head sees all pending

    const pending = await Collection.find({
      ...bankFilter,
      status: 'pending_tl_approval',
    })
      .populate('submittedBy', 'name email phone')
      .populate('bankId', 'bankCode ownerName ownerPhone ownerEmail managedByTeamLeader')
      .sort({ createdAt: -1 });

    res.json(pending);
  } catch (error) {
    res.status(500).json({ message: 'পেন্ডিং অনুরোধ লোড করতে সমস্যা।', error: error.message });
  }
};

/**
 * Get collections by bank (existing endpoint, updated to include new fields).
 */
export const getCollectionsByBank = async (req, res) => {
  try {
    const collections = await Collection.find({ bankId: req.params.id })
      .populate('submittedBy', 'name email phone')
      .populate('tlReviewedBy', 'name email phone')
      .sort({ collectionDate: -1 });

    res.json(collections);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching collections', error: error.message });
  }
};
