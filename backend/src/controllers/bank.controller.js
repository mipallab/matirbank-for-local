import Bank from '../models/Bank.js';
import User from '../models/User.js';

export const getBanks = async (req, res) => {
  try {
    let query = {};

    if (req.user.role === 'team_leader_head') {
      // TL Head sees everything
      query = {};
    } else if (req.user.role === 'team_leader') {
      // TL sees banks they manage
      query = { managedByTeamLeader: req.user._id };
    } else if (req.user.role === 'donor') {
      // Donor sees banks they own (matched by email/phone) OR banks they referred
      query = {
        $or: [
          { ownerEmail: req.user.email },
          { ownerPhone: req.user.phone },
          { referredBy: req.user._id },
        ],
      };
    }

    const banks = await Bank.find(query)
      .populate('referredBy', 'name email phone')
      .populate('managedByTeamLeader', 'name email phone')
      .populate('previousBankId', 'bankCode status lastCollectionDate')
      .sort({ createdAt: -1 });

    res.json(banks);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching banks', error: error.message });
  }
};

export const getBankById = async (req, res) => {
  try {
    // req.bank is already loaded and verified by checkBankAccess middleware
    const bank = await Bank.findById(req.params.id)
      .populate('referredBy', 'name email phone')
      .populate('managedByTeamLeader', 'name email phone')
      .populate('previousBankId', 'bankCode status lastCollectionDate');
    
    if (!bank) {
      return res.status(404).json({ message: 'Bank not found' });
    }
    
    res.json(bank);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching bank', error: error.message });
  }
};

export const createBank = async (req, res) => {
  const { ownerName, ownerPhone, ownerEmail, assignedDate, referredBy, managedByTeamLeader, bankCode } = req.body;

  try {
    // bankCode is required
    if (!bankCode || !bankCode.trim()) {
      return res.status(400).json({ message: 'ব্যাংক কোড আবশ্যক।' });
    }

    // Validate bankCode uniqueness before hitting DB constraint
    const existingCode = await Bank.findOne({ bankCode: bankCode.trim() });
    if (existingCode) {
      return res.status(400).json({ message: 'এই ব্যাংক কোড আগে থেকে ব্যবহৃত হয়েছে। অনুগ্রহ করে একটি ইউনিক কোড ব্যবহার করুন।' });
    }

    let finalManagedBy = managedByTeamLeader;
    let finalReferredBy = referredBy;

    if (req.user.role === 'donor') {
      // Donors can only create referred banks
      finalReferredBy = req.user._id;
      // Default to donor's own team leader if not provided, or search for one
      if (!finalManagedBy) {
        finalManagedBy = req.user.teamLeaderId;
      }
      if (!finalManagedBy) {
        // Fallback: assign to the first available team leader or head admin
        const tl = await User.findOne({ role: 'team_leader' });
        if (tl) {
          finalManagedBy = tl._id;
        } else {
          const head = await User.findOne({ role: 'team_leader_head' });
          if (head) finalManagedBy = head._id;
        }
      }

      if (!finalManagedBy) {
        return res.status(400).json({ message: 'No Team Leader available to assign the bank to.' });
      }
    } else if (req.user.role === 'team_leader') {
      // TLs create banks under their own management
      finalManagedBy = req.user._id;
    }

    if (!finalManagedBy) {
      return res.status(400).json({ message: 'managedByTeamLeader is required.' });
    }

    // Check for previous bank by same donor (cycle restart logic)
    let previousBankId = null;
    if (ownerPhone || ownerEmail) {
      const previousBank = await Bank.findOne({
        $or: [
          ...(ownerPhone ? [{ ownerPhone: ownerPhone.trim() }] : []),
          ...(ownerEmail ? [{ ownerEmail: ownerEmail.trim().toLowerCase() }] : []),
        ],
        status: 'collected', // Only link to completed banks
      }).sort({ createdAt: -1 });

      if (previousBank) {
        previousBankId = previousBank._id;
      }
    }

    const newBank = await Bank.create({
      bankCode: bankCode.trim(),
      ownerName,
      ownerPhone,
      ownerEmail,
      referredBy: finalReferredBy || null,
      managedByTeamLeader: finalManagedBy,
      assignedDate: assignedDate || Date.now(),
      status: 'active',
      previousBankId,
    });

    const populatedBank = await Bank.findById(newBank._id)
      .populate('referredBy', 'name email phone')
      .populate('managedByTeamLeader', 'name email phone')
      .populate('previousBankId', 'bankCode status lastCollectionDate');

    res.status(201).json(populatedBank);
  } catch (error) {
    // Handle unique constraint violation from DB level as fallback
    if (error.code === 11000 && error.keyPattern?.bankCode) {
      return res.status(400).json({ message: 'এই ব্যাংক কোড আগে থেকে ব্যবহৃত হয়েছে।' });
    }
    res.status(500).json({ message: 'Error creating bank', error: error.message });
  }
};

