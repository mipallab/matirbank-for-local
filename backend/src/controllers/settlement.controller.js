import Collection from '../models/Collection.js';
import Bank from '../models/Bank.js';
import { emitToRoom } from '../config/socket.js';

/**
 * GET /api/settlement/admin
 * RBAC: team_leader_head only
 * Returns all collections pending admin settlement (status: 'pending_admin_settlement')
 * plus summary counts.
 */
export const getAdminSettlementView = async (req, res) => {
  try {
    const pendingCollections = await Collection.find({ status: 'pending_admin_settlement' })
      .populate('submittedBy', 'name email phone')
      .populate('bankId', 'bankCode ownerName ownerPhone ownerEmail managedByTeamLeader')
      .populate('tlReviewedBy', 'name email phone')
      .populate('handoverAcceptedBy', 'name email phone')
      .sort({ handoverAcceptedAt: -1, createdAt: -1 });

    const totalPendingAmount = pendingCollections.reduce((sum, c) => sum + (c.grandTotal || 0), 0);

    res.json({
      count: pendingCollections.length,
      totalPendingAmount,
      collections: pendingCollections,
    });
  } catch (error) {
    res.status(500).json({ message: 'নিষ্পত্তি ডেটা পেতে সমস্যা হয়েছে।', error: error.message });
  }
};

/**
 * GET /api/settlement/team-leader
 * RBAC: team_leader or team_leader_head
 * Returns collections for banks managed by the TL that are approved/pending/settled.
 */
export const getTeamLeaderSettlementView = async (req, res) => {
  try {
    const isHead = req.user.role === 'team_leader_head';
    
    // Find banks managed by this TL
    let bankQuery = {};
    if (!isHead) {
      bankQuery = { managedByTeamLeader: req.user._id };
    }
    const banks = await Bank.find(bankQuery).select('_id');
    const bankIds = banks.map(b => b._id);

    const collections = await Collection.find({
      bankId: { $in: bankIds },
      status: { $in: ['approved_by_tl', 'pending_admin_settlement', 'settled_with_admin'] },
    })
      .populate('submittedBy', 'name email phone')
      .populate('bankId', 'bankCode ownerName ownerPhone ownerEmail')
      .populate('tlReviewedBy', 'name email phone')
      .populate('mrApprovedBy', 'name email phone')
      .sort({ createdAt: -1 });

    res.json({
      count: collections.length,
      collections,
    });
  } catch (error) {
    res.status(500).json({ message: 'টিম লিডার নিষ্পত্তি ডেটা পেতে সমস্যা হয়েছে।', error: error.message });
  }
};

/**
 * PATCH /api/settlement/:id/single
 * RBAC: team_leader_head only
 * Body: { mrNumber }
 * Settles a single collection by assigning MR Number.
 */
export const settleSingleMR = async (req, res) => {
  const { id } = req.params;
  const { mrNumber } = req.body;

  try {
    if (!mrNumber || typeof mrNumber !== 'string' || !mrNumber.trim()) {
      return res.status(400).json({ message: 'সঠিক মানি রিসিট (MR) নম্বর আবশ্যক।' });
    }

    const trimmedMR = mrNumber.trim();

    // Check uniqueness
    const existingMR = await Collection.findOne({ mrNumber: trimmedMR });
    if (existingMR && existingMR._id.toString() !== id) {
      return res.status(400).json({ message: `MR নম্বর '${trimmedMR}' ইতিমধ্যে ব্যবহৃত হয়েছে।` });
    }

    const collection = await Collection.findById(id).populate('bankId');
    if (!collection) {
      return res.status(404).json({ message: 'কালেকশন রেকর্ডটি পাওয়া যায়নি।' });
    }

    if (collection.status !== 'pending_admin_settlement') {
      return res.status(400).json({ message: 'শুধুমাত্র পেন্ডিং অ্যাডমিন হ্যান্ডওভার কালেকশন নিষ্পত্তি করা সম্ভব।' });
    }

    collection.status = 'settled_with_admin';
    collection.mrNumber = trimmedMR;
    collection.mrApprovedBy = req.user._id;
    collection.mrApprovedAt = new Date();

    await collection.save();

    const updated = await Collection.findById(id)
      .populate('submittedBy', 'name email phone')
      .populate('bankId', 'bankCode ownerName ownerPhone ownerEmail managedByTeamLeader referredBy')
      .populate('mrApprovedBy', 'name email phone');

    // Socket emit: collection:settled
    const targetRooms = [`donor:${updated.submittedBy._id.toString()}`, 'admin'];
    if (updated.bankId?.managedByTeamLeader) {
      targetRooms.push(`teamleader:${updated.bankId.managedByTeamLeader.toString()}`);
    }
    if (updated.bankId?.referredBy) {
      targetRooms.push(`donor:${updated.bankId.referredBy.toString()}`);
    }
    emitToRoom(targetRooms, 'collection:settled', {
      collectionId: updated._id,
      bankCode: updated.bankCode,
      mrNumber: updated.mrNumber,
      grandTotal: updated.grandTotal,
    });

    res.json({ message: 'সফলভাবে নিষ্পত্তি সম্পন্ন হয়েছে।', collection: updated });
  } catch (error) {
    res.status(500).json({ message: 'নিষ্পত্তি সম্পন্ন করতে সমস্যা হয়েছে।', error: error.message });
  }
};

