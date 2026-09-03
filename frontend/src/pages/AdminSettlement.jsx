import React, { useState, useEffect } from 'react';
import { settlementAPI, aiAPI } from '../services/api.js';
import { useSocket } from '../context/SocketContext.jsx';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Upload, FileText, AlertCircle, RefreshCw, Sparkles, Building2, User, Phone, Check, ShieldCheck } from 'lucide-react';

export default function AdminSettlement() {
  const { socket } = useSocket();
  const { t, i18n } = useTranslation();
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
      setError(err.message || t('common.error'));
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

  const handleSingleSettle = async (colId) => {
    const mr = mrInputs[colId];
    if (!mr || !mr.trim()) {
      alert(i18n.language === 'bn' ? 'MR নম্বর প্রদান করুন।' : 'Please enter MR Number.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await settlementAPI.settleSingle(colId, mr);
      setSuccessMsg(res.message || t('common.success'));
      await fetchSettlementView();
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      setError(err.message || t('common.error'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkSettle = async () => {
    const payload = Object.entries(mrInputs)
      .filter(([_, mr]) => mr && mr.trim())
      .map(([collectionId, mrNumber]) => ({ collectionId, mrNumber: mrNumber.trim() }));

    if (payload.length === 0) {
      alert(i18n.language === 'bn' ? 'কমপক্ষে একটি ঘরের MR নম্বর পুরন করুন।' : 'Fill at least one MR Number.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await settlementAPI.bulkSettle(payload);
      setSuccessMsg(res.message || t('common.success'));
      await fetchSettlementView();
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      setError(err.message || t('common.error'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setAiFile(e.target.files[0]);
    }
  };

  const handleAiExtract = async () => {
    if (!aiFile) return;
    setAiExtracting(true);
    setError('');
    try {
      const data = await aiAPI.extractReceipt(aiFile);
      setAiResult(data);
    } catch (err) {
      setError(err.message || t('common.error'));
    } finally {
      setAiExtracting(false);
    }
  };

  const applyMatchedMRs = () => {
    if (!aiResult?.matchedCollections) return;
    const newInputs = { ...mrInputs };
    aiResult.matchedCollections.forEach(m => {
      if (m.collectionId && m.extractedMRNumber) {
        newInputs[m.collectionId] = m.extractedMRNumber;
      }
    });
    setMrInputs(newInputs);
    setActiveTab('manual');
    setSuccessMsg(i18n.language === 'bn' ? 'AI স্ক্যান করা MR নম্বরসমূহ ফর্ম-এ সফলভাবে প্রয়োগ করা হয়েছে।' : 'AI extracted MR numbers applied to form.');
    setTimeout(() => setSuccessMsg(''), 4000);
  };

  const formatNumber = (num) => {
    if (num === undefined || num === null) return '0';
    const locale = i18n.language === 'bn' ? 'bn-BD' : 'en-US';
    return num.toLocaleString(locale);
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    const locale = i18n.language === 'bn' ? 'bn-BD' : 'en-US';
    return new Date(dateStr).toLocaleDateString(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <div className="space-y-6 text-left max-w-6xl mx-auto pb-12">
      {/* Top Header */}
      <div className="bg-gradient-to-r from-clay-600 to-clay-700 dark:from-slate-900 dark:to-slate-950 p-6 sm:p-8 rounded-3xl text-white shadow-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 border border-clay-500/20 dark:border-slate-800">
        <div className="space-y-2 z-10">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-2">
            <ShieldCheck className="w-7 h-7 text-emerald-400" />
            {t('settlement.title')}
          </h1>
          <p className="text-clay-100 dark:text-slate-400 text-sm max-w-md">
            {t('settlement.subtitle')}
          </p>
        </div>

        {/* Tab Selection */}
        <div className="flex bg-clay-800/50 dark:bg-slate-800/80 p-1.5 rounded-2xl border border-clay-500/30 dark:border-slate-700 shrink-0">
          <button
            onClick={() => setActiveTab('manual')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
              activeTab === 'manual'
                ? 'bg-white text-clay-700 dark:bg-slate-900 dark:text-slate-100 shadow'
                : 'text-clay-100 hover:text-white dark:text-slate-400'
            }`}
          >
            <FileText className="w-4 h-4" />
            {t('settlement.manualTab')}
          </button>
          <button
            onClick={() => setActiveTab('ai')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
              activeTab === 'ai'
                ? 'bg-white text-clay-700 dark:bg-slate-900 dark:text-slate-100 shadow'
                : 'text-clay-100 hover:text-white dark:text-slate-400'
            }`}
          >
            <Sparkles className="w-4 h-4 text-amber-400 animate-pulse" />
            {t('settlement.aiTab')}
          </button>
        </div>
      </div>

      {/* Messages */}
      {error && (
        <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 rounded-2xl text-sm font-bold flex items-center gap-2">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 rounded-2xl text-sm font-bold flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* TAB 1: MANUAL ENTRY */}
      {activeTab === 'manual' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
            <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
              {i18n.language === 'bn' ? 'নিষ্পত্তির অপেক্ষায় থাকা অনুরোধ:' : 'Pending Handovers:'} <strong className="text-clay-600 dark:text-clay-400">{formatNumber(collections.length)}</strong> টি
            </span>

            <button
              disabled={submitting || collections.length === 0}
              onClick={handleBulkSettle}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow"
            >
              <Check className="w-4 h-4" />
              {t('settlement.bulkSettle')}
            </button>
          </div>

          {loading ? (
            <div className="flex justify-center items-center py-20">
              <div className="w-10 h-10 border-4 border-clay-500 border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : collections.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl py-16 text-center text-slate-400 dark:text-slate-500 text-sm">
              {t('common.noData')}
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-400 dark:text-slate-500 text-xs font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                    <th className="p-4">{i18n.language === 'bn' ? 'ব্যাংক তথ্য' : 'Bank Info'}</th>
                    <th className="p-4">{i18n.language === 'bn' ? 'দাতা' : 'Donor'}</th>
                    <th className="p-4 text-right">{i18n.language === 'bn' ? 'মোট টাকা' : 'Grand Total'}</th>
                    <th className="p-4">{t('donor.mrNumber')}</th>
                    <th className="p-4 text-center">{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {collections.map((col) => (
                    <tr key={col._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-clay-600 dark:text-clay-400 bg-clay-50 dark:bg-clay-950/50 px-2 py-0.5 rounded border border-clay-200 dark:border-clay-800 text-xs">
                            {col.bankId?.bankCode || 'Code N/A'}
                          </span>
                          <span className="font-bold text-slate-800 dark:text-slate-100">{col.bankId?.ownerName}</span>
                        </div>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 block mt-0.5">
                          Handover Accepted: {formatDate(col.handoverAcceptedAt || col.createdAt)}
                        </span>
                      </td>
                      <td className="p-4">
                        <span className="font-semibold text-slate-700 dark:text-slate-300 block">{col.submittedBy?.name || 'Donor'}</span>
                        <span className="text-xs text-slate-400 dark:text-slate-500">{col.submittedBy?.phone}</span>
                      </td>
                      <td className="p-4 text-right font-extrabold text-clay-600 dark:text-clay-400 text-base">
                        ৳{formatNumber(col.grandTotal)}
                      </td>
                      <td className="p-4">
                        <input
                          type="text"
                          value={mrInputs[col._id] || ''}
                          onChange={(e) => handleMrChange(col._id, e.target.value)}
                          placeholder={t('settlement.mrPlaceholder')}
                          className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-clay-500"
                        />
                      </td>
                      <td className="p-4 text-center">
                        <button
                          disabled={submitting}
                          onClick={() => handleSingleSettle(col._id)}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold rounded-xl text-xs transition shadow"
                        >
                          {t('settlement.settleSingle')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: AI SCANNER */}
      {activeTab === 'ai' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm text-center space-y-4">
            <div className="w-16 h-16 bg-clay-50 dark:bg-slate-800 text-clay-500 dark:text-clay-400 rounded-2xl flex items-center justify-center mx-auto shadow-inner">
              <Upload className="w-8 h-8" />
            </div>
            
            <div>
              <h3 className="font-bold text-slate-800 dark:text-slate-100 text-lg">{t('settlement.aiDropzone')}</h3>
              <p className="text-xs text-slate-400 dark:text-slate-500 max-w-sm mx-auto mt-1">
                {i18n.language === 'bn' ? 'Gemini AI ছবি থেকে নাম, ফোন, টাকা এবং MR নম্বর স্বয়ংক্রিয়ভাবে মেলাবে।' : 'Gemini AI matches names, phone numbers, amounts, and MR numbers from receipt images.'}
              </p>
            </div>

            <div className="max-w-xs mx-auto">
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={handleFileChange}
                className="w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-clay-50 dark:file:bg-slate-800 file:text-clay-600 dark:file:text-clay-400 hover:file:bg-clay-100 cursor-pointer"
              />
            </div>

            <button
              disabled={!aiFile || aiExtracting}
              onClick={handleAiExtract}
              className="px-6 py-3 bg-clay-500 hover:bg-clay-600 disabled:opacity-50 text-white font-bold rounded-2xl text-xs shadow-lg transition flex items-center justify-center gap-2 mx-auto"
            >
              {aiExtracting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  {t('settlement.extracting')}
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  {t('settlement.extractButton')}
                </>
              )}
            </button>
          </div>

          {/* AI Result View */}
          {aiResult && (
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base">
                      {i18n.language === 'bn' ? 'AI রসিদ বিশ্লেষণ ফলাফল:' : 'AI Receipt Scan Result:'}
                    </h3>
                    <p className="text-xs text-slate-400">
                      {i18n.language === 'bn' 
                        ? `মোট রসিদ এন্ট্রি পাওয়া গেছে: ${formatNumber(aiResult.totalExtracted || 0)} টি` 
                        : `Total extracted entries: ${formatNumber(aiResult.totalExtracted || 0)}`}
                    </p>
                  </div>
                </div>
                
                {aiResult.matchedCollections && aiResult.matchedCollections.length > 0 && (
                  <button
                    onClick={applyMatchedMRs}
                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-md transition flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    <span>{t('settlement.applyMatched')} ({formatNumber(aiResult.matchedCollections.length)})</span>
                  </button>
                )}
              </div>

              {/* Matched Table */}
              {aiResult.matchedCollections && aiResult.matchedCollections.length > 0 ? (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" />
                    <span>{i18n.language === 'bn' ? 'সফলভাবে মিলে যাওয়া রিকোয়েস্ট:' : 'Matched Collections:'} ({formatNumber(aiResult.matchedCollections.length)})</span>
                  </h4>
                  <div className="border border-emerald-100 dark:border-emerald-950 rounded-2xl overflow-hidden">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 font-bold border-b border-emerald-100 dark:border-emerald-900">
                          <th className="p-3">Matched Donor / Bank</th>
                          <th className="p-3">Amount</th>
                          <th className="p-3">Extracted MR</th>
                          <th className="p-3">Confidence</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-50 dark:divide-emerald-950/50">
                        {aiResult.matchedCollections.map((item, idx) => (
                          <tr key={idx} className="hover:bg-emerald-50/20 dark:hover:bg-emerald-950/20">
                            <td className="p-3 font-semibold text-slate-800 dark:text-slate-100">
                              {item.name || item.donorName} ({item.phone || item.bankCode || 'N/A'})
                            </td>
                            <td className="p-3 font-bold text-clay-600 dark:text-clay-400">৳{formatNumber(item.amount)}</td>
                            <td className="p-3 font-mono font-bold text-emerald-700 dark:text-emerald-400">
                              {item.extractedMRNumber || item.mrNumber || '-'}
                            </td>
                            <td className="p-3">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                                {item.matchConfidence || 'high'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 text-xs text-slate-500 text-center">
                  {i18n.language === 'bn' 
                    ? 'ডাটাবেসে কোনো পেন্ডিং রিকোয়েস্টের সাথে স্বয়ংক্রিয় ম্যাচিং পাওয়া যায়নি।' 
                    : 'No direct matches found with current pending settlement records.'}
                </div>
              )}

              {/* Unmatched Entries if any */}
              {aiResult.unmatched && aiResult.unmatched.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                    {i18n.language === 'bn' ? 'অন্যান্য রসিদ এন্ট্রি (ম্যাচ করেনি):' : 'Unmatched Receipt Entries:'} ({formatNumber(aiResult.unmatched.length)})
                  </h4>
                  <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-bold border-b border-slate-200 dark:border-slate-700">
                          <th className="p-2.5">Name</th>
                          <th className="p-2.5">Phone / Code</th>
                          <th className="p-2.5">Amount</th>
                          <th className="p-2.5">MR Number</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {aiResult.unmatched.map((item, idx) => (
                          <tr key={idx}>
                            <td className="p-2.5 text-slate-700 dark:text-slate-300">{item.name || item.extractedName || '-'}</td>
                            <td className="p-2.5 text-slate-500">{item.extractedPhone || item.extractedBankCode || '-'}</td>
                            <td className="p-2.5 font-semibold text-slate-700 dark:text-slate-300">৳{formatNumber(item.extractedAmount || item.amount || 0)}</td>
                            <td className="p-2.5 font-mono text-slate-600 dark:text-slate-400">{item.extractedMRNumber || item.mrNumber || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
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
