import Bank from '../models/Bank.js';
import Collection from '../models/Collection.js';
import User from '../models/User.js';

/**
 * All functions here are STRICTLY READ-ONLY.
 * They use MongoDB aggregation pipelines — never load full collections into memory.
 * These are exposed to Gemini as function-calling tools for the admin AI chat.
 */

// 1. Bank status breakdown
export const getBankStatusBreakdown = async () => {
  const fourMonthsAgo = new Date();
  fourMonthsAgo.setMonth(fourMonthsAgo.getMonth() - 4);

  const [active, collected, total] = await Promise.all([
    Bank.countDocuments({ status: 'active' }),
    Bank.countDocuments({ status: 'collected' }),
    Bank.countDocuments(),
  ]);

  // Overdue = active banks where reference date is 4+ months ago
  const overdue = await Bank.countDocuments({
    status: { $in: ['active', 'overdue'] },
    $or: [
      { lastCollectionDate: { $lte: fourMonthsAgo } },
      { lastCollectionDate: null, assignedDate: { $lte: fourMonthsAgo } },
    ],
  });

  return { active, collected, overdue, total };
};

// 2. Overdue banks list
export const getOverdueBanks = async ({ limit = 20 } = {}) => {
  const fourMonthsAgo = new Date();
  fourMonthsAgo.setMonth(fourMonthsAgo.getMonth() - 4);

  const banks = await Bank.find({
    status: { $in: ['active', 'overdue'] },
    $or: [
      { lastCollectionDate: { $lte: fourMonthsAgo } },
      { lastCollectionDate: null, assignedDate: { $lte: fourMonthsAgo } },
    ],
  })
    .populate('managedByTeamLeader', 'name phone')
    .limit(limit)
    .lean();

  return banks.map(b => {
    const refDate = b.lastCollectionDate || b.assignedDate;
    const daysSince = Math.floor((Date.now() - new Date(refDate).getTime()) / (1000 * 60 * 60 * 24));
    return {
      ownerName: b.ownerName,
      ownerPhone: b.ownerPhone,
      bankCode: b.bankCode,
      managedByLeaderName: b.managedByTeamLeader?.name || 'Unassigned',
      daysSinceLastCollection: daysSince,
    };
  });
};

// 3. Total collected in date range
export const getTotalCollected = async ({ startDate, endDate } = {}) => {
  const start = startDate ? new Date(startDate) : new Date(new Date().getFullYear(), 0, 1);
  const end = endDate ? new Date(endDate) : new Date();

  const result = await Collection.aggregate([
    {
      $match: {
        status: { $in: ['approved_by_tl', 'pending_admin_settlement', 'settled_with_admin'] },
        collectionDate: { $gte: start, $lte: end },
      },
    },
    {
      $group: {
        _id: null,
        totalAmount: { $sum: '$grandTotal' },
        count: { $sum: 1 },
      },
    },
  ]);

  return {
    totalAmount: result[0]?.totalAmount || 0,
    count: result[0]?.count || 0,
    startDate: start.toISOString().split('T')[0],
    endDate: end.toISOString().split('T')[0],
  };
};

// 4. Leader performance
export const getLeaderPerformance = async ({ leaderName } = {}) => {
  let leaderFilter = { role: 'team_leader' };
  if (leaderName) {
    leaderFilter.name = { $regex: leaderName, $options: 'i' };
  }

  const leaders = await User.find(leaderFilter).lean();
  const results = [];

  for (const leader of leaders) {
    const managedBanks = await Bank.find({ managedByTeamLeader: leader._id }).lean();
    const bankIds = managedBanks.map(b => b._id);

    const collectionStats = await Collection.aggregate([
      { $match: { bankId: { $in: bankIds }, status: { $in: ['approved_by_tl', 'pending_admin_settlement', 'settled_with_admin'] } } },
      { $group: { _id: null, totalTaka: { $sum: '$grandTotal' }, count: { $sum: 1 } } },
    ]);

    results.push({
      leaderName: leader.name,
      totalBanksManaged: managedBanks.length,
      banksFullyCollected: managedBanks.filter(b => b.status === 'collected').length,
      banksOverdue: managedBanks.filter(b => b.status === 'overdue').length,
      totalTakaCollected: collectionStats[0]?.totalTaka || 0,
      collectionCount: collectionStats[0]?.count || 0,
    });
  }

  return results;
};

