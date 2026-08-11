import Collection from '../models/Collection.js';
import Bank from '../models/Bank.js';

export const getCollectionsByBank = async (req, res) => {
  try {
    // req.bank is already loaded and access verified by checkBankAccess middleware
    const collections = await Collection.find({ bankId: req.params.id })
      .populate('collectedBy', 'name email phone')
      .sort({ collectionDate: -1 });
    
    res.json(collections);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching collections', error: error.message });
  }
};

export const createCollection = async (req, res) => {
  const { denominations, tornNoteAmount, invalidNoteAmount, collectionDate, sourceImageUrl, aiConfidence } = req.body;
  const bankId = req.params.id;

  try {
    // Check if user is authorized to create collections (team_leader or team_leader_head only)
    if (req.user.role !== 'team_leader' && req.user.role !== 'team_leader_head') {
      return res.status(403).json({ message: 'Forbidden: Only Team Leaders and Head Admins can record collections.' });
    }

    // req.bank is already loaded and access verified by checkBankAccess middleware
    const bank = req.bank || await Bank.findById(bankId);
    if (!bank) {
      return res.status(404).json({ message: 'Bank not found.' });
    }

    const dateOfCollection = collectionDate ? new Date(collectionDate) : new Date();

    const collection = await Collection.create({
      bankId,
      collectionDate: dateOfCollection,
      denominations,
      tornNoteAmount: tornNoteAmount || 0,
      invalidNoteAmount: invalidNoteAmount || 0,
      sourceImageUrl: sourceImageUrl || null,
      aiConfidence: aiConfidence || 'manual',
      collectedBy: req.user._id,
    });

    // Update bank's last collection date and status
    bank.lastCollectionDate = dateOfCollection;
    bank.status = 'collected';
    await bank.save();

    const populatedCollection = await Collection.findById(collection._id)
      .populate('collectedBy', 'name email phone');

    res.status(201).json(populatedCollection);
  } catch (error) {
    res.status(500).json({ message: 'Error recording collection', error: error.message });
  }
};
