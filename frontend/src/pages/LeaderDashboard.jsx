import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { dashboardAPI, collectionAPI, handoverAPI } from '../services/api.js';
import { useSocket } from '../context/SocketContext.jsx';
import { PiggyBank, Search, ShieldAlert, Phone, CheckCircle, ArrowRight, UserPlus, Filter, AlertCircle, Clock, Check, X, Send, Inbox, Landmark, CheckSquare, Square } from 'lucide-react';

export default function LeaderDashboard() {
  const { socket } = useSocket();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('requests'); // 'requests' | 'custody' | 'banks'
  
  // Bank search/filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Rejection modal state
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);

  // Handover multi-select state
  const [selectedHandoverIds, setSelectedHandoverIds] = useState([]);
  const [handoverSuccessMsg, setHandoverSuccessMsg] = useState('');

  const fetchLeaderData = async () => {
    try {
      const result = await dashboardAPI.getTeamLeader();
      setData(result);
    } catch (err) {
      setError('টিম লিডার তথ্য লোড করা সম্ভব হয়নি।');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaderData();
  }, []);

  const handleApprove = async (collectionId) => {
    setSubmittingAction(true);
    try {
      await collectionAPI.approve(collectionId);
      await fetchLeaderData();
    } catch (err) {
      alert(err.message || 'অনুমোদন করতে সমস্যা হয়েছে।');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    if (!rejectionReason.trim()) return;
    setSubmittingAction(true);
    try {
      await collectionAPI.reject(rejectingId, rejectionReason);
      setRejectingId(null);
      setRejectionReason('');
      await fetchLeaderData();
    } catch (err) {
      alert(err.message || 'প্রত্যাখ্যান করতে সমস্যা হয়েছে।');
    } finally {
      setSubmittingAction(false);
    }
  };

  const toggleSelectHandover = (id) => {
    if (selectedHandoverIds.includes(id)) {
      setSelectedHandoverIds(selectedHandoverIds.filter(item => item !== id));
    } else {
      setSelectedHandoverIds([...selectedHandoverIds, id]);
    }
  };

  const selectAllHandover = () => {
    if (!data?.custodyCollections) return;
    if (selectedHandoverIds.length === data.custodyCollections.length) {
      setSelectedHandoverIds([]);
    } else {
      setSelectedHandoverIds(data.custodyCollections.map(c => c._id));
    }
  };

  const handleHandoverSubmit = async () => {
    if (selectedHandoverIds.length === 0) return;
    setSubmittingAction(true);
    try {
      const res = await handoverAPI.submitHandover(selectedHandoverIds);
      setHandoverSuccessMsg(res.message || 'হস্তান্তর সফল হয়েছে।');
      setSelectedHandoverIds([]);
      await fetchLeaderData();
      setTimeout(() => setHandoverSuccessMsg(''), 4000);
    } catch (err) {
      alert(err.message || 'হস্তান্তর করতে সমস্যা হয়েছে।');
    } finally {
      setSubmittingAction(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-20">
        <div className="w-10 h-10 border-4 border-clay-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-rose-50 text-rose-800 p-4 rounded-xl text-center font-medium max-w-lg mx-auto mt-10">
        {error}
      </div>
    );
  }

  const { managedBanks, pendingRequests = [], custodyCollections = [], totalInCustody = 0, stats } = data;

  // Filter banks
  const filteredBanks = managedBanks.filter((bank) => {
    const matchesSearch =
      bank.ownerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      bank.ownerPhone.includes(searchTerm) ||
      bank.ownerEmail.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (bank.bankCode && bank.bankCode.toLowerCase().includes(searchTerm.toLowerCase()));

    if (statusFilter === 'all') return matchesSearch;
    if (statusFilter === 'overdue') return matchesSearch && bank.isOverdue;
    if (statusFilter === 'active') return matchesSearch && bank.status === 'active';
    if (statusFilter === 'collected') return matchesSearch && bank.status === 'collected';
    return matchesSearch;
  });

  const bnDate = (dateStr) => {
    if (!dateStr) return 'কখনো নয়';
    return new Date(dateStr).toLocaleDateString('bn-BD', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  return (
    <div className="space-y-8 text-left">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-800 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 relative overflow-hidden">
        <div className="space-y-2 text-left z-10">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">টিম লিডার ড্যাশবোর্ড</h1>
          <p className="text-slate-300 text-sm max-w-md">আপনার টিমের আন্ডারে থাকা ব্যাংক, জমা অনুরোধ এবং শারীরিক কাস্টডি লেজার ব্যবস্থাপনা করুন।</p>
        </div>

        <div className="flex gap-3 z-10">
          <Link
            to="/banks/new"
            className="px-5 py-3 bg-clay-500 hover:bg-clay-600 active:bg-clay-700 text-white font-bold rounded-2xl text-sm shadow-md hover:shadow-lg transition-all duration-150 flex items-center gap-1.5 shrink-0"
          >
            <UserPlus className="w-4.5 h-4.5" />
            নতুন ব্যাংক ইস্যু করুন
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">পেন্ডিং অনুরোধ</span>
          <span className="text-2xl sm:text-3xl font-extrabold text-amber-600 mt-2">{pendingRequests.length} টি</span>
          <span className="text-[10px] text-slate-400 mt-1">আপনার অনুমোদনের অপেক্ষায়</span>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">কাস্টডিতে আছে</span>
          <span className="text-2xl sm:text-3xl font-extrabold text-clay-500 mt-2">৳{totalInCustody.toLocaleString('bn-BD')}</span>
          <span className="text-[10px] text-slate-400 mt-1">{custodyCollections.length}টি ব্যাংকের টাকা আপনার কাছে</span>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">ব্যবস্থাপনাধীন ব্যাংক</span>
          <span className="text-2xl sm:text-3xl font-extrabold text-slate-800 mt-2">{stats.totalManaged} টি</span>
          <span className="text-[10px] text-slate-400 mt-1">আপনার পরিচালিত মোট ব্যাংক</span>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">তাগিদ প্রয়োজন (Overdue)</span>
          <span className="text-2xl sm:text-3xl font-extrabold text-rose-500 mt-2">{stats.overdueBanks} টি</span>
          <span className="text-[10px] text-slate-400 mt-1">৪ মাস অতিবাহিত হয়েছে</span>
        </div>
      </div>

      {/* Main Tab Navigation */}
      <div className="flex border-b border-slate-200 gap-2">
        <button
          onClick={() => setActiveTab('requests')}
          className={`pb-3 px-4 font-bold text-sm flex items-center gap-2 border-b-2 transition ${
            activeTab === 'requests'
              ? 'border-clay-500 text-clay-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Inbox className="w-4 h-4" />
          আসন্ন অনুরোধ সমূহ ({pendingRequests.length})
        </button>

        <button
          onClick={() => setActiveTab('custody')}
          className={`pb-3 px-4 font-bold text-sm flex items-center gap-2 border-b-2 transition ${
            activeTab === 'custody'
              ? 'border-clay-500 text-clay-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Landmark className="w-4 h-4" />
          কাস্টডি লেজার (৳{totalInCustody})
        </button>

        <button
          onClick={() => setActiveTab('banks')}
          className={`pb-3 px-4 font-bold text-sm flex items-center gap-2 border-b-2 transition ${
            activeTab === 'banks'
              ? 'border-clay-500 text-clay-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <PiggyBank className="w-4 h-4" />
          ব্যবস্থাপনাধীন ব্যাংকসমূহ ({managedBanks.length})
        </button>
      </div>

      {/* TAB 1: INCOMING REQUESTS */}
      {activeTab === 'requests' && (
        <div className="space-y-4">
          <p className="text-xs text-slate-500">দাতাদের পাঠানো নতুন ব্যাংক সংগ্রহের হিসাব মিলিয়ে অনুমোদন বা প্রত্যাখ্যান করুন।</p>

          {pendingRequests.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-200 rounded-2xl py-16 text-center text-slate-400 text-sm">
              বর্তমানে কোনো নতুন সংগ্রহ অনুরোধ নেই।
            </div>
          ) : (
            <div className="space-y-4">
              {pendingRequests.map((col) => (
                <div key={col._id} className={`bg-white rounded-2xl p-6 border shadow-sm space-y-4 ${col.isBeingEdited ? 'border-amber-300 ring-1 ring-amber-200' : 'border-slate-100'}`}>
                  <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 pb-3 border-b border-slate-50">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-mono font-bold text-clay-600 bg-clay-50 px-2 py-0.5 rounded border border-clay-200">
                          {col.bankCode || col.bankId?.bankCode}
                        </span>
                        <h3 className="font-bold text-slate-800 text-base">{col.bankId?.ownerName}</h3>
                        {col.isBeingEdited && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full animate-pulse">
                            ✏️ দাতা সম্পাদনা করছেন
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        জমা দিয়েছেন: <span className="font-semibold text-slate-600">{col.submittedBy?.name}</span> ({col.submittedBy?.phone})
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="text-xs text-slate-400 uppercase block font-semibold">দাবি করা মোট টাকা</span>
                      <span className={`text-2xl font-extrabold ${col.isBeingEdited ? 'text-amber-500' : 'text-clay-500'}`}>৳{col.grandTotal}</span>
                      {col.isBeingEdited && (
                        <span className="text-[10px] text-amber-500 block">পরিমাণ পরিবর্তন হতে পারে</span>
                      )}
                    </div>
                  </div>

                  {/* Denomination Breakdown */}
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-2">
                    <span className="text-xs font-bold text-slate-600 uppercase tracking-wider block">জমা দেওয়া নোটে বিবরণ:</span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      {Object.entries(col.denominations).map(([key, val]) => {
                        if (!val || val.count === 0) return null;
                        return (
                          <div key={key} className="bg-white p-2 rounded-lg border text-slate-700">
                            <span className="font-bold">{key.toUpperCase()}:</span> {val.count}টি (৳{val.total})
                          </div>
                        );
                      })}
                      {col.tornNoteAmount > 0 && (
                        <div className="bg-amber-50 p-2 rounded-lg border border-amber-200 text-amber-800 col-span-2">
                          <span className="font-bold">ছেঁড়া:</span> ৳{col.tornNoteAmount}
                        </div>
                      )}
                      {col.invalidNoteAmount > 0 && (
                        <div className="bg-rose-50 p-2 rounded-lg border border-rose-200 text-rose-800 col-span-2">
                          <span className="font-bold">বাতিল:</span> ৳{col.invalidNoteAmount}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons — disabled when donor is editing */}
                  {col.isBeingEdited ? (
                    <div className="flex items-center gap-2 pt-2 p-3 bg-amber-50 border border-amber-200 rounded-xl">
                      <span className="text-xs text-amber-700 font-semibold">⏳ দাতা সম্পাদনা করছেন — সম্পাদনা শেষ হলে অনুমোদন/প্রত্যাখ্যান করতে পারবেন।</span>
                    </div>
                  ) : (
                    <div className="flex gap-3 pt-2">
                      <button
                        onClick={() => handleApprove(col._id)}
                        disabled={submittingAction}
                        className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition shadow disabled:opacity-50"
                      >
                        <Check className="w-4 h-4" /> টাকা শারীরিক গ্রহণ ও অনুমোদন করুন
                      </button>

                      <button
                        onClick={() => setRejectingId(col._id)}
                        disabled={submittingAction}
                        className="py-2.5 px-4 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition disabled:opacity-50"
                      >
                        <X className="w-4 h-4" /> প্রত্যাখ্যান
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Rejection Modal */}
          {rejectingId && (
            <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <form onSubmit={handleRejectSubmit} className="bg-white p-6 rounded-3xl max-w-md w-full space-y-4 shadow-2xl text-left">
                <h3 className="text-lg font-bold text-slate-800">প্রত্যাখ্যানের কারণ লিখুন</h3>
                <p className="text-xs text-slate-500">দাতার কছে এই কারণটি পাঠানো হবে যেন তিনি ভুল সংশোধন করে পুনরায় জমা দিতে পারেন।</p>

                <textarea
                  required
                  rows="3"
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="যেমন: টাকার নোট সংখ্যার সাথে মিলিয়ে পাওয়া যায়নি, ৳২০০ কম আছে।"
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                ></textarea>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => { setRejectingId(null); setRejectionReason(''); }}
                    className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs"
                  >
                    বাতিল
                  </button>
                  <button
                    type="submit"
                    disabled={submittingAction || !rejectionReason.trim()}
                    className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs shadow disabled:opacity-50"
                  >
                    প্রত্যাখ্যান নিশ্চিত করুন
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CUSTODY LEDGER */}
      {activeTab === 'custody' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-clay-50 p-4 rounded-2xl border border-clay-200">
            <div>
              <h3 className="font-bold text-clay-800 text-base">টিম লিডার কাস্টডি লেজার</h3>
              <p className="text-xs text-clay-700">অনুমোদিত মোট ৳{totalInCustody} টাকা বর্তমানে আপনার শারীরিক কাস্টডিতে আছে।</p>
            </div>

            {selectedHandoverIds.length > 0 && (
              <button
                onClick={handleHandoverSubmit}
                disabled={submittingAction}
                className="py-2.5 px-5 bg-clay-600 hover:bg-clay-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-md transition disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                নির্বাচিত {selectedHandoverIds.length}টি ব্যাচ অ্যাডমিনকে হস্তান্তর করুন
              </button>
            )}
          </div>

          {handoverSuccessMsg && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-sm font-bold flex items-center gap-2">
              <Check className="w-5 h-5 text-emerald-600" /> {handoverSuccessMsg}
            </div>
          )}

          {custodyCollections.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-200 rounded-2xl py-16 text-center text-slate-400 text-sm">
              কাস্টডিতে কোনো টাকা জমাকৃত নেই।
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="p-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                <button
                  onClick={selectAllHandover}
                  className="flex items-center gap-2 text-xs font-bold text-slate-700 hover:text-clay-600"
                >
                  {selectedHandoverIds.length === custodyCollections.length ? (
                    <CheckSquare className="w-4 h-4 text-clay-500" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-400" />
                  )}
                  সবগুলো সিলেক্ট করুন
                </button>
                <span className="text-xs text-slate-400 font-medium">
                  {selectedHandoverIds.length}টি নির্বাচিত
                </span>
              </div>

              <div className="divide-y divide-slate-50">
                {custodyCollections.map((col) => {
                  const isSelected = selectedHandoverIds.includes(col._id);
                  return (
                    <div
                      key={col._id}
                      onClick={() => toggleSelectHandover(col._id)}
                      className={`p-4 flex items-center justify-between cursor-pointer transition ${
                        isSelected ? 'bg-clay-50/40' : 'hover:bg-slate-50/50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="text-slate-400">
                          {isSelected ? (
                            <CheckSquare className="w-5 h-5 text-clay-500" />
                          ) : (
                            <Square className="w-5 h-5" />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono font-bold text-clay-600 bg-clay-50 px-1.5 py-0.5 rounded border border-clay-200">
                              {col.bankCode || col.bankId?.bankCode}
                            </span>
                            <span className="font-bold text-slate-800 text-sm">{col.bankId?.ownerName}</span>
                          </div>
                          <span className="text-[11px] text-slate-400 block mt-0.5">
                            অনুমোদনের তারিখ: {bnDate(col.tlReviewedAt)}
                          </span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="font-extrabold text-clay-600 text-base">৳{col.grandTotal}</span>
                        <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100 font-bold block mt-0.5">
                          কাস্টডিতে সংরক্ষিত
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MANAGED BANKS */}
      {activeTab === 'banks' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="relative w-full md:max-w-md">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                <Search className="w-4.5 h-4.5" />
              </span>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="দাতার নাম, কোড, ফোন বা ইমেইল দিয়ে খুঁজুন..."
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-clay-500"
              />
            </div>

            <div className="flex gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold border transition shrink-0 ${statusFilter === 'all' ? 'bg-clay-500 text-white border-transparent' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'}`}
              >
                সব ব্যাংক ({managedBanks.length})
              </button>
              <button
                onClick={() => setStatusFilter('overdue')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold border transition shrink-0 flex items-center gap-1 ${statusFilter === 'overdue' ? 'bg-rose-500 text-white border-transparent' : 'bg-rose-50 text-rose-700 border-rose-100 hover:bg-rose-100'}`}
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                সময় পার হয়েছে ({stats.overdueBanks})
              </button>
              <button
                onClick={() => setStatusFilter('active')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold border transition shrink-0 ${statusFilter === 'active' ? 'bg-emerald-500 text-white border-transparent' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'}`}
              >
                সক্রিয় ({stats.activeBanks})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredBanks.map((bank) => (
              <div
                key={bank._id}
                className={`bg-white rounded-2xl p-6 shadow-sm border border-slate-100 transition flex flex-col justify-between relative overflow-hidden ${bank.isOverdue ? 'ring-2 ring-rose-500/20 border-rose-200' : ''}`}
              >
                {bank.isOverdue && (
                  <div className="absolute top-0 right-0 bg-rose-500 text-white text-[10px] px-2.5 py-1 rounded-bl-xl font-bold flex items-center gap-1">
                    <ShieldAlert className="w-3 h-3" /> ৪+ মাস পার
                  </div>
                )}

                <div className="space-y-3">
                  <div>
                    <span className="text-xs font-mono font-bold text-clay-600 bg-clay-50 px-2 py-0.5 rounded border border-clay-200">
                      {bank.bankCode || 'কোড নেই'}
                    </span>
                    <h3 className="font-extrabold text-slate-800 text-lg leading-tight mt-1">{bank.ownerName}</h3>
                    <p className="text-xs text-slate-400 font-medium mt-1">ফোন: {bank.ownerPhone}</p>
                  </div>

                  <div className="text-xs text-slate-500 space-y-1.5 pt-2 border-t border-slate-50">
                    <p>বিতরণের তারিখ: <span className="font-semibold text-slate-700">{bnDate(bank.assignedDate)}</span></p>
                    <p>সর্বশেষ সংগ্রহ: <span className="font-semibold text-slate-700">{bnDate(bank.lastCollectionDate)}</span></p>
                  </div>
                </div>

                <div className="pt-5 mt-4 border-t border-slate-50 flex gap-2">
                  <a
                    href={`tel:${bank.ownerPhone}`}
                    className="p-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-slate-600 transition flex items-center justify-center shrink-0"
                  >
                    <Phone className="w-4 h-4 text-clay-500" />
                  </a>

                  <Link
                    to={`/banks/${bank._id}/collect`}
                    className="flex-1 py-2.5 px-4 bg-clay-500 hover:bg-clay-600 text-white font-bold rounded-xl text-xs transition flex items-center justify-center gap-1 shadow-sm"
                  >
                    টাকা সংগ্রহ অনুরোধ
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
