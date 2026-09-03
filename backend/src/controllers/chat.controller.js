import { GoogleGenerativeAI } from '@google/generative-ai';
import { toolDeclarations, toolFunctions } from '../services/adminQueryTools.js';
import { generateReportPDF } from '../services/pdfGenerator.js';

export const handleAdminChat = async (req, res) => {
  const { message, conversationHistory = [], lang = 'bn' } = req.body;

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
        You provide accurate natural-language answers in ${lang === 'en' ? 'English' : 'Bengali (বাংলা)'} based strictly on real database data.
        
        CRITICAL RULES:
        1. NEVER guess or fabricate numbers. ALWAYS use function calls to fetch real numbers from MongoDB.
        2. All tool functions are strictly read-only. Refuse any request to create, modify, delete, or approve data directly through chat, explaining that it must be done manually on the dashboard.
        3. If the user asks for a table or breakdown, call the appropriate query function.
        4. If the user asks to generate/export a PDF report, use the getCollectionsInRange function first to get the rows, or call exportReportToPDF directly with tabular data.
        5. Answer clearly in polite, helpful language (${lang === 'en' ? 'English' : 'Bengali'}).
      `;

    const primaryModelName = process.env.GEMINI_MODEL || 'gemini-3.7-flash';
    const fallbackModelName = 'gemini-3.5-flash-lite';

    const executeChatWithModel = async (modelName) => {
      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
      const model = genAI.getGenerativeModel({
        model: modelName,
        systemInstruction: systemPrompt,
        tools: [{ functionDeclarations: toolDeclarations }],
      });

      let contents = (conversationHistory || []).map(msg => ({
        role: msg.role === 'assistant' || msg.role === 'model' ? 'model' : 'user',
        parts: [{ text: msg.text || msg.content || '' }],
      }));

      if (contents.length > 0 && contents[0].role === 'model') {
        contents.shift();
      }

      contents.push({
        role: 'user',
        parts: [{ text: message }],
      });

      let functionsCalled = [];
      let tableData = null;
      let pdfUrl = null;

      let result = await model.generateContent({ contents });
      let response = result.response;
      let callCount = 0;
      const MAX_TOOL_ROUNDS = 5;

      while (response.functionCalls() && response.functionCalls().length > 0 && callCount < MAX_TOOL_ROUNDS) {
        callCount++;
        const fcs = response.functionCalls();
        const modelParts = response.candidates?.[0]?.content?.parts || [];
        contents.push({ role: 'model', parts: modelParts });

        const userParts = [];

        for (const fc of fcs) {
          const { name, args } = fc;
          if (!functionsCalled.includes(name)) {
            functionsCalled.push(name);
          }

          let toolResult = null;

          if (name === 'exportReportToPDF') {
            const title = args.title || (lang === 'en' ? 'Matir Bank - Report' : 'মাটির ব্যাংক - রিপোর্ট');
            const rows = args.rows || [];
            const columns = args.columns || [];
            pdfUrl = await generateReportPDF({ title, rows, columns, lang });
            toolResult = { success: true, pdfUrl, message: 'PDF report generated successfully.' };
          } else if (toolFunctions[name]) {
            toolResult = await toolFunctions[name](args || {});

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

          const formattedResponse = Array.isArray(toolResult)
            ? { data: toolResult }
            : (typeof toolResult === 'object' && toolResult !== null
                ? toolResult
                : { result: toolResult });

          userParts.push({
            functionResponse: {
              name,
              response: formattedResponse,
            },
          });
        }

        contents.push({ role: 'user', parts: userParts });
        result = await model.generateContent({ contents });
        response = result.response;
      }

      const replyText = response.text() || (lang === 'en' ? 'No response received. Please try asking differently.' : 'উত্তর পাওয়া যায়নি। অনুগ্রহ করে অন্যভাবে জিজ্ঞেস করুন।');

      return {
        reply: replyText,
        functionsCalled,
        tableData,
        pdfUrl,
      };
    };

    let chatResult;
    try {
      chatResult = await executeChatWithModel(primaryModelName);
    } catch (primaryErr) {
      const isRecoverable = primaryErr.status === 404 || 
                            primaryErr.status === 503 || 
                            primaryErr.status === 429 || 
                            primaryErr.message?.includes('429') ||
                            primaryErr.message?.includes('quota');
                            
      if (isRecoverable) {
        console.warn(`Primary model ${primaryModelName} encountered ${primaryErr.status || primaryErr.message}. Retrying with fallback model ${fallbackModelName}...`);
        chatResult = await executeChatWithModel(fallbackModelName);
      } else {
        throw primaryErr;
      }
    }

    res.json(chatResult);
  } catch (error) {
    console.error('Admin AI Chat Error:', error);
    const isRateLimit = error.status === 429 || error.message?.includes('429') || error.message?.includes('quota');
    const userFriendlyMessage = isRateLimit
      ? (lang === 'en'
          ? 'AI request rate limit reached. Please wait a few seconds and try again.'
          : 'AI সেবার সীমা (Quota/Rate Limit) সাময়িকভাবে অতিক্রম করেছে। অনুগ্রহ করে কয়েক সেকেন্ড পর পুনরায় চেষ্টা করুন।')
      : (lang === 'en'
          ? 'Sorry, an error occurred while processing your query.'
          : 'দুঃখিত, আপনার প্রশ্নের উত্তর দিতে একটি সমস্যা হয়েছে।');

    res.status(500).json({
      message: 'An error occurred: ' + error.message,
      reply: userFriendlyMessage,
      error: error.message,
    });
  }
};
