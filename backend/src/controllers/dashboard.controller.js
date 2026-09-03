import Bank from '../models/Bank.js';
import Collection from '../models/Collection.js';
import User from '../models/User.js';

// Helper to determine if a date is 4+ months ago
const isOverdue = (date) => {
  if (!date) return true;
  const fourMonthsAgo = new Date();
  fourMonthsAgo.setMonth(fourMonthsAgo.getMonth() - 4);
  return new Date(date) < fourMonthsAgo;
};

export const getDonorDashboard = async (req, res) => {
  try {
    const userEmail = req.user.email.toLowerCase();
    const userPhone = req.user.phone;

    // 1. Find all banks owned by the donor (matching email or phone)
    const personalBanks = await Bank.find({
      $or: [{ ownerEmail: userEmail }, { ownerPhone: userPhone }],
    }).populate('managedByTeamLeader', 'name phone email');

    const personalBankIds = personalBanks.map((b) => b._id);

    // 2. Fetch all collections (with status) for personal banks
    const collections = await Collection.find({ bankId: { $in: personalBankIds } })
      .populate('bankId', 'bankCode ownerName assignedDate status lastCollectionDate managedByTeamLeader')
      .populate('submittedBy', 'name email phone')
      .populate('tlReviewedBy', 'name email phone')
      .sort({ createdAt: -1 });

    // Populate TL phone for "Call TL" button on collections
    const collectionsWithTLPhone = await Promise.all(
      collections.map(async (col) => {
        const colObj = col.toObject();
        if (col.bankId?.managedByTeamLeader) {
          const tl = await User.findById(col.bankId.managedByTeamLeader).select('name phone');
          colObj.teamLeaderPhone = tl?.phone || null;
          colObj.teamLeaderName = tl?.name || null;
        }
        return colObj;
      })
    );

    // 3. Find referred banks
    const referredBanks = await Bank.find({ referredBy: req.user._id })
      .populate('managedByTeamLeader', 'name phone email')
      .sort({ createdAt: -1 });

    const referredBanksWithStatus = referredBanks.map((bank) => {
      const referenceDate = bank.lastCollectionDate || bank.assignedDate;
      const overdue = isOverdue(referenceDate);
      return {
        ...bank.toObject(),
        isOverdue: overdue,
        referenceDate,
      };
    });

    // 4. Calculate stats — only count settled collections for totalCollected
    const settledCollections = collections.filter(c => c.status === 'settled_with_admin' || c.status === 'approved_by_tl' || c.status === 'pending_admin_settlement');
    const totalCollected = settledCollections.reduce((acc, curr) => acc + curr.grandTotal, 0);
    const lastCollection = collections.length > 0 ? collections[0] : null;

    res.json({
      personalBanks,
      collections: collectionsWithTLPhone,
      referredBanks: referredBanksWithStatus,
      stats: {
        totalCollected,
        lastCollectionDate: lastCollection ? lastCollection.collectionDate : null,
        activeBanksCount: personalBanks.filter((b) => b.status === 'active').length,
        referredCount: referredBanks.length,
        pendingRequests: collections.filter(c => c.status === 'pending_tl_approval').length,
        rejectedRequests: collections.filter(c => c.status === 'rejected_by_tl').length,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching donor dashboard data', error: error.message });
  }
};

export const getTeamLeaderDashboard = async (req, res) => {
  try {
    const leaderId = req.user._id;

    // 1. Get managed banks
    const managedBanks = await Bank.find({ managedByTeamLeader: leaderId })
      .populate('referredBy', 'name phone email')
      .sort({ createdAt: -1 });

    const processedBanks = managedBanks.map((bank) => {
      const referenceDate = bank.lastCollectionDate || bank.assignedDate;
      const overdue = isOverdue(referenceDate) && bank.status !== 'collected';
      return {
        ...bank.toObject(),
        isOverdue: overdue,
        referenceDate,
      };
    });

    const managedBankIds = managedBanks.map((b) => b._id);

    // 2. Get all collections for managed banks
    const teamCollections = await Collection.find({ bankId: { $in: managedBankIds } })
      .populate('bankId', 'bankCode ownerName ownerPhone ownerEmail')
      .populate('submittedBy', 'name phone email')
      .sort({ createdAt: -1 });

    // 3. Pending requests (incoming for TL review)
    const pendingRequests = await Collection.find({
      bankId: { $in: managedBankIds },
      status: 'pending_tl_approval',
    })
      .populate('bankId', 'bankCode ownerName ownerPhone ownerEmail')
      .populate('submittedBy', 'name phone email')
      .sort({ createdAt: -1 });

    // 4. Custody ledger (approved but not yet handed over)
    const custodyCollections = await Collection.find({
      bankId: { $in: managedBankIds },
      status: 'approved_by_tl',
    })
      .populate('bankId', 'bankCode ownerName ownerPhone ownerEmail')
      .sort({ tlReviewedAt: -1 });

    const totalInCustody = custodyCollections.reduce((acc, col) => acc + col.grandTotal, 0);

    // 5. Aggregate statistics
    const totalCollected = teamCollections.reduce((acc, curr) => acc + curr.grandTotal, 0);
    const activeBanks = processedBanks.filter((b) => b.status === 'active').length;
    const overdueBanks = processedBanks.filter((b) => b.isOverdue).length;

    // 6. Personal bank history for the team leader
    const userEmail = req.user.email.toLowerCase();
    const userPhone = req.user.phone;
    const personalBanks = await Bank.find({
      $or: [{ ownerEmail: userEmail }, { ownerPhone: userPhone }],
    });

    res.json({
      managedBanks: processedBanks,
      teamCollections,
      pendingRequests,
      custodyCollections,
      totalInCustody,
      personalBanks,
      stats: {
        totalCollected,
        activeBanks,
        overdueBanks,
        totalManaged: managedBanks.length,
        pendingRequestsCount: pendingRequests.length,
        custodyCount: custodyCollections.length,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching team leader dashboard data', error: error.message });
  }
};

export const getHeadDashboard = async (req, res) => {
  try {
    // 1. System-wide counts
    const totalBanks = await Bank.countDocuments();
    const activeBanksCount = await Bank.countDocuments({ status: 'active' });
    const collectedBanksCount = await Bank.countDocuments({ status: 'collected' });

    // Find overdue banks dynamically
    const allBanks = await Bank.find({});
    let overdueCount = 0;
    allBanks.forEach((b) => {
      const refDate = b.lastCollectionDate || b.assignedDate;
      if (isOverdue(refDate) && b.status !== 'collected') {
        overdueCount++;
      }
    });

    const totalDonors = await User.countDocuments({ role: 'donor' });
    const totalLeaders = await User.countDocuments({ role: 'team_leader' });

    // 2. Financial collections aggregation - Only count settled collections for Total Collected
    const allCollections = await Collection.find({})
      .populate('bankId', 'bankCode ownerName managedByTeamLeader')
      .populate('submittedBy', 'name')
      .sort({ collectionDate: -1 });

    const settledCollections = allCollections.filter((c) => c.status === 'settled_with_admin');
    const totalCollectedAllTime = settledCollections.reduce((acc, curr) => acc + curr.grandTotal, 0);

    // 3. Pending settlement count & outstanding ledger + TL custody ledger
    const pendingSettlement = await Collection.find({
      status: 'pending_admin_settlement',
    });
    const pendingSettlementCount = pendingSettlement.length;
    const outstandingLedger = pendingSettlement.reduce((acc, col) => acc + col.grandTotal, 0);

    const tlCustodyCollections = await Collection.find({ status: 'approved_by_tl' });
    const tlCustodyLedger = tlCustodyCollections.reduce((acc, col) => acc + col.grandTotal, 0);

    // 4. Breakdown by Team Leader (based on settled collections)
    const teamLeaderBreakdown = {};
    const monthlyBreakdown = {};

    const teamLeaders = await User.find({ role: 'team_leader' });
    const tlMap = {};
    teamLeaders.forEach((tl) => {
      tlMap[tl._id.toString()] = tl.name;
    });

    settledCollections.forEach((col) => {
      if (col.bankId && col.bankId.managedByTeamLeader) {
        const tlId = col.bankId.managedByTeamLeader.toString();
        const tlName = tlMap[tlId] || 'Unassigned / Head';
        teamLeaderBreakdown[tlName] = (teamLeaderBreakdown[tlName] || 0) + col.grandTotal;
      }

      // Group by month (YYYY-MM)
      if (col.collectionDate) {
        const month = new Date(col.collectionDate).toISOString().substring(0, 7);
        monthlyBreakdown[month] = (monthlyBreakdown[month] || 0) + col.grandTotal;
      }
    });

    const teamBreakdownArray = Object.keys(teamLeaderBreakdown).map((name) => ({
      name,
      value: teamLeaderBreakdown[name],
    }));

    const monthlyBreakdownArray = Object.keys(monthlyBreakdown)
      .sort()
      .map((month) => ({
        month,
        amount: monthlyBreakdown[month],
      }));

    // 5. 4-Month Cycle Reporting (Part F)
    const cycleBreakdown = {};
    settledCollections.forEach((col) => {
      if (col.collectionDate) {
        const d = new Date(col.collectionDate);
        const year = d.getFullYear();
        const month = d.getMonth(); // 0-indexed
        let cycle, label;
        if (month <= 3) {
          cycle = 1;
          label = 'জানুয়ারি–এপ্রিল';
        } else if (month <= 7) {
          cycle = 2;
          label = 'মে–আগস্ট';
        } else {
          cycle = 3;
          label = 'সেপ্টেম্বর–ডিসেম্বর';
        }
        const key = `${year}-C${cycle}`;
        if (!cycleBreakdown[key]) {
          cycleBreakdown[key] = { year, cycle, label, totalAmount: 0 };
        }
        cycleBreakdown[key].totalAmount += col.grandTotal;
      }
    });

    const cycleBreakdownArray = Object.values(cycleBreakdown).sort(
      (a, b) => a.year - b.year || a.cycle - b.cycle
    );

    res.json({
      stats: {
        totalBanks,
        activeBanks: activeBanksCount,
        collectedBanks: collectedBanksCount,
        overdueBanks: overdueCount,
        totalDonors,
        totalLeaders,
        totalCollectedAllTime,
        pendingSettlementCount,
        outstandingLedger,
        tlCustodyLedger,
      },
      teamBreakdown: teamBreakdownArray,
      monthlyBreakdown: monthlyBreakdownArray,
      cycleBreakdown: cycleBreakdownArray,
      recentCollections: allCollections.slice(0, 10),
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching head dashboard data', error: error.message });
  }
};
