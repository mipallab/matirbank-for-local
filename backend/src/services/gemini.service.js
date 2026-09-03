import { GoogleGenerativeAI } from '@google/generative-ai';
import fs from 'fs';

// Helper to convert local file to Gemini part
const fileToGenerativePart = (filePath, mimeType) => {
  return {
    inlineData: {
      data: Buffer.from(fs.readFileSync(filePath)).toString('base64'),
      mimeType,
    },
  };
};

/**
 * Extract donor profile info from document photo or scan
 * @param {string} filePath 
 * @param {string} mimeType 
 * @returns {Promise<object>} Donor Info JSON
 */
export const extractDonorInfo = async (filePath, mimeType) => {
  if (!process.env.GEMINI_API_KEY) {
    console.warn('GEMINI_API_KEY is not defined. Returning fallback manual structure.');
    return { name: '', phone: '', email: '', date: '' };
  }

  try {
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({
      model: process.env.GEMINI_MODEL || 'gemini-3.7-flash',
      generationConfig: {
        responseMimeType: 'application/json',
      },
    });

    const filePart = fileToGenerativePart(filePath, mimeType);
    const prompt = `
      Analyze this image of a registration form, screenshot, or document.
      Extract the donor's name, phone number, email address, and the assigned/given date.
      Return a JSON object matching this schema:
      {
        "name": String (full name of donor, Bengali or English, or empty string if not found),
        "phone": String (phone number, usually starting with +880 or 01, formatted cleanly, or empty string),
        "email": String (email address, or empty string),
        "date": String (the date the bank was given, in YYYY-MM-DD format, or empty string)
      }
      Only return valid JSON matching this schema. No markdown formatting, no code block backticks.
    `;

    const result = await model.generateContent([prompt, filePart]);

    const responseText = result.response.text();
    return JSON.parse(responseText);
  } catch (error) {
    console.error('Gemini donor extraction error:', error);
    return { name: '', phone: '', email: '', date: '' };
  }
};

/**
 * Extract bank deposit receipt data for MR No. matching (Phase 2)
 * @param {string} filePath
 * @param {string} mimeType
 * @returns {Promise<object>} Array of extracted entries
 */
export const extractReceiptData = async (filePath, mimeType) => {
  if (!process.env.GEMINI_API_KEY) {
    console.warn('GEMINI_API_KEY is not defined. Returning empty array.');
    return { entries: [], confidence: 'manual' };
  }

  try {
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({
      model: process.env.GEMINI_MODEL || 'gemini-3.7-flash',
      generationConfig: {
        responseMimeType: 'application/json',
      },
    });

    const filePart = fileToGenerativePart(filePath, mimeType);
    const prompt = `
      Analyze this bank deposit receipt/slip image or PDF. It may contain 1 to hundreds of entries in tabular form.
      Extract ALL entries into a JSON array. For each entry, extract:
      - name: String (donor/depositor name, Bengali or English)
      - phone: String (phone number, usually starting with +880 or 01, formatted cleanly)
      - amount: Number (deposit amount in Taka)
      - bankCode: String (bank code/ID if visible per row)
      - mrNumber: String (MR number if visible per row, or empty string)
      
      If there is a single shared MR number for the entire batch (not per-row), include it as receiptMrNumber.
      
      Return a JSON object matching this schema:
      {
        "entries": [
          { "name": String, "phone": String, "amount": Number, "bankCode": String, "mrNumber": String }
        ],
        "receiptMrNumber": String (shared MR number for whole batch, or empty string),
        "confidence": "high" | "medium" | "low"
      }
      Only return valid JSON. No markdown formatting, no code block backticks.
    `;

    const result = await model.generateContent([prompt, filePart]);
    const responseText = result.response.text();
    const parsed = JSON.parse(responseText);

    // Sanitize: ensure all fields exist and are correct types
    const sanitizedEntries = (parsed.entries || []).map(entry => ({
      name: String(entry.name || '').trim(),
      phone: String(entry.phone || '').trim(),
      amount: Number(entry.amount) || 0,
      bankCode: String(entry.bankCode || '').trim(),
      mrNumber: String(entry.mrNumber || '').trim(),
    }));

    return {
      entries: sanitizedEntries,
      receiptMrNumber: String(parsed.receiptMrNumber || '').trim(),
      confidence: parsed.confidence || 'low',
    };
  } catch (error) {
    console.error('Gemini receipt extraction error:', error);
    return { entries: [], receiptMrNumber: '', confidence: 'low' };
  }
};

// Export the helper for use by chat/admin tools
export { fileToGenerativePart };