/**
 * POST /api/settlement/bulk
 * RBAC: team_leader_head only
 * Body: { settlements: [ { collectionId, mrNumber }, ... ] }
 * MR Number must be unique per collection.
 * Returns per-row success/failure report.
 */
export const bulkSettleMR = async (req, res) => {
  const { settlements } = req.body;

  try {
    if (!Array.isArray(settlements) || settlements.length === 0) {
      return res.status(400).json({ message: 'নিষ্পত্তির অনুরোধের তালিকা আবশ্যক।' });
    }

    // 1. Check for blank or duplicate MR numbers inside the batch
    const mrSet = new Set();
    const batchErrors = [];

    for (let i = 0; i < settlements.length; i++) {
      const item = settlements[i];
      if (!item.collectionId || !item.mrNumber || !item.mrNumber.trim()) {
        batchErrors.push({ collectionId: item.collectionId, mrNumber: item.mrNumber, success: false, message: 'MR নম্বর খালি রাখা যাবে না।' });
        continue;
      }
      const trimmed = item.mrNumber.trim();
      if (mrSet.has(trimmed)) {
        batchErrors.push({ collectionId: item.collectionId, mrNumber: trimmed, success: false, message: `ব্যাচের মধ্যে '${trimmed}' MR নম্বরটি ডুপ্লিকেট।` });
      } else {
        mrSet.add(trimmed);
      }
    }

    // 2. Query existing DB MR numbers to prevent DB duplicates
    const mrList = Array.from(mrSet);
    const existingInDB = await Collection.find({ mrNumber: { $in: mrList } }).select('mrNumber _id');
    const existingMRMap = new Map();
    existingInDB.forEach(doc => existingMRMap.set(doc.mrNumber, doc._id.toString()));

    const results = [];

    for (const item of settlements) {
      const trimmedMR = (item.mrNumber || '').trim();

      // Check if it already failed batch check
      const batchErr = batchErrors.find(e => e.collectionId === item.collectionId);
      if (batchErr) {
        results.push(batchErr);
        continue;
      }

      // Check if MR exists in DB for a different collection
      if (existingMRMap.has(trimmedMR) && existingMRMap.get(trimmedMR) !== item.collectionId) {
        results.push({
          collectionId: item.collectionId,
          mrNumber: trimmedMR,
          success: false,
          message: `MR নম্বর '${trimmedMR}' ডাটাবেসে আগেই সংরক্ষিত আছে।`,
        });
        continue;
      }

      try {
        const collection = await Collection.findById(item.collectionId).populate('bankId');
        if (!collection) {
          results.push({ collectionId: item.collectionId, mrNumber: trimmedMR, success: false, message: 'কালেকশন পাওয়া যায়নি।' });
          continue;
        }

        if (collection.status !== 'pending_admin_settlement') {
          results.push({ collectionId: item.collectionId, mrNumber: trimmedMR, success: false, message: `স্ট্যাটাস '${collection.status}' নিষ্পত্তিযোগ্য নয়।` });
          continue;
        }

        collection.status = 'settled_with_admin';
        collection.mrNumber = trimmedMR;
        collection.mrApprovedBy = req.user._id;
        collection.mrApprovedAt = new Date();

        await collection.save();

        // Socket emit: collection:settled
        const targetRooms = [`donor:${collection.submittedBy.toString()}`, 'admin'];
        if (collection.bankId?.managedByTeamLeader) {
          targetRooms.push(`teamleader:${collection.bankId.managedByTeamLeader.toString()}`);
        }
        if (collection.bankId?.referredBy) {
          targetRooms.push(`donor:${collection.bankId.referredBy.toString()}`);
        }
        emitToRoom(targetRooms, 'collection:settled', {
          collectionId: collection._id,
          bankCode: collection.bankCode,
          mrNumber: collection.mrNumber,
          grandTotal: collection.grandTotal,
        });

        results.push({
          collectionId: item.collectionId,
          mrNumber: trimmedMR,
          success: true,
          message: 'সফলভাবে নিষ্পত্তি হয়েছে।',
        });
      } catch (err) {
        results.push({
          collectionId: item.collectionId,
          mrNumber: trimmedMR,
          success: false,
          message: err.message,
        });
      }
    }

    const successCount = results.filter(r => r.success).length;

    res.json({
      message: `${settlements.length} টির মধ্যে ${successCount} টি কালেকশন সফলভাবে নিষ্পত্তি হয়েছে।`,
      results,
    });
  } catch (error) {
    res.status(500).json({ message: 'বাল্ক নিষ্পত্তি করতে সমস্যা হয়েছে।', error: error.message });
  }
};
