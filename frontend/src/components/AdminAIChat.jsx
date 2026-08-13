import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { aiAPI } from '../services/api.js';
import { Bot, MessageSquare, X, Send, Download, Loader2, Sparkles, Table as TableIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const EXAMPLE_QUESTIONS = [
  'এই বছরের মোট আয় কত?',
  'ওভারডিউ ব্যাংক কতগুলো আছে?',
  'টিম লিডারদের পারফরমেন্স দেখাও',
  'আজকের কালেকশন রিপোর্ট টেবিল আকারে দাও',
];

export default function AdminAIChat() {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      sender: 'ai',
      text: 'আসসালামু আলাইকুম! আমি মাটির ব্যাংক AI সহকারী। প্রতিষ্ঠানের আয়, ওভারডিউ ব্যাংক বা লিডার পারফরমেন্স সম্পর্কে যেকোনো প্রশ্ন জিজ্ঞেস করুন।',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  // Render chat panel only for team_leader_head
  if (!user || user.role !== 'team_leader_head') {
    return null;
  }

  const handleSend = async (textToSend) => {
    const query = textToSend || input;
    if (!query.trim() || loading) return;

    const userMsg = { sender: 'user', text: query };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      // Format history for backend
      const history = messages
        .filter(m => m.text)
        .slice(-6)
        .map(m => ({
          role: m.sender === 'user' ? 'user' : 'assistant',
          text: m.text,
        }));

      const response = await aiAPI.chat(query, history);

      const aiMsg = {
        sender: 'ai',
        text: response.reply,
        tableData: response.tableData,
        pdfUrl: response.pdfUrl,
      };

      setMessages(prev => [...prev, aiMsg]);
    } catch (err) {
      setMessages(prev => [
        ...prev,
        {
          sender: 'ai',
          text: err.message || 'দুঃখিত, তথ্য প্রক্রিয়া করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {/* Floating Toggle Button */}
      {!isOpen && (
        <motion.button
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setIsOpen(true)}
          className="flex items-center gap-2 bg-clay-500 text-white px-4 py-3 rounded-full shadow-2xl hover:bg-clay-600 transition font-bold text-sm shadow-clay-500/30"
        >
          <Sparkles className="w-5 h-5 animate-pulse" />
          <span>AI অ্যাসিস্ট্যান্ট</span>
        </motion.button>
      )}

      {/* Floating Chat Panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="w-[92vw] sm:w-[420px] h-[550px] max-h-[85vh] bg-white rounded-3xl shadow-2xl border border-slate-100 flex flex-col overflow-hidden text-left"
          >
            {/* Header */}
            <div className="bg-clay-500 text-white p-4 flex items-center justify-between shadow-md">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center text-white backdrop-blur-sm">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base leading-tight">মাটির ব্যাংক AI সহকারী</h3>
                  <p className="text-[10px] text-clay-100">লাইভ ডাটাবেজ কোয়েরি ও রিপোর্ট</p>
                </div>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 hover:bg-white/20 rounded-full transition"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>

            {/* Messages Scroll View */}
            <div className="flex-1 p-4 overflow-y-auto space-y-4 bg-slate-50/50">
              {messages.map((msg, i) => (
                <div
                  key={i}
                  className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl p-3.5 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.sender === 'user'
                        ? 'bg-clay-500 text-white rounded-br-none shadow-md shadow-clay-500/10'
                        : 'bg-white text-slate-800 border border-slate-150 rounded-bl-none shadow-sm'
                    }`}
                  >
                    {msg.text}

                    {/* Render Table Data if available */}
                    {msg.tableData && msg.tableData.rows && msg.tableData.rows.length > 0 && (
                      <div className="mt-3 overflow-x-auto border border-slate-200 rounded-xl bg-white text-slate-800 text-xs">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-clay-50 border-b text-[10px] uppercase font-bold text-clay-700">
                              {Object.keys(msg.tableData.rows[0]).map((col) => (
                                <th key={col} className="p-2 border-r last:border-r-0">
                                  {col}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {msg.tableData.rows.slice(0, 10).map((row, rIdx) => (
                              <tr key={rIdx} className="border-b last:border-b-0 hover:bg-slate-50">
                                {Object.values(row).map((val, cIdx) => (
                                  <td key={cIdx} className="p-2 border-r last:border-r-0 text-[11px]">
                                    {typeof val === 'object' ? JSON.stringify(val) : String(val)}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* PDF Download Button */}
                    {msg.pdfUrl && (
                      <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
                          <TableIcon className="w-3.5 h-3.5 text-clay-500" /> কালেকশন রিপোর্ট তৈরি হয়েছে
                        </span>
                        <a
                          href={`http://localhost:5000${msg.pdfUrl}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-clay-500 text-white rounded-lg font-bold text-xs hover:bg-clay-600 transition shadow"
                        >
                          <Download className="w-3.5 h-3.5" /> PDF ডাউনলোড
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex items-start gap-2">
                  <div className="bg-white border border-slate-150 p-3 rounded-2xl rounded-bl-none text-slate-500 text-xs flex items-center gap-2 shadow-sm">
                    <Loader2 className="w-4 h-4 animate-spin text-clay-500" />
                    <span>ডাটাবেজ থেকে তথ্য আনা হচ্ছে...</span>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Example Question Chips on initial state */}
            {messages.length === 1 && (
              <div className="p-3 bg-white border-t border-slate-100 flex flex-wrap gap-1.5">
                {EXAMPLE_QUESTIONS.map((q, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSend(q)}
                    className="text-[11px] px-2.5 py-1 bg-clay-50 text-clay-700 hover:bg-clay-100 border border-clay-200 rounded-full transition"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {/* Input Area */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="p-3 bg-white border-t border-slate-150 flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="প্রশ্ন বা রিপোর্ট নির্দেশ লিখুন..."
                disabled={loading}
                className="flex-1 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-clay-500"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="p-2.5 bg-clay-500 hover:bg-clay-600 text-white rounded-xl transition shadow disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
