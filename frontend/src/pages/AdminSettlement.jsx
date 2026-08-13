import React, { useState, useEffect } from 'react';
import { settlementAPI, aiAPI } from '../services/api.js';
import { useSocket } from '../context/SocketContext.jsx';
import { CheckCircle2, Upload, FileText, AlertCircle, RefreshCw, Sparkles, Building2, User, Phone, Check, ShieldCheck } from 'lucide-react';

export default function AdminSettlement() {
  const { socket } = useSocket();
  const [activeTab, setActiveTab] = useState('manual'); // 'manual' | 'ai'
  const [collections, setCollections] = useState([]);
  const [mrInputs, setMrInputs] = useState({}); // { collectionId: mrNumber }
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // AI State
  const [aiFile, setAiFile] = useState(null);
  const [aiExtracting, setAiExtracting] = useState(false);
  const [aiResult, setAiResult] = useState(null);

  const fetchSettlementView = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await settlementAPI.getAdminView();
      setCollections(data.collections || []);
      
      // Initialize mrInputs
      const initialInputs = {};
      (data.collections || []).forEach(c => {
        initialInputs[c._id] = c.mrNumber || '';
      });
      setMrInputs(initialInputs);
    } catch (err) {
      setError(err.message || 'নিষ্পত্তি তালিকা লোড করতে ব্যর্থ হয়েছে।');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettlementView();

    // 60s periodic fallback
    const interval = setInterval(fetchSettlementView, 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!socket) return;

    const events = [
      'collection:handover_requested',
      'collection:handover_accepted',
      'collection:settled',
      'collection:approved',
    ];

    events.forEach(evt => {
      socket.on(evt, fetchSettlementView);
    });

    return () => {
      events.forEach(evt => {
        socket.off(evt, fetchSettlementView);
      });
    };
  }, [socket]);

  const handleMrChange = (id, val) => {
    setMrInputs(prev => ({ ...prev, [id]: val }));
  };

  const handleSingleSettle = async (collectionId) => {
    const mrNumber = mrInputs[collectionId];
    if (!mrNumber || !mrNumber.trim()) {
      alert('অনুগ্রহ করে মানি রিসিট (MR) নম্বর লিখুন।');
      return;
    }

    setSubmitting(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await settlementAPI.settleOne(collectionId, mrNumber.trim());
      setSuccessMsg(res.message || 'সফলভাবে নিষ্পত্তি হয়েছে।');
      fetchSettlementView();
    } catch (err) {
      setError(err.message || 'নিষ্পত্তি সম্পন্ন করতে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkSubmit = async () => {
    // Collect rows that have a filled MR Number
    const payload = Object.entries(mrInputs)
      .filter(([_, mr]) => mr && mr.trim() !== '')
      .map(([colId, mr]) => ({ collectionId: colId, mrNumber: mr.trim() }));

    if (payload.length === 0) {
      alert('কমপক্ষে একটি ঘরে MR নম্বর পূরণ করুন।');
      return;
    }

    setSubmitting(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await settlementAPI.bulkSettle(payload);
      setSuccessMsg(res.message || 'বাল্ক নিষ্পত্তি সম্পন্ন হয়েছে।');
      fetchSettlementView();
    } catch (err) {
      setError(err.message || 'বাল্ক নিষ্পত্তি প্রক্রিয়ায় সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAiFileUpload = async (e) => {
    e.preventDefault();
    if (!aiFile) return;

    setAiExtracting(true);
    setError('');
    setAiResult(null);

    const formData = new FormData();
    formData.append('receipt', aiFile);

    try {
      const res = await aiAPI.extractReceipt(formData);
      setAiResult(res);

      // Apply matched MR numbers to inputs
      if (res.matched && res.matched.length > 0) {
        setMrInputs(prev => {
          const updated = { ...prev };
          res.matched.forEach(item => {
            if (item.collectionId && item.mrNumber) {
              updated[item.collectionId] = item.mrNumber;
            }
          });
          return updated;
        });
      }
    } catch (err) {
      setError(err.message || 'রিসিট স্ক্যান করতে সমস্যা হয়েছে।');
    } finally {
      setAiExtracting(false);
    }
  };

  const bnDate = (d) => d ? new Date(d).toLocaleDateString('bn-BD') : '';

  return (
    <div className="space-y-6 text-left max-w-6xl mx-auto pb-12">
      {/* Header */}
      <div className="bg-gradient-to-r from-clay-600 to-clay-700 text-white p-6 sm:p-8 rounded-3xl shadow-lg flex justify-between items-center flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <ShieldCheck className="w-7 h-7 text-emerald-300" /> ফাইনাল অ্যাডমিন নিষ্পত্তি (MR Entry)
          </h1>
          <p className="text-clay-100 text-sm mt-1">
            টিম লিডার কর্তৃক প্রস্তাবিত কালেকশন সমূহে মানি রিসিট (MR) নম্বর দিয়ে চূড়ান্ত নিষ্পত্তি সম্পন্ন করুন।
          </p>
        </div>
        <button
          onClick={fetchSettlementView}
          className="p-2.5 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
        >
          <RefreshCw className="w-4 h-4" /> রিফ্রেশ
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-4">
        <button
          onClick={() => setActiveTab('manual')}
          className={`pb-3 text-sm font-bold flex items-center gap-2 border-b-2 transition ${activeTab === 'manual' ? 'border-clay-500 text-clay-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
        >
          <FileText className="w-4 h-4" /> ম্যানুয়াল MR এন্ট্রি ({collections.length})
        </button>
        <button
          onClick={() => setActiveTab('ai')}
          className={`pb-3 text-sm font-bold flex items-center gap-2 border-b-2 transition ${activeTab === 'ai' ? 'border-clay-500 text-clay-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
        >
          <Sparkles className="w-4 h-4 text-amber-500" /> AI স্লিপ স্ক্যান ও অটো ম্যাকিং
        </button>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 text-rose-800 border border-rose-200 rounded-xl text-sm font-medium flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" /> {error}
        </div>
      )}

      {successMsg && (
        <div className="p-4 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-sm font-medium flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" /> {successMsg}
        </div>
      )}

      {/* MANUAL TAB */}
      {activeTab === 'manual' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              পেন্ডিং কালেকশন তালিকা (প্রতিটি সারিতে আলাদা MR নম্বর দিন)
            </span>
            {collections.length > 0 && (
              <button
                onClick={handleBulkSubmit}
                disabled={submitting}
                className="px-5 py-2.5 bg-clay-500 hover:bg-clay-600 text-white rounded-xl text-xs font-bold shadow transition disabled:opacity-50 flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" /> পূরণকৃত সবকটি একসাথে সেভ করুন
              </button>
            )}
          </div>

          {loading ? (
            <div className="py-12 text-center text-slate-400">লোড হচ্ছে...</div>
          ) : collections.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-200 rounded-2xl py-12 text-center text-slate-400 text-sm">
              বর্তমানে কোনো পেন্ডিং এডমিন নিষ্পত্তি নেই।
            </div>
          ) : (
            <div className="bg-white border border-slate-100 rounded-2xl shadow-sm overflow-hidden divide-y divide-slate-100">
              {collections.map(col => (
                <div key={col._id} className="p-4 sm:p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs bg-slate-100 font-bold px-2 py-0.5 rounded text-slate-700">
                        {col.bankCode || 'N/A'}
                      </span>
                      <span className="font-bold text-slate-800 text-base">
                        {col.bankId?.ownerName || 'Unknown Donor'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 flex flex-wrap gap-x-4 gap-y-1">
                      <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {col.bankId?.ownerPhone}</span>
                      <span className="flex items-center gap-1"><User className="w-3 h-3" /> টিএল: {col.tlReviewedBy?.name || 'N/A'}</span>
                      <span>হ্যান্ডওভার: {bnDate(col.handoverAcceptedAt || col.updatedAt)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 w-full md:w-auto justify-end">
                    <div className="text-right mr-2">
                      <span className="text-xs text-slate-400 font-semibold block">মোট টাকা</span>
                      <span className="text-lg font-extrabold text-clay-600">৳{col.grandTotal}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="MR নম্বর লিখুন"
                        value={mrInputs[col._id] || ''}
                        onChange={(e) => handleMrChange(col._id, e.target.value)}
                        className="px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-800 focus:ring-2 focus:ring-clay-500 w-36 sm:w-44"
                      />
                      <button
                        onClick={() => handleSingleSettle(col._id)}
                        disabled={submitting}
                        className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shrink-0"
                      >
                        সেভ
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* AI RECEIPT TAB */}
      {activeTab === 'ai' && (
        <div className="space-y-6">
          <div className="bg-amber-50/60 border border-amber-200 rounded-2xl p-5 text-xs text-amber-900 space-y-2">
            <h3 className="font-bold flex items-center gap-1.5 text-sm text-amber-950">
              <Sparkles className="w-4 h-4 text-amber-600" /> স্লিপ/রিসিট স্ক্যান করে অটো ম্যাচিং নির্দেশনা
            </h3>
            <p>
              ব্যাংকের জমার স্লিপ বা কাগজের রিসিটের ছবি/পিডিএফ আপলোড করুন। Gemini AI স্বয়ংক্রিয়ভাবে ফোন নম্বর ও ব্যাংক কোড মিলিয়ে পেন্ডিং কালেকশন চিহ্নিত করবে।
            </p>
          </div>

          <form onSubmit={handleAiFileUpload} className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => setAiFile(e.target.files[0])}
                className="block w-full text-xs text-slate-500 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-clay-50 file:text-clay-700 hover:file:bg-clay-100"
              />
              <button
                type="submit"
                disabled={!aiFile || aiExtracting}
                className="w-full sm:w-auto px-6 py-2.5 bg-clay-500 hover:bg-clay-600 text-white rounded-xl text-xs font-bold shadow transition disabled:opacity-50 shrink-0 flex items-center justify-center gap-2"
              >
                {aiExtracting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {aiExtracting ? 'স্ক্যান করা হচ্ছে...' : 'রিসিট স্ক্যান করুন'}
              </button>
            </div>
          </form>

          {/* AI Results View */}
          {aiResult && (
            <div className="space-y-6">
              {/* Matched */}
              <div className="space-y-3">
                <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" /> নিখুঁত মিলে যাওয়া রেকর্ড ({aiResult.totalMatched})
                </h3>
                {aiResult.matched.length === 0 ? (
                  <div className="text-xs text-slate-400 italic bg-white p-4 rounded-xl border border-slate-100">
                    কোনো রিকর্ড সরাসরি মেলেনি।
                  </div>
                ) : (
                  <div className="bg-white border border-slate-100 rounded-2xl overflow-hidden divide-y divide-slate-100">
                    {aiResult.matched.map((item, idx) => (
                      <div key={idx} className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-bold text-slate-800">{item.donorName} ({item.bankCode})</p>
                          <p className="text-slate-500">ফোন: {item.phone} | পরিমাণ: ৳{item.amount}</p>
                          <p className="text-[11px] text-amber-700 mt-0.5">রিসিট এ তথ্য: {item.extractedName} ({item.extractedPhone})</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={mrInputs[item.collectionId] || ''}
                            onChange={(e) => handleMrChange(item.collectionId, e.target.value)}
                            className="px-3 py-1.5 border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-800"
                            placeholder="MR No."
                          />
                          <button
                            onClick={() => handleSingleSettle(item.collectionId)}
                            className="px-3 py-1.5 bg-emerald-600 text-white font-bold rounded-xl text-xs"
                          >
                            সেভ
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Unmatched */}
              {aiResult.unmatched && aiResult.unmatched.length > 0 && (
                <div className="space-y-3">
                  <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-600" /> অমিল বা অস্পষ্ট রিকর্ড ({aiResult.totalUnmatched})
                  </h3>
                  <div className="bg-white border border-slate-100 rounded-2xl p-4 space-y-2 text-xs">
                    {aiResult.unmatched.map((u, i) => (
                      <div key={i} className="p-2.5 bg-slate-50 rounded-xl flex justify-between items-center text-slate-600">
                        <span>নাম: {u.extractedName || 'অজানা'} | ফোন: {u.extractedPhone || 'N/A'} | পরিমাণ: ৳{u.extractedAmount}</span>
                        <span className="text-[10px] text-rose-600 font-bold">ম্যাচ হয়নি</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
