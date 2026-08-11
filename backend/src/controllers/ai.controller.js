import { extractDenominations, extractDonorInfo } from '../services/gemini.service.js';
import { uploadFile } from '../services/cloudinary.service.js';
import fs from 'fs';

export const extractMoneyPhoto = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'No image file uploaded' });
  }

  const localFilePath = req.file.path;
  const mimeType = req.file.mimetype;

  try {
    // 1. Run Gemini extraction asynchronously
    const extractedData = await extractDenominations(localFilePath, mimeType);

    // 2. Upload file to Cloudinary / Local fallback
    // (Note: uploadFile deletes local file if uploaded to Cloudinary, or leaves it if local fallback is used)
    const imageUrl = await uploadFile(localFilePath);

    // 3. Return both the AI extracted details and the final hosted image URL
    res.json({
      ...extractedData,
      imageUrl,
    });
  } catch (error) {
    console.error('AI extract money photo error:', error);
    // Cleanup local file on error if it still exists
    if (fs.existsSync(localFilePath)) {
      fs.unlinkSync(localFilePath);
    }
    res.status(500).json({
      message: 'Failed to process image with AI',
      error: error.message,
      // Provide an empty structure so the frontend can still pre-fill a manual form
      denominations: {
        coin: { count: 0, total: 0 },
        tk5: { count: 0, total: 0 },
        tk10: { count: 0, total: 0 },
        tk20: { count: 0, total: 0 },
        tk50: { count: 0, total: 0 },
        tk100: { count: 0, total: 0 },
        tk500: { count: 0, total: 0 },
        tk1000: { count: 0, total: 0 },
      },
      tornNoteAmount: 0,
      invalidNoteAmount: 0,
      confidence: 'manual',
    });
  }
};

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
