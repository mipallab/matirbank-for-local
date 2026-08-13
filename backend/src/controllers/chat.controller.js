import { GoogleGenerativeAI } from '@google/generative-ai';
import { toolDeclarations, toolFunctions } from '../services/adminQueryTools.js';
import { generateReportPDF } from '../services/pdfGenerator.js';

export const handleAdminChat = async (req, res) => {
  const { message, conversationHistory = [] } = req.body;

  if (!message || !message.trim()) {
    return res.status(400).json({ message: 'বার্তা খালি রাখা যাবে না।' });
  }

  if (!process.env.GEMINI_API_KEY) {
    return res.status(500).json({
      message: 'GEMINI_API_KEY কনফিগার করা নেই।',
      reply: 'সিস্টেমে Gemini API Key পাওয়া যায়নি। অনুগ্রহ করে সার্ভার এনভায়রনমেন্ট চেক করুন।',
    });
  }

  try {
    const systemPrompt = `
        You are the Matir Bank AI Assistant for the Admin Head (প্রধান সমন্বয়কারী).
        You provide accurate natural-language answers in Bengali (বাংলা) or English based strictly on real database data.
        
        CRITICAL RULES:
        1. NEVER guess or fabricate numbers. ALWAYS use function calls to fetch real numbers from MongoDB.
        2. All tool functions are strictly read-only. Refuse any request to create, modify, delete, or approve data directly through chat, explaining that it must be done manually on the dashboard.
        3. If the user asks for a table or breakdown, call the appropriate query function.
        4. If the user asks to generate/export a PDF report, use the getCollectionsInRange function first to get the rows, or call exportReportToPDF directly with tabular data.
        5. Answer clearly in polite, helpful Bengali unless the user writes in English.
      `;

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.5-flash',
      systemInstruction: systemPrompt,
      tools: [{ functionDeclarations: toolDeclarations }],
    });

    // Format conversation history for Gemini chat session
    let history = (conversationHistory || []).map(msg => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.text || msg.content || '' }],
    }));

    // Gemini requirements: History MUST start with role 'user'
    if (history.length > 0 && history[0].role === 'model') {
      history.shift();
    }

    const chatSession = model.startChat({
      history,
    });

    let functionsCalled = [];
    let tableData = null;
    let pdfUrl = null;

    // Send user message
    let result = await chatSession.sendMessage(message);
    let response = result.response;
    let callCount = 0;
    const MAX_TOOL_CALLS = 4;

    // Process tool calls in loop
    while (response.functionCalls() && response.functionCalls().length > 0 && callCount < MAX_TOOL_CALLS) {
      callCount++;
      const functionCall = response.functionCalls()[0];
      const { name, args } = functionCall;
      functionsCalled.push(name);

      let toolResult = null;

      if (name === 'exportReportToPDF') {
        const title = args.title || 'মাটির ব্যাংক - রিপোর্ট';
        const rows = args.rows || [];
        const columns = args.columns || [];
        pdfUrl = await generateReportPDF({ title, rows, columns });
        toolResult = { success: true, pdfUrl, message: 'PDF report generated successfully.' };
      } else if (toolFunctions[name]) {
        // Execute real DB query tool
        toolResult = await toolFunctions[name](args || {});

        // Attach tableData for frontend display if response has tabular format
        if (name === 'getCollectionsInRange' || name === 'getOverdueBanks' || name === 'getLeaderPerformance' || name === 'getTopLeaders') {
          if (Array.isArray(toolResult)) {
            tableData = { rows: toolResult };
          } else if (toolResult.rows) {
            tableData = toolResult;
          }
        }
      } else {
        toolResult = { error: `Function ${name} is not supported or allowed.` };
      }

      // Send function response back to Gemini
      result = await chatSession.sendMessage([
        {
          functionResponse: {
            name,
            response: toolResult,
          },
        },
      ]);
      response = result.response;
    }

    const replyText = response.text() || 'উত্তর পাওয়া যায়নি। অনুগ্রহ করে অন্যভাবে জিজ্ঞেস করুন।';

    res.json({
      reply: replyText,
      functionsCalled,
      tableData,
      pdfUrl,
    });
  } catch (error) {
    console.error('Admin AI Chat Error:', error);
    res.status(500).json({
      message: 'দুঃখিত, আপনার প্রশ্নের উত্তর দিতে একটি সমস্যা হয়েছে। ' + error.message,
      reply: 'দুঃখিত, আপনার প্রশ্নের উত্তর দিতে একটি সমস্যা হয়েছে।',
      error: error.message,
    });
  }
};
