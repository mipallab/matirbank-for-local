import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { aiAPI } from '../services/api.js';
import { useTranslation } from 'react-i18next';
import {
  Bot,
  User as UserIcon,
  Sparkles,
  Send,
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  Download,
  Copy,
  Search,
  MessageSquare,
  Database,
  Table as TableIcon,
  FileText,
  Clock,
  RotateCcw,
  Zap,
  Info,
  Menu,
  ShieldCheck,
  CornerDownLeft
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const STORAGE_KEY = 'matir_bank_ai_sessions_v1';

// Helper: group sessions by date category
const groupSessionsByDate = (sessions, lang = 'bn') => {
  const groups = {
    today: [],
    yesterday: [],
    last7Days: [],
    last30Days: [],
    older: [],
  };

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const startOf7Days = startOfToday - 7 * 24 * 60 * 60 * 1000;
  const startOf30Days = startOfToday - 30 * 24 * 60 * 60 * 1000;

  sessions.forEach(session => {
    const time = new Date(session.updatedAt || session.createdAt).getTime();
    if (time >= startOfToday) {
      groups.today.push(session);
    } else if (time >= startOfYesterday) {
      groups.yesterday.push(session);
    } else if (time >= startOf7Days) {
      groups.last7Days.push(session);
    } else if (time >= startOf30Days) {
      groups.last30Days.push(session);
    } else {
      groups.older.push(session);
    }
  });

  const labels = {
    today: lang === 'bn' ? 'আজ (Today)' : 'Today',
    yesterday: lang === 'bn' ? 'গতকাল (Yesterday)' : 'Yesterday',
    last7Days: lang === 'bn' ? 'গত ৭ দিন (Previous 7 Days)' : 'Previous 7 Days',
    last30Days: lang === 'bn' ? 'গত ৩০ দিন (Previous 30 Days)' : 'Previous 30 Days',
    older: lang === 'bn' ? 'পূর্বের চ্যাট (Older)' : 'Older',
  };

  return Object.keys(groups)
    .filter(key => groups[key].length > 0)
    .map(key => ({
      key,
      label: labels[key],
      sessions: groups[key].sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt)),
    }));
};