// 5. Top leaders ranking
export const getTopLeaders = async ({ metric = 'totalTakaCollected', limit = 5 } = {}) => {
  const all = await getLeaderPerformance();
  const sorted = all.sort((a, b) => {
    if (metric === 'collectionRate') {
      const rateA = a.totalBanksManaged > 0 ? a.banksFullyCollected / a.totalBanksManaged : 0;
      const rateB = b.totalBanksManaged > 0 ? b.banksFullyCollected / b.totalBanksManaged : 0;
      return rateB - rateA;
    }
    return (b.totalTakaCollected || 0) - (a.totalTakaCollected || 0);
  });
  return sorted.slice(0, limit);
};

// 6. Donor history
export const getDonorHistory = async ({ nameOrPhone }) => {
  if (!nameOrPhone) return { banks: [], collections: [] };

  const query = nameOrPhone.trim();
  const banks = await Bank.find({
    $or: [
      { ownerName: { $regex: query, $options: 'i' } },
      { ownerPhone: { $regex: query, $options: 'i' } },
    ],
  })
    .populate('managedByTeamLeader', 'name')
    .lean();

  const bankIds = banks.map(b => b._id);
  const collections = await Collection.find({ bankId: { $in: bankIds } })
    .select('bankCode collectionDate grandTotal status mrNumber')
    .sort({ collectionDate: -1 })
    .lean();

  return {
    banks: banks.map(b => ({
      bankCode: b.bankCode,
      ownerName: b.ownerName,
      ownerPhone: b.ownerPhone,
      status: b.status,
      assignedDate: b.assignedDate,
      managedBy: b.managedByTeamLeader?.name || 'Unassigned',
    })),
    collections: collections.map(c => ({
      bankCode: c.bankCode,
      date: c.collectionDate,
      amount: c.grandTotal,
      status: c.status,
      mrNumber: c.mrNumber || null,
    })),
  };
};

// 7. Denomination breakdown totals
export const getDenominationBreakdownTotals = async ({ startDate, endDate } = {}) => {
  const start = startDate ? new Date(startDate) : new Date(new Date().getFullYear(), 0, 1);
  const end = endDate ? new Date(endDate) : new Date();

  const result = await Collection.aggregate([
    {
      $match: {
        status: { $in: ['approved_by_tl', 'pending_admin_settlement', 'settled_with_admin'] },
        collectionDate: { $gte: start, $lte: end },
      },
    },
    {
      $group: {
        _id: null,
        coinTotal: { $sum: '$denominations.coin.total' },
        tk5Total: { $sum: '$denominations.tk5.total' },
        tk10Total: { $sum: '$denominations.tk10.total' },
        tk20Total: { $sum: '$denominations.tk20.total' },
        tk50Total: { $sum: '$denominations.tk50.total' },
        tk100Total: { $sum: '$denominations.tk100.total' },
        tk500Total: { $sum: '$denominations.tk500.total' },
        tk1000Total: { $sum: '$denominations.tk1000.total' },
        tornTotal: { $sum: '$tornNoteAmount' },
        invalidTotal: { $sum: '$invalidNoteAmount' },
        grandTotal: { $sum: '$grandTotal' },
      },
    },
  ]);

  return result[0] || {
    coinTotal: 0, tk5Total: 0, tk10Total: 0, tk20Total: 0,
    tk50Total: 0, tk100Total: 0, tk500Total: 0, tk1000Total: 0,
    tornTotal: 0, invalidTotal: 0, grandTotal: 0,
  };
};

