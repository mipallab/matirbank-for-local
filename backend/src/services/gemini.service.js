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
 * Extract currency denominations from cash photo using Gemini Flash
 * @param {string} filePath 
 * @param {string} mimeType 
 * @returns {Promise<object>} Denomination JSON
 */
export const extractDenominations = async (filePath, mimeType) => {
  if (!process.env.GEMINI_API_KEY) {
    console.warn('GEMINI_API_KEY is not defined. Returning fallback manual structure.');
    return getMockDenominationsFallback('manual');
  }

  try {
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({
      model: 'gemini-3.5-flash',
      generationConfig: {
        responseMimeType: 'application/json',
      },
    });

    const filePart = fileToGenerativePart(filePath, mimeType);
    const prompt = `
      Analyze this image of Bangladesh Currency notes/coins and estimate the count of each denomination. 
      Identify coins, 5 Taka (tk5), 10 Taka (tk10), 20 Taka (tk20), 50 Taka (tk50), 100 Taka (tk100), 500 Taka (tk500), and 1000 Taka (tk1000).
      Return a JSON object matching this schema:
      {
        "denominations": {
          "coin": { "count": Number, "total": Number },
          "tk5": { "count": Number, "total": Number },
          "tk10": { "count": Number, "total": Number },
          "tk20": { "count": Number, "total": Number },
          "tk50": { "count": Number, "total": Number },
          "tk100": { "count": Number, "total": Number },
          "tk500": { "count": Number, "total": Number },
          "tk1000": { "count": Number, "total": Number }
        },
        "tornNoteAmount": Number,
        "invalidNoteAmount": Number,
        "confidence": "high" | "medium" | "low"
      }
      If the bills are scattered and clear, confidence is "high". If there are overlaps, folded bills or shadows, confidence is "medium". If it is highly cluttered or unclear, confidence is "low".
      Only return valid JSON matching this schema. No markdown formatting, no code block backticks.
    `;

    const result = await model.generateContent([prompt, filePart]);

    const responseText = result.response.text();
    return JSON.parse(responseText);
  } catch (error) {
    console.error('Gemini extraction error:', error);
    // Return fallback manual structure so the application doesn't fail
    return getMockDenominationsFallback('low');
  }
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
      model: 'gemini-3.5-flash',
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

const getMockDenominationsFallback = (confidence) => {
  return {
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
    confidence: confidence,
  };
};