// Simple Markdown / Rich Text Formatter Component
const FormattedMessage = ({ text }) => {
  if (!text) return null;

  // Split by line breaks
  const lines = text.split('\n');

  return (
    <div className="space-y-1.5 leading-relaxed text-sm sm:text-[15px]">
      {lines.map((line, idx) => {
        let trimmed = line.trim();

        // Empty line
        if (!trimmed) {
          return <div key={idx} className="h-1.5" />;
        }

        // Heading 3 (###) or Heading 2 (##)
        if (trimmed.startsWith('### ')) {
          return (
            <h4 key={idx} className="font-bold text-slate-900 dark:text-slate-100 text-base mt-2 mb-1">
              {parseInline(trimmed.replace(/^###\s+/, ''))}
            </h4>
          );
        }
        if (trimmed.startsWith('## ')) {
          return (
            <h3 key={idx} className="font-extrabold text-slate-900 dark:text-white text-lg mt-3 mb-1 text-clay-600 dark:text-clay-400">
              {parseInline(trimmed.replace(/^##\s+/, ''))}
            </h3>
          );
        }

        // Bullet point (* or -)
        if (trimmed.startsWith('* ') || trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
          const content = trimmed.replace(/^(\*|-|•)\s+/, '');
          return (
            <div key={idx} className="flex items-start gap-2 ml-1 sm:ml-2">
              <span className="text-clay-500 font-bold mt-1 text-xs">•</span>
              <span className="flex-1">{parseInline(content)}</span>
            </div>
          );
        }

        // Numbered list (1. 2.)
        const numMatch = trimmed.match(/^(\d+)\.\s+(.*)/);
        if (numMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 ml-1 sm:ml-2">
              <span className="font-bold text-clay-600 dark:text-clay-400 text-xs mt-0.5 min-w-[16px]">
                {numMatch[1]}.
              </span>
              <span className="flex-1">{parseInline(numMatch[2])}</span>
            </div>
          );
        }

        // Standard Paragraph
        return (
          <p key={idx} className="text-slate-800 dark:text-slate-200">
            {parseInline(trimmed)}
          </p>
        );
      })}
    </div>
  );
};

// Parse bold **text**, code `code`, and highlights
const parseInline = (text) => {
  if (!text) return '';
  // Split by bold (**...**)
  const parts = text.split(/(\*\*.*?\*\*|`.*?`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-slate-900 dark:text-slate-100">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={i} className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-clay-600 dark:text-clay-300 font-mono text-xs">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
};

export default function AdminAIChatPage() {
  const { user } = useAuth();
  const { t, i18n } = useTranslation();

  // Sessions state
  const [sessions, setSessions] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error('Failed to load chat history:', e);
    }
    return [];
  });

  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [editingTitleId, setEditingTitleId] = useState(null);
  const [editTitleValue, setEditTitleValue] = useState('');

  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  // Initialize or select active session
  useEffect(() => {
    if (sessions.length > 0 && !currentSessionId) {
      setCurrentSessionId(sessions[0].id);
    } else if (sessions.length === 0 && !currentSessionId) {
      createNewChat();
    }
  }, [sessions, currentSessionId]);

  // Persist sessions to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
    } catch (e) {
      console.error('Failed to save chat history:', e);
    }
  }, [sessions]);

  // Current session object
  const currentSession = sessions.find(s => s.id === currentSessionId) || {
    id: currentSessionId || 'default',
    title: i18n.language === 'bn' ? 'নতুন চ্যাট' : 'New Chat',
    messages: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  // Scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [currentSession.messages, loading]);

  // Auto resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
    }
  }, [input]);

  const createNewChat = () => {
    const newId = 'session_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
    const newSession = {
      id: newId,
      title: i18n.language === 'bn' ? 'নতুন কথোপকথন' : 'New Conversation',
      messages: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setSessions(prev => [newSession, ...prev]);
    setCurrentSessionId(newId);
    setInput('');
    setTimeout(() => textareaRef.current?.focus(), 100);
  };

  const deleteSession = (sessionId, e) => {
    e?.stopPropagation();
    const remaining = sessions.filter(s => s.id !== sessionId);
    setSessions(remaining);
    if (currentSessionId === sessionId) {
      if (remaining.length > 0) {
        setCurrentSessionId(remaining[0].id);
      } else {
        createNewChat();
      }
    }
  };

  const clearAllHistory = () => {
    if (window.confirm(i18n.language === 'bn' ? 'আপনি কি সব চ্যাট হিস্ট্রি মুছে ফেলতে চান?' : 'Are you sure you want to clear all chat history?')) {
      setSessions([]);
      createNewChat();
    }
  };

  const startRenameSession = (session, e) => {
    e?.stopPropagation();
    setEditingTitleId(session.id);
    setEditTitleValue(session.title);
  };

  const saveRenameSession = (sessionId) => {
    if (editTitleValue.trim()) {
      setSessions(prev =>
        prev.map(s => (s.id === sessionId ? { ...s, title: editTitleValue.trim(), updatedAt: Date.now() } : s))
      );
    }
    setEditingTitleId(null);
  };

  const handleCopyText = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSend = async (textToSend) => {
    const query = textToSend || input;
    if (!query.trim() || loading) return;

    const userMessage = {
      id: 'msg_' + Date.now(),
      sender: 'user',
      text: query.trim(),
      timestamp: Date.now(),
    };

    // Auto title from first user query if session is new
    const isFirstMessage = currentSession.messages.length === 0;
    const autoTitle = isFirstMessage
      ? query.trim().length > 30
        ? query.trim().substring(0, 30) + '...'
        : query.trim()
      : currentSession.title;

    // Update active session with user message immediately
    setSessions(prev =>
      prev.map(s => {
        if (s.id === currentSessionId) {
          return {
            ...s,
            title: isFirstMessage ? autoTitle : s.title,
            updatedAt: Date.now(),
            messages: [...s.messages, userMessage],
          };
        }
        return s;
      })
    );

    setInput('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    setLoading(true);

    try {
      // Build conversation history payload
      const historyPayload = currentSession.messages
        .filter(m => m.text)
        .slice(-8)
        .map(m => ({
          role: m.sender === 'user' ? 'user' : 'assistant',
          text: m.text,
        }));

      const response = await aiAPI.chat(query, historyPayload, i18n.language);

      const aiMessage = {
        id: 'msg_ai_' + Date.now(),
        sender: 'ai',
        text: response.reply,
        functionsCalled: response.functionsCalled || [],
        tableData: response.tableData || null,
        pdfUrl: response.pdfUrl || null,
        timestamp: Date.now(),
      };

      setSessions(prev =>
        prev.map(s => {
          if (s.id === currentSessionId) {
            return {
              ...s,
              updatedAt: Date.now(),
              messages: [...s.messages, aiMessage],
            };
          }
          return s;
        })
      );
    } catch (err) {
      const errorMessage = {
        id: 'msg_err_' + Date.now(),
        sender: 'ai',
        text: err.message || (i18n.language === 'bn' ? 'দুঃখিত, তথ্য লোড করতে সমস্যা হয়েছে।' : 'An error occurred while fetching response.'),
        isError: true,
        timestamp: Date.now(),
      };

      setSessions(prev =>
        prev.map(s => {
          if (s.id === currentSessionId) {
            return {
              ...s,
              updatedAt: Date.now(),
              messages: [...s.messages, errorMessage],
            };
          }
          return s;
        })
      );
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Filter sessions by search query
  const filteredSessions = sessions.filter(s =>
    s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.messages.some(m => m.text?.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const dateGroupedSessions = groupSessionsByDate(filteredSessions, i18n.language);

  const PROMPT_SUGGESTIONS = i18n.language === 'bn' ? [
    {
      icon: '📊',
      title: 'মোট কালেকশন হিসাব',
      desc: 'এই বছর এ পর্যন্ত সংগৃহীত মোট টাকার পরিমাণ কত?',
      query: 'এই বছরের সর্বমোট কালেকশন কত টাকা এবং কয়টি কালেকশন হয়েছে?',
    },
    {
      icon: '⚠️',
      title: 'ওভারডিউ ব্যাংক তালিকা',
      desc: 'কোন কোন ব্যাংকের কালেকশন ৪ মাসের বেশি বকেয়া?',
      query: 'ওভারডিউ ব্যাংক কতগুলো আছে এবং কার কার?',
    },
    {
      icon: '🏆',
      title: 'টিম লিডারদের পারফরমেন্স',
      desc: 'কার অধীনে কত ব্যাংক এবং কত টাকা সংগৃহীত হয়েছে?',
      query: 'টিম লিডারদের পারফরমেন্সের পূর্ণাঙ্গ বিবরণ দেখাও',
    },
    {
      icon: '📑',
      title: 'কালেকশন টেবিল ও রিপোর্ট',
      desc: 'সম্প্রতি সংগৃহীত ব্যাংকগুলোর টেবিল ও বিস্তারিত তথ্য',
      query: 'আজকের কালেকশন রিপোর্ট টেবিল আকারে দাও',
    },
  ] : [
    {
      icon: '📊',
      title: 'Total Collections',
      desc: 'What is the total amount collected this year?',
      query: 'What is the total collection this year and how many batches?',
    },
    {
      icon: '⚠️',
      title: 'Overdue Banks List',
      desc: 'Which banks have had no collection for 4+ months?',
      query: 'How many overdue banks exist and who are their owners?',
    },
    {
      icon: '🏆',
      title: 'Team Leader Performance',
      desc: 'Compare collections and managed banks per team leader',
      query: 'Show detailed team leader performance metrics',
    },
    {
      icon: '📑',
      title: 'Collection Summary Table',
      desc: 'Get recent collection records formatted as a structured table',
      query: 'Give today collection report in a table format',
    },
  ];

  return (
    <div className="flex h-[calc(100vh-4rem)] -mt-8 -mx-4 sm:-mx-6 lg:-mx-8 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 overflow-hidden font-sans">
      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40 md:hidden"
          />
        )}
      </AnimatePresence>

      {/* =========================================
          LEFT SIDEBAR (ChatGPT / Claude Style)
         ========================================= */}
      <aside
        className={`fixed md:static inset-y-0 left-0 z-50 md:z-auto w-72 sm:w-80 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transition-transform duration-300 ease-in-out ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full md:hidden'
        }`}
      >
        {/* Top Actions: New Chat & Close */}
        <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <button
            onClick={createNewChat}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-clay-500 to-amber-600 hover:from-clay-600 hover:to-amber-700 text-white text-sm font-bold rounded-xl shadow-sm transition duration-150 group"
          >
            <Plus className="w-4 h-4 transition-transform group-hover:rotate-90" />
            <span>{i18n.language === 'bn' ? 'নতুন চ্যাট' : 'New Chat'}</span>
          </button>

          <button
            onClick={() => setSidebarOpen(false)}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 md:hidden transition"
            title="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search Bar */}
        <div className="px-3.5 pt-3 pb-2">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={i18n.language === 'bn' ? 'চ্যাট খুঁজুন...' : 'Search chats...'}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-clay-500 text-slate-700 dark:text-slate-200"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Date-wise Sessions List */}
        <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-4 custom-scrollbar">
          {dateGroupedSessions.length === 0 ? (
            <div className="text-center py-12 px-4">
              <MessageSquare className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
              <p className="text-xs text-slate-400">
                {searchQuery
                  ? i18n.language === 'bn'
                    ? 'কোনো কথোপকথন মেলেনি'
                    : 'No matching chats found'
                  : i18n.language === 'bn'
                  ? 'এখনও কোনো চ্যাট ইতিহাস নেই'
                  : 'No chat history yet'}
              </p>
            </div>
          ) : (
            dateGroupedSessions.map(group => (
              <div key={group.key} className="space-y-1">
                <div className="px-2.5 py-1 text-[11px] font-bold tracking-wider text-slate-400 dark:text-slate-500 uppercase flex items-center gap-1.5">
                  <Clock className="w-3 h-3 text-clay-500/70" />
                  <span>{group.label}</span>
                </div>

                <div className="space-y-0.5">
                  {group.sessions.map(session => {
                    const isActive = session.id === currentSessionId;
                    const isEditing = editingTitleId === session.id;

                    return (
                      <div
                        key={session.id}
                        onClick={() => {
                          setCurrentSessionId(session.id);
                          if (window.innerWidth < 768) setSidebarOpen(false);
                        }}
                        className={`group relative flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium cursor-pointer transition-all duration-150 ${
                          isActive
                            ? 'bg-clay-50 dark:bg-clay-950/40 text-clay-700 dark:text-clay-300 font-semibold border border-clay-200 dark:border-clay-800/60 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2 overflow-hidden flex-1 mr-2">
                          <MessageSquare className={`w-3.5 h-3.5 flex-shrink-0 ${isActive ? 'text-clay-500' : 'text-slate-400'}`} />
                          
                          {isEditing ? (
                            <input
                              type="text"
                              value={editTitleValue}
                              onChange={e => setEditTitleValue(e.target.value)}
                              onKeyDown={e => {
                                if (e.key === 'Enter') saveRenameSession(session.id);
                                if (e.key === 'Escape') setEditingTitleId(null);
                              }}
                              autoFocus
                              onClick={e => e.stopPropagation()}
                              className="w-full bg-white dark:bg-slate-800 px-1.5 py-0.5 border border-clay-500 rounded text-xs focus:outline-none"
                            />
                          ) : (
                            <span className="truncate text-left">{session.title}</span>
                          )}
                        </div>

                        {/* Actions on Hover / Active */}
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          {isEditing ? (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                saveRenameSession(session.id);
                              }}
                              className="p-1 hover:text-emerald-600 rounded"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <>
                              <button
                                onClick={(e) => startRenameSession(session, e)}
                                className="p-1 hover:text-clay-600 dark:hover:text-clay-400 rounded text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
                                title="Rename"
                              >
                                <Edit2 className="w-3 h-3" />
                              </button>
                              <button
                                onClick={(e) => deleteSession(session.id, e)}
                                className="p-1 hover:text-rose-600 dark:hover:text-rose-400 rounded text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
                                title="Delete"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Sidebar Footer: Model Info & Clear All */}
        <div className="p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 space-y-2">
          <div className="flex items-center justify-between px-2 text-[11px] text-slate-500">
            <span className="flex items-center gap-1.5 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              Gemini 3.7 Flash
            </span>
            <span className="text-[10px] bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.5 rounded-full font-bold border border-emerald-200 dark:border-emerald-800">
              Live DB
            </span>
          </div>

          {sessions.length > 0 && (
            <button
              onClick={clearAllHistory}
              className="w-full text-center text-[11px] font-semibold text-rose-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 py-1.5 rounded-lg transition duration-150 flex items-center justify-center gap-1"
            >
              <Trash2 className="w-3 h-3" />
              <span>{i18n.language === 'bn' ? 'সব ইতিহাস মুছুন' : 'Clear All History'}</span>
            </button>
          )}
        </div>
      </aside>

      {/* =========================================
          MAIN CHAT AREA (ChatGPT / Claude Style)
         ========================================= */}
      <main className="flex-1 flex flex-col h-full bg-white dark:bg-slate-950 relative overflow-hidden">
        {/* Top Header Bar */}
        <header className="h-14 px-4 sm:px-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-white/80 dark:bg-slate-900/80 backdrop-blur-md z-10 flex-shrink-0">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 text-slate-500 hover:text-slate-800 dark:hover:text-slate-100 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-clay-500 text-white flex items-center justify-center shadow-md shadow-clay-500/20">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="flex flex-col text-left">
                <span className="font-bold text-sm text-slate-800 dark:text-slate-100 leading-tight">
                  {currentSession.title}
                </span>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 flex items-center gap-1">
                  <Database className="w-2.5 h-2.5 text-emerald-500" />
                  {i18n.language === 'bn' ? 'মনোহরদী প্রি-সেল ডাটাবেস সংযুক্ত' : 'Monoharadi DB Connected'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={createNewChat}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{i18n.language === 'bn' ? 'নতুন চ্যাট' : 'New'}</span>
            </button>
          </div>
        </header>

        {/* Message Thread Scroll Area */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 custom-scrollbar">
          {/* Empty Conversation / Welcome Canvas */}
          {currentSession.messages.length === 0 ? (
            <div className="max-w-3xl mx-auto py-8 sm:py-12 text-center space-y-8 animate-fade-in">
              <div className="space-y-3">
                <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-clay-500 to-amber-500 text-white flex items-center justify-center mx-auto shadow-xl shadow-clay-500/20">
                  <Bot className="w-8 h-8 animate-pulse" />
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  {i18n.language === 'bn'
                    ? 'আসসালামু আলাইকুম, প্রধান সমন্বয়কারী'
                    : 'Welcome, Admin Head'}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
                  {i18n.language === 'bn'
                    ? 'মাটির ব্যাংকের যে-কোনো কালেকশন, লিডার পারফরমেন্স বা ওভারডিউ সংক্রান্ত তথ্য জানতে নিচে ক্লিক করুন অথবা আপনার প্রশ্ন লিখুন।'
                    : 'Ask anything about Matir Bank collections, leader performance, overdue bank audits, or generate custom reports.'}
                </p>
              </div>

              {/* Prompt Suggestion Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                {PROMPT_SUGGESTIONS.map((sug, i) => (
                  <motion.button
                    key={i}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleSend(sug.query)}
                    className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-clay-500 dark:hover:border-clay-500/60 shadow-xs hover:shadow-md transition-all group"
                  >
                    <div className="flex items-start gap-3">
                      <span className="text-2xl p-2 rounded-xl bg-slate-50 dark:bg-slate-800 group-hover:bg-clay-50 dark:group-hover:bg-clay-950/40 transition">
                        {sug.icon}
                      </span>
                      <div className="space-y-0.5 flex-1">
                        <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200 group-hover:text-clay-600 dark:group-hover:text-clay-400 transition">
                          {sug.title}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug">
                          {sug.desc}
                        </p>
                      </div>
                    </div>
                  </motion.button>
                ))}
              </div>
            </div>
          ) : (
            /* Active Message List */
            <div className="max-w-3xl mx-auto space-y-6">
              {currentSession.messages.map((msg, index) => (
                <motion.div
                  key={msg.id || index}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className={`flex gap-3 sm:gap-4 ${
                    msg.sender === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {/* AI Avatar */}
                  {msg.sender === 'ai' && (
                    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-2xl bg-gradient-to-tr from-clay-500 to-amber-500 text-white flex items-center justify-center flex-shrink-0 shadow-md shadow-clay-500/20 mt-0.5">
                      <Bot className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                  )}

                  {/* Message Content Bubble */}
                  <div
                    className={`max-w-[88%] sm:max-w-[80%] rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-xs text-left ${
                      msg.sender === 'user'
                        ? 'bg-clay-500 text-white rounded-br-xs'
                        : msg.isError
                        ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 border border-rose-200 dark:border-rose-800/60'
                        : 'bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-100 rounded-bl-xs'
                    }`}
                  >
                    {/* Database Tool Badges */}
                    {msg.functionsCalled && msg.functionsCalled.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-3">
                        {msg.functionsCalled.map((func, fIdx) => (
                          <span
                            key={fIdx}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                          >
                            <Zap className="w-3 h-3 text-amber-500" />
                            <span>DB Tool: {func}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Message Body */}
                    {msg.sender === 'user' ? (
                      <p className="text-sm sm:text-[15px] whitespace-pre-wrap leading-relaxed">
                        {msg.text}
                      </p>
                    ) : (
                      <FormattedMessage text={msg.text} />
                    )}

                    {/* Table Data Render (if any) */}
                    {msg.tableData && msg.tableData.rows && msg.tableData.rows.length > 0 && (
                      <div className="mt-4 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-950/60">
                        <div className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                          <span className="flex items-center gap-1.5">
                            <TableIcon className="w-3.5 h-3.5 text-clay-500" />
                            {i18n.language === 'bn' ? 'ডাটা টেবিল' : 'Data Table'} ({msg.tableData.rows.length} {i18n.language === 'bn' ? 'রেকর্ড' : 'rows'})
                          </span>
                        </div>
                        <div className="overflow-x-auto max-h-64 custom-scrollbar">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead>
                              <tr className="bg-slate-100/60 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                                {Object.keys(msg.tableData.rows[0]).map((colKey, colIdx) => (
                                  <th key={colIdx} className="px-3 py-2 font-bold whitespace-nowrap capitalize">
                                    {colKey.replace(/([A-Z])/g, ' $1')}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                              {msg.tableData.rows.map((row, rIdx) => (
                                <tr key={rIdx} className="hover:bg-white dark:hover:bg-slate-900 transition">
                                  {Object.values(row).map((val, vIdx) => (
                                    <td key={vIdx} className="px-3 py-2 whitespace-nowrap text-slate-700 dark:text-slate-300">
                                      {val !== null && val !== undefined ? String(val) : '-'}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* PDF Download Card */}
                    {msg.pdfUrl && (
                      <div className="mt-4 p-3.5 rounded-2xl bg-gradient-to-r from-clay-50 to-amber-50 dark:from-slate-800 dark:to-slate-800/60 border border-clay-200 dark:border-slate-700 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <div className="p-2 rounded-xl bg-clay-500 text-white">
                            <FileText className="w-5 h-5" />
                          </div>
                          <div>
                            <h5 className="font-bold text-xs text-slate-900 dark:text-white">
                              {i18n.language === 'bn' ? 'জেনারেটকৃত PDF রিপোর্ট' : 'Generated PDF Report'}
                            </h5>
                            <span className="text-[10px] text-slate-500">Ready for download</span>
                          </div>
                        </div>
                        <a
                          href={msg.pdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-clay-500 hover:bg-clay-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{i18n.language === 'bn' ? 'ডাউনলোড' : 'Download'}</span>
                        </a>
                      </div>
                    )}

                    {/* Message Actions (Copy & Time) */}
                    <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
                      <span>
                        {new Date(msg.timestamp || Date.now()).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>

                      <button
                        onClick={() => handleCopyText(msg.text, msg.id)}
                        className="hover:text-slate-600 dark:hover:text-slate-200 flex items-center gap-1 transition"
                        title="Copy message"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-500" />
                            <span className="text-emerald-500 font-bold">{i18n.language === 'bn' ? 'কপি হয়েছে' : 'Copied'}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>{i18n.language === 'bn' ? 'কপি' : 'Copy'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* User Avatar */}
                  {msg.sender === 'user' && (
                    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-2xl bg-slate-800 dark:bg-slate-700 text-white flex items-center justify-center font-bold text-xs flex-shrink-0 mt-0.5 shadow-md">
                      {user?.name?.charAt(0) || 'A'}
                    </div>
                  )}
                </motion.div>
              ))}

              {/* Loading / Thinking Indicator */}
              {loading && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex gap-3 sm:gap-4 items-start"
                >
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-2xl bg-gradient-to-tr from-clay-500 to-amber-500 text-white flex items-center justify-center flex-shrink-0 shadow-md shadow-clay-500/20 mt-0.5 animate-pulse">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center gap-3">
                    <div className="flex gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-clay-500 animate-bounce [animation-delay:-0.3s]"></span>
                      <span className="w-2 h-2 rounded-full bg-clay-500 animate-bounce [animation-delay:-0.15s]"></span>
                      <span className="w-2 h-2 rounded-full bg-clay-500 animate-bounce"></span>
                    </div>
                    <span className="text-xs text-slate-500 font-medium">
                      {i18n.language === 'bn'
                        ? 'ডাটাবেস অ্যানালাইসিস ও উত্তর তৈরি হচ্ছে...'
                        : 'Querying database & formulating response...'}
                    </span>
                  </div>
                </motion.div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* =========================================
            BOTTOM FLOATING INPUT BAR (ChatGPT / Claude Style)
           ========================================= */}
        <div className="p-4 sm:p-6 bg-gradient-to-t from-white via-white to-transparent dark:from-slate-950 dark:via-slate-950 dark:to-transparent flex-shrink-0">
          <div className="max-w-3xl mx-auto space-y-2">
            {/* Quick Action Chips above textarea */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 custom-scrollbar text-xs">
              <span className="text-slate-400 text-[11px] font-bold flex items-center gap-1 pl-1">
                <Sparkles className="w-3 h-3 text-clay-500" />
                {i18n.language === 'bn' ? 'দ্রুত প্রশ্ন:' : 'Quick:'}
              </span>
              {[
                { label: 'চলতি বছরের জমা', q: 'এই বছরের মোট কালেকশন কত?' },
                { label: 'ওভারডিউ ব্যাংক', q: 'ওভারডিউ ব্যাংক কতগুলো আছে?' },
                { label: 'টিম লিডার রিপোর্ট', q: 'টিম লিডারদের পারফরমেন্স দেখাও' },
                { label: 'আজকের টেবিল', q: 'আজকের কালেকশন রিপোর্ট টেবিল আকারে দাও' },
              ].map((chip, cIdx) => (
                <button
                  key={cIdx}
                  onClick={() => handleSend(chip.q)}
                  disabled={loading}
                  className="px-3 py-1 rounded-full bg-slate-100 hover:bg-clay-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 hover:text-clay-600 dark:hover:text-clay-400 font-medium whitespace-nowrap transition border border-slate-200/60 dark:border-slate-700 disabled:opacity-50"
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* Input Field Box */}
            <div className="relative rounded-3xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 focus-within:border-clay-500 dark:focus-within:border-clay-500 shadow-md focus-within:shadow-xl transition-all duration-200">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  i18n.language === 'bn'
                    ? 'আপনার প্রশ্ন লিখুন (যেমন: এই বছরের মোট কালেকশন কত?)...'
                    : 'Ask anything about collections, overdue banks, leaders...'
                }
                rows={1}
                disabled={loading}
                className="w-full pl-5 pr-14 py-3.5 text-sm bg-transparent rounded-3xl resize-none focus:outline-none text-slate-800 dark:text-slate-100 placeholder-slate-400 max-h-48 custom-scrollbar leading-relaxed"
              />

              {/* Send Button */}
              <button
                onClick={() => handleSend()}
                disabled={!input.trim() || loading}
                className={`absolute right-2.5 bottom-2.5 p-2 rounded-2xl flex items-center justify-center transition-all duration-200 ${
                  input.trim() && !loading
                    ? 'bg-clay-500 hover:bg-clay-600 text-white shadow-md hover:scale-105 active:scale-95'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                }`}
                title="Send message (Enter)"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>

            {/* Disclaimer Caption */}
            <p className="text-[11px] text-center text-slate-400 dark:text-slate-500 flex items-center justify-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-500" />
              <span>
                {i18n.language === 'bn'
                  ? 'মাটির ব্যাংক AI সরাসরি MongoDB থেকে রিয়েল-টাইম তথ্য বিশ্লেষণ করে উত্তর দেয়।'
                  : 'Matir Bank AI queries real-time MongoDB data. Read-only and strictly verified.'}
              </span>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
