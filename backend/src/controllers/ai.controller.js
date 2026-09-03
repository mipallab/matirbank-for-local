import { extractDonorInfo, extractReceiptData } from '../services/gemini.service.js';
import { uploadFile } from '../services/cloudinary.service.js';
import Collection from '../models/Collection.js';
import Bank from '../models/Bank.js';
import fs from 'fs';

export const extractDonorDoc = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'No document or image file uploaded' });
  }

  const localFilePath = req.file.path;
  const mimeType = req.file.mimetype;

  try {
    // 1. Run Gemini extraction
    const extractedData = await extractDonorInfo(localFilePath, mimeType);

    // 2. Upload file to Cloudinary / Local fallback
    const documentUrl = await uploadFile(localFilePath);

    res.json({
      ...extractedData,
      documentUrl,
    });
  } catch (error) {
    console.error('AI extract donor doc error:', error);
    // Cleanup local file on error
    if (fs.existsSync(localFilePath)) {
      fs.unlinkSync(localFilePath);
    }
    res.status(500).json({
      message: 'Failed to process document with AI',
      error: error.message,
      name: '',
      phone: '',
      email: '',
      date: '',
    });
  }
};

/**
 * AI-assisted receipt extraction for MR No. bulk matching (Phase 2)
 * Uploads a bank deposit receipt/slip (PDF/JPG/PNG) and returns matched + unmatched rows.
 * Nothing is saved to DB — admin reviews first.
 */
export const extractReceipt = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'No receipt file uploaded' });
  }

  const localFilePath = req.file.path;
  const mimeType = req.file.mimetype;

  try {
    // 1. Extract data from receipt via Gemini
    const extractedData = await extractReceiptData(localFilePath, mimeType);

    // 2. Upload receipt to Cloudinary / local fallback
    const receiptUrl = await uploadFile(localFilePath);

    // 3. Match extracted entries against pending_admin_settlement collections
    const pendingCollections = await Collection.find({
      status: 'pending_admin_settlement',
      mrNumber: null,
    }).populate({
      path: 'bankId',
      select: 'bankCode ownerName ownerPhone ownerEmail',
    }).populate('submittedBy', 'name phone email');

    const matched = [];
    const unmatched = [];

    for (const entry of extractedData.entries) {
      // Primary match key: phone + bankCode
      const match = pendingCollections.find(col => {
        if (!col.bankId) return false;
        const phoneMatch = col.bankId.ownerPhone &&
          (col.bankId.ownerPhone.replace(/\D/g, '').endsWith(entry.phone.replace(/\D/g, '').slice(-10)));
        const bankCodeMatch = col.bankCode &&
          col.bankCode.toLowerCase() === entry.bankCode.toLowerCase();
        return phoneMatch && bankCodeMatch;
      });

      // Determine MR number: per-row mrNumber takes priority, else shared receiptMrNumber
      const resolvedMrNumber = entry.mrNumber || extractedData.receiptMrNumber || '';

      if (match) {
        matched.push({
          collectionId: match._id,
          name: match.bankId.ownerName,
          donorName: match.bankId.ownerName,
          bankCode: match.bankCode,
          phone: match.bankId.ownerPhone,
          email: match.bankId.ownerEmail,
          amount: match.grandTotal,
          extractedName: entry.name,
          extractedPhone: entry.phone,
          extractedAmount: entry.amount,
          extractedBankCode: entry.bankCode,
          mrNumber: resolvedMrNumber,
          extractedMRNumber: resolvedMrNumber,
          matchConfidence: 'high',
        });
      } else {
        unmatched.push({
          collectionId: null,
          name: entry.name,
          extractedName: entry.name,
          extractedPhone: entry.phone,
          extractedAmount: entry.amount,
          extractedBankCode: entry.bankCode,
          mrNumber: resolvedMrNumber,
          extractedMRNumber: resolvedMrNumber,
          matchConfidence: 'none',
        });
      }
    }

    res.json({
      matched,
      matchedCollections: matched,
      unmatched,
      unmatchedCollections: unmatched,
      receiptUrl,
      totalExtracted: extractedData.entries.length,
      totalMatched: matched.length,
      totalUnmatched: unmatched.length,
      aiConfidence: extractedData.confidence,
    });
  } catch (error) {
    console.error('AI extract receipt error:', error);
    if (fs.existsSync(localFilePath)) {
      fs.unlinkSync(localFilePath);
    }
    res.status(500).json({
      message: 'Failed to process receipt with AI',
      error: error.message,
    });
  }
};