/**
 * Search for prior banks by donor phone or email — for repeat-donor lookup on the New Bank form.
 */
export const searchDonorBanks = async (req, res) => {
  const { q } = req.query;

  if (!q || !q.trim()) {
    return res.status(400).json({ message: 'Search query is required.' });
  }

  try {
    const query = q.trim().toLowerCase();
    const banks = await Bank.find({
      $or: [
        { ownerPhone: { $regex: query, $options: 'i' } },
        { ownerEmail: { $regex: query, $options: 'i' } },
      ],
    })
      .select('bankCode ownerName ownerPhone ownerEmail status assignedDate lastCollectionDate')
      .sort({ createdAt: -1 })
      .limit(20);

    res.json(banks);
  } catch (error) {
    res.status(500).json({ message: 'Error searching donor banks', error: error.message });
  }
};

export const updateBank = async (req, res) => {
  const { ownerName, ownerPhone, ownerEmail, assignedDate, referredBy, managedByTeamLeader, status } = req.body;

  try {
    // req.bank is already loaded and access verified by checkBankAccess middleware
    const bank = await Bank.findById(req.params.id);
    if (!bank) {
      return res.status(404).json({ message: 'Bank not found' });
    }

    // Role-specific edit restrictions
    if (req.user.role === 'donor') {
      // Donors can only edit banks they referred
      if (!bank.referredBy || bank.referredBy.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Forbidden: Donors can only edit banks they referred.' });
      }
      
      // Donors can only edit basic owner info and dates
      bank.ownerName = ownerName || bank.ownerName;
      bank.ownerPhone = ownerPhone || bank.ownerPhone;
      bank.ownerEmail = ownerEmail || bank.ownerEmail;
      if (assignedDate) bank.assignedDate = assignedDate;
    } else if (req.user.role === 'team_leader') {
      // Team leaders can edit fields of banks they manage
      bank.ownerName = ownerName || bank.ownerName;
      bank.ownerPhone = ownerPhone || bank.ownerPhone;
      bank.ownerEmail = ownerEmail || bank.ownerEmail;
      if (assignedDate) bank.assignedDate = assignedDate;
      if (status) bank.status = status;
      if (referredBy !== undefined) bank.referredBy = referredBy || null;
    } else if (req.user.role === 'team_leader_head') {
      // Head has complete access
      bank.ownerName = ownerName || bank.ownerName;
      bank.ownerPhone = ownerPhone || bank.ownerPhone;
      bank.ownerEmail = ownerEmail || bank.ownerEmail;
      if (assignedDate) bank.assignedDate = assignedDate;
      if (status) bank.status = status;
      if (referredBy !== undefined) bank.referredBy = referredBy || null;
      if (managedByTeamLeader) bank.managedByTeamLeader = managedByTeamLeader;
    }

    await bank.save();

    const updatedBank = await Bank.findById(bank._id)
      .populate('referredBy', 'name email phone')
      .populate('managedByTeamLeader', 'name email phone')
      .populate('previousBankId', 'bankCode status lastCollectionDate');

    res.json(updatedBank);
  } catch (error) {
    res.status(500).json({ message: 'Error updating bank', error: error.message });
  }
};
