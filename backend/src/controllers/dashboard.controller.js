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
    });

    const personalBankIds = personalBanks.map((b) => b._id);

    // 2. Fetch history of all collection events for personal banks
    const collections = await Collection.find({ bankId: { $in: personalBankIds } })
      .populate('bankId', 'ownerName assignedDate status lastCollectionDate')
      .sort({ collectionDate: -1 });

    // 3. Find referred banks (banks referred by this donor)
    const referredBanks = await Bank.find({ referredBy: req.user._id })
      .populate('managedByTeamLeader', 'name phone email')
      .sort({ createdAt: -1 });

    // Map referred banks to include overdue warnings
    const referredBanksWithStatus = referredBanks.map((bank) => {
      const referenceDate = bank.lastCollectionDate || bank.assignedDate;
      const overdue = isOverdue(referenceDate);
      return {
        ...bank.toObject(),
        isOverdue: overdue,
        referenceDate,
      };
    });

    // 4. Calculate stats
    const totalCollected = collections.reduce((acc, curr) => acc + curr.grandTotal, 0);
    const lastCollection = collections.length > 0 ? collections[0] : null;

    res.json({
      personalBanks,
      collections,
      referredBanks: referredBanksWithStatus,
      stats: {
        totalCollected,
        lastCollectionDate: lastCollection ? lastCollection.collectionDate : null,
        activeBanksCount: personalBanks.filter((b) => b.status === 'active').length,
        referredCount: referredBanks.length,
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

    // Mark banks as overdue dynamically (if 4 months have passed since lastCollectionDate/assignedDate)
    const processedBanks = managedBanks.map((bank) => {
      const referenceDate = bank.lastCollectionDate || bank.assignedDate;
      const overdue = isOverdue(referenceDate) && bank.status !== 'collected'; // if status is collected it might just be collected now
      
      // We also update overdue status in DB if needed, but returning it dynamically is safer for UI
      return {
        ...bank.toObject(),
        isOverdue: overdue,
        referenceDate,
      };
    });

    const managedBankIds = managedBanks.map((b) => b._id);

    // 2. Get collections for these managed banks
    const teamCollections = await Collection.find({ bankId: { $in: managedBankIds } })
      .populate('bankId', 'ownerName ownerPhone ownerEmail')
      .sort({ collectionDate: -1 });

    // 3. Aggregate statistics
    const totalCollected = teamCollections.reduce((acc, curr) => acc + curr.grandTotal, 0);
    const activeBanks = processedBanks.filter((b) => b.status === 'active').length;
    const overdueBanks = processedBanks.filter((b) => b.isOverdue).length;

    // 4. Also fetch personal bank history for the team leader (as they are also a donor)
    const userEmail = req.user.email.toLowerCase();
    const userPhone = req.user.phone;
    const personalBanks = await Bank.find({
      $or: [{ ownerEmail: userEmail }, { ownerPhone: userPhone }],
    });
    const personalBankIds = personalBanks.map((b) => b._id);
    const personalCollections = await Collection.find({ bankId: { $in: personalBankIds } })
      .sort({ collectionDate: -1 });

    res.json({
      managedBanks: processedBanks,
      teamCollections,
      personalCollections,
      stats: {
        totalCollected,
        activeBanks,
        overdueBanks,
        totalManaged: managedBanks.length,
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
    const overdueBankIds = [];
    allBanks.forEach((b) => {
      const refDate = b.lastCollectionDate || b.assignedDate;
      if (isOverdue(refDate) && b.status !== 'collected') {
        overdueCount++;
        overdueBankIds.push(b._id);
      }
    });

    const totalDonors = await User.countDocuments({ role: 'donor' });
    const totalLeaders = await User.countDocuments({ role: 'team_leader' });

    // 2. Financial collections aggregation
    const allCollections = await Collection.find({})
      .populate('bankId', 'ownerName managedByTeamLeader')
      .populate('collectedBy', 'name')
      .sort({ collectionDate: -1 });

    const totalCollectedAllTime = allCollections.reduce((acc, curr) => acc + curr.grandTotal, 0);

    // 3. Breakdown by Team Leader (group collections)
    const teamLeaderBreakdown = {};
    const monthlyBreakdown = {};

    // Get all team leaders for mapping names
    const teamLeaders = await User.find({ role: 'team_leader' });
    const tlMap = {};
    teamLeaders.forEach((tl) => {
      tlMap[tl._id.toString()] = tl.name;
    });

    allCollections.forEach((col) => {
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

    res.json({
      stats: {
        totalBanks,
        activeBanks: activeBanksCount,
        collectedBanks: collectedBanksCount,
        overdueBanks: overdueCount,
        totalDonors,
        totalLeaders,
        totalCollectedAllTime,
      },
      teamBreakdown: teamBreakdownArray,
      monthlyBreakdown: monthlyBreakdownArray,
      recentCollections: allCollections.slice(0, 10), // latest 10
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching head dashboard data', error: error.message });
  }
};