// 8. Collections in range (tabular data for reports/PDF)
export const getCollectionsInRange = async ({ startDate, endDate, columns } = {}) => {
  const start = startDate ? new Date(startDate) : new Date(new Date().setHours(0, 0, 0, 0));
  const end = endDate ? new Date(endDate) : new Date();

  const collections = await Collection.find({
    status: { $in: ['approved_by_tl', 'pending_admin_settlement', 'settled_with_admin'] },
    collectionDate: { $gte: start, $lte: end },
  })
    .populate('bankId', 'bankCode ownerName ownerPhone ownerEmail')
    .populate('submittedBy', 'name phone')
    .sort({ collectionDate: -1 })
    .lean();

  const rows = collections.map(c => ({
    bankCode: c.bankCode || c.bankId?.bankCode || '',
    donorName: c.bankId?.ownerName || '',
    donorPhone: c.bankId?.ownerPhone || '',
    donorEmail: c.bankId?.ownerEmail || '',
    amount: c.grandTotal,
    date: c.collectionDate,
    status: c.status,
    mrNumber: c.mrNumber || '',
    submittedBy: c.submittedBy?.name || '',
  }));

  const defaultColumns = ['bankCode', 'donorName', 'donorPhone', 'amount', 'date', 'status'];
  
  return {
    columns: columns || defaultColumns,
    rows,
    totalAmount: rows.reduce((sum, r) => sum + r.amount, 0),
    count: rows.length,
  };
};

// Map of tool name → function for the chat controller
export const toolFunctions = {
  getBankStatusBreakdown,
  getOverdueBanks,
  getTotalCollected,
  getLeaderPerformance,
  getTopLeaders,
  getDonorHistory,
  getDenominationBreakdownTotals,
  getCollectionsInRange,
};

// Gemini function declarations for the chat
export const toolDeclarations = [
  {
    name: 'getBankStatusBreakdown',
    description: 'Get the count of banks by status: active, collected, overdue, and total across the entire organization.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'getOverdueBanks',
    description: 'Get a list of banks that are 4+ months overdue for collection, including owner name, phone, managing leader name, and days since last collection.',
    parameters: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: 'Maximum number of results to return. Default 20.' },
      },
    },
  },
  {
    name: 'getTotalCollected',
    description: 'Get the total amount of taka collected from all settled/approved collections within a date range. Defaults to current calendar year.',
    parameters: {
      type: 'object',
      properties: {
        startDate: { type: 'string', description: 'Start date in YYYY-MM-DD format.' },
        endDate: { type: 'string', description: 'End date in YYYY-MM-DD format.' },
      },
    },
  },
  {
    name: 'getLeaderPerformance',
    description: 'Get performance stats for one or all team leaders: total banks managed, banks collected, banks overdue, total taka collected.',
    parameters: {
      type: 'object',
      properties: {
        leaderName: { type: 'string', description: 'Name of a specific team leader (fuzzy match). Omit for all leaders.' },
      },
    },
  },
  {
    name: 'getTopLeaders',
    description: 'Get a ranked list of top-performing team leaders by totalTakaCollected or collectionRate.',
    parameters: {
      type: 'object',
      properties: {
        metric: { type: 'string', description: '"totalTakaCollected" or "collectionRate".' },
        limit: { type: 'number', description: 'How many leaders to return. Default 5.' },
      },
    },
  },
  {
    name: 'getDonorHistory',
    description: 'Search for a donor by name or phone number and get their bank and collection history.',
    parameters: {
      type: 'object',
      properties: {
        nameOrPhone: { type: 'string', description: 'Donor name or phone number to search for.' },
      },
      required: ['nameOrPhone'],
    },
  },
  {
    name: 'getDenominationBreakdownTotals',
    description: 'Get organization-wide totals for each currency denomination (coins, 5tk, 10tk, etc.) within a date range.',
    parameters: {
      type: 'object',
      properties: {
        startDate: { type: 'string', description: 'Start date in YYYY-MM-DD format.' },
        endDate: { type: 'string', description: 'End date in YYYY-MM-DD format.' },
      },
    },
  },
  {
    name: 'getCollectionsInRange',
    description: 'Get raw tabular collection data (bank code, donor name, phone, amount, date, status) within a date range. Useful for generating reports and tables.',
    parameters: {
      type: 'object',
      properties: {
        startDate: { type: 'string', description: 'Start date in YYYY-MM-DD format.' },
        endDate: { type: 'string', description: 'End date in YYYY-MM-DD format.' },
        columns: {
          type: 'array',
          items: { type: 'string' },
          description: 'Which columns to include: bankCode, donorName, donorPhone, donorEmail, amount, date, status, mrNumber, submittedBy.',
        },
      },
    },
  },
];
