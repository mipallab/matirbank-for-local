import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { dashboardAPI, collectionAPI, handoverAPI } from '../services/api.js';
import { useSocket } from '../context/SocketContext.jsx';
import { useTranslation } from 'react-i18next';
import { PiggyBank, Search, ShieldAlert, Phone, CheckCircle, ArrowRight, UserPlus, Filter, AlertCircle, Clock, Check, X, Send, Inbox, Landmark, CheckSquare, Square } from 'lucide-react';

export default function LeaderDashboard() {
  const { socket } = useSocket();
  const { t, i18n } = useTranslation();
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
      setError(t('common.error'));
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaderData();

    // 60s periodic fallback
    const interval = setInterval(fetchLeaderData, 60000);
    return () => clearInterval(interval);
  }, []);

  // Real-time socket event listeners
  useEffect(() => {
    if (!socket) return;

    const events = [
      'collection:request_created',
      'collection:editing_started',
      'collection:editing_stopped',
      'collection:request_updated',
      'collection:handover_accepted',
      'collection:settled',
    ];

    events.forEach(evt => {
      socket.on(evt, fetchLeaderData);
    });

    return () => {
      events.forEach(evt => {
        socket.off(evt, fetchLeaderData);
      });
    };
  }, [socket]);

  const handleApprove = async (collectionId) => {
    setSubmittingAction(true);
    try {
      await collectionAPI.approve(collectionId);
      await fetchLeaderData();
    } catch (err) {
      alert(err.message || t('common.error'));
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
      alert(err.message || t('common.error'));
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
      setHandoverSuccessMsg(res.message || t('common.success'));
      setSelectedHandoverIds([]);
      await fetchLeaderData();
      setTimeout(() => setHandoverSuccessMsg(''), 4000);
    } catch (err) {
      alert(err.message || t('common.error'));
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
      <div className="bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 p-4 rounded-xl text-center font-medium max-w-lg mx-auto mt-10 border border-rose-200 dark:border-rose-800">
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

  const formatDate = (dateStr) => {
    if (!dateStr) return i18n.language === 'bn' ? 'কখনো নয়' : 'Never';
    const locale = i18n.language === 'bn' ? 'bn-BD' : 'en-US';
    return new Date(dateStr).toLocaleDateString(locale, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const formatNumber = (num) => {
    if (num === undefined || num === null) return '0';
    const locale = i18n.language === 'bn' ? 'bn-BD' : 'en-US';
    return num.toLocaleString(locale);
  };

  return (
    <div className="space-y-8 text-left">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-800 to-slate-900 dark:from-slate-900 dark:to-slate-950 rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 relative overflow-hidden border border-slate-700/50">
        <div className="space-y-2 text-left z-10">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{t('leader.title')}</h1>
          <p className="text-slate-300 dark:text-slate-400 text-sm max-w-md">
            {i18n.language === 'bn' 
              ? 'আপনার টিমের আন্ডারে থাকা ব্যাংক, জমা অনুরোধ এবং শারীরিক কাস্টডি লেজার ব্যবস্থাপনা করুন।' 
              : 'Manage team banks, collection requests, and physical custody ledgers.'}
          </p>
        </div>

        <div className="flex gap-3 z-10">
          <Link
            to="/banks/new"
            className="px-5 py-3 bg-clay-500 hover:bg-clay-600 active:bg-clay-700 text-white font-bold rounded-2xl text-sm shadow-md hover:shadow-lg transition-all duration-150 flex items-center gap-1.5 shrink-0"
          >
            <UserPlus className="w-4.5 h-4.5" />
            {t('newBank.title')}
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">{t('donor.pendingRequests')}</span>
          <span className="text-2xl sm:text-3xl font-extrabold text-amber-600 dark:text-amber-400 mt-2">{formatNumber(pendingRequests.length)}</span>
          <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">{t('status.pending_tl_approval')}</span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">{t('leader.totalCustody')}</span>
          <span className="text-2xl sm:text-3xl font-extrabold text-clay-500 dark:text-clay-400 mt-2">৳{formatNumber(totalInCustody)}</span>
          <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">{formatNumber(custodyCollections.length)} {i18n.language === 'bn' ? 'টি ব্যাংক কাস্টডিতে' : 'banks in custody'}</span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">{i18n.language === 'bn' ? 'ব্যবস্থাপনাধীন ব্যাংক' : 'Managed Banks'}</span>
          <span className="text-2xl sm:text-3xl font-extrabold text-slate-800 dark:text-slate-100 mt-2">{formatNumber(stats.totalManaged)}</span>
          <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">{i18n.language === 'bn' ? 'মোট পরিচালিত ব্যাংক' : 'Total managed banks'}</span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">{t('head.overdueBanks')}</span>
          <span className="text-2xl sm:text-3xl font-extrabold text-rose-500 dark:text-rose-400 mt-2">{formatNumber(stats.overdueBanks)}</span>
          <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">4+ Months</span>
        </div>
      </div>

      {/* Main Tab Navigation */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-2">
        <button
          onClick={() => setActiveTab('requests')}
          className={`pb-3 px-4 font-bold text-sm flex items-center gap-2 border-b-2 transition ${
            activeTab === 'requests'
              ? 'border-clay-500 text-clay-600 dark:text-clay-400'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
          }`}
        >
          <Inbox className="w-4 h-4" />
          {t('leader.requestsTab')} ({formatNumber(pendingRequests.length)})
        </button>

        <button
          onClick={() => setActiveTab('custody')}
          className={`pb-3 px-4 font-bold text-sm flex items-center gap-2 border-b-2 transition ${
            activeTab === 'custody'
              ? 'border-clay-500 text-clay-600 dark:text-clay-400'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
          }`}
        >
          <Landmark className="w-4 h-4" />
          {t('leader.custodyTab')} (৳{formatNumber(totalInCustody)})
        </button>

        <button
          onClick={() => setActiveTab('banks')}
          className={`pb-3 px-4 font-bold text-sm flex items-center gap-2 border-b-2 transition ${
            activeTab === 'banks'
              ? 'border-clay-500 text-clay-600 dark:text-clay-400'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
          }`}
        >
          <PiggyBank className="w-4 h-4" />
          {t('leader.banksTab')} ({formatNumber(managedBanks.length)})
        </button>
      </div>

      {/* TAB 1: INCOMING REQUESTS */}
      {activeTab === 'requests' && (
        <div className="space-y-4">
          {pendingRequests.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl py-12 text-center text-slate-400 dark:text-slate-500 text-sm">
              {t('common.noData')}
            </div>
          ) : (
            <div className="space-y-4">
              {pendingRequests.map((col) => (
                <div
                  key={col._id}
                  className={`bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 transition ${
                    col.isBeingEdited ? 'ring-2 ring-amber-500/40 bg-amber-50/20 dark:bg-amber-950/20' : ''
                  }`}
                >
                  {col.isBeingEdited && (
                    <div className="mb-4 p-3 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2 font-bold animate-pulse">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{t('leader.editingLockWarning')}</span>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-clay-600 dark:text-clay-400 bg-clay-50 dark:bg-clay-950/50 px-2 py-0.5 rounded border border-clay-200 dark:border-clay-800">
                          {col.bankCode || col.bankId?.bankCode}
                        </span>
                        <h3 className="font-bold text-slate-800 dark:text-slate-100 text-lg">{col.bankId?.ownerName}</h3>
                      </div>
                      <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                        {i18n.language === 'bn' ? 'জমা দিয়েছেন: ' : 'Submitted by: '}{col.submittedBy?.name || 'Donor'} ({formatDate(col.createdAt)})
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <span className="text-2xl font-extrabold text-clay-500 dark:text-clay-400">৳{formatNumber(col.grandTotal)}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          disabled={col.isBeingEdited || submittingAction}
                          onClick={() => handleApprove(col._id)}
                          className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white font-bold rounded-xl text-xs flex items-center gap-1 transition shadow-sm"
                        >
                          <Check className="w-4 h-4" /> {t('leader.approve')}
                        </button>
                        <button
                          disabled={col.isBeingEdited || submittingAction}
                          onClick={() => setRejectingId(col._id)}
                          className="px-4 py-2 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-700 dark:text-rose-300 disabled:opacity-50 font-bold rounded-xl text-xs flex items-center gap-1 border border-rose-200 dark:border-rose-800 transition"
                        >
                          <X className="w-4 h-4" /> {t('leader.reject')}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Rejection Modal */}
      {rejectingId && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-100 dark:border-slate-800 space-y-4 text-left">
            <h3 className="font-bold text-slate-800 dark:text-slate-100 text-lg flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-rose-500" />
              {t('leader.rejectionReasonTitle')}
            </h3>

            <form onSubmit={handleRejectSubmit} className="space-y-4">
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder={t('leader.rejectionReasonPlaceholder')}
                className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500 min-h-[100px]"
                required
              />

              <div className="flex gap-3 justify-end">
                <button
                  type="button"
                  onClick={() => setRejectingId(null)}
                  className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-xs rounded-xl"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submittingAction}
                  className="px-4 py-2 bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs rounded-xl shadow"
                >
                  {t('leader.reject')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 2: CUSTODY LEDGER */}
      {activeTab === 'custody' && (
        <div className="space-y-4">
          {handoverSuccessMsg && (
            <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 rounded-xl text-sm font-bold flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-emerald-600" />
              <span>{handoverSuccessMsg}</span>
            </div>
          )}

          {custodyCollections.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl py-12 text-center text-slate-400 dark:text-slate-500 text-sm">
              {t('common.noData')}
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 overflow-hidden">
              <div className="p-4 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
                <button
                  onClick={selectAllHandover}
                  className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-clay-600"
                >
                  {selectedHandoverIds.length === custodyCollections.length ? (
                    <CheckSquare className="w-4 h-4 text-clay-500" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-400" />
                  )}
                  {t('leader.selectAll')}
                </button>
                
                <button
                  disabled={selectedHandoverIds.length === 0 || submittingAction}
                  onClick={handleHandoverSubmit}
                  className="px-4 py-2 bg-clay-500 hover:bg-clay-600 disabled:opacity-50 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow"
                >
                  <Send className="w-3.5 h-3.5" />
                  {t('leader.handoverSelected')} ({formatNumber(selectedHandoverIds.length)})
                </button>
              </div>

              <div className="divide-y divide-slate-50 dark:divide-slate-800">
                {custodyCollections.map((col) => {
                  const isSelected = selectedHandoverIds.includes(col._id);
                  return (
                    <div
                      key={col._id}
                      onClick={() => toggleSelectHandover(col._id)}
                      className={`p-4 flex items-center justify-between cursor-pointer transition ${
                        isSelected ? 'bg-clay-50/40 dark:bg-clay-950/30' : 'hover:bg-slate-50/50 dark:hover:bg-slate-800/30'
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
                            <span className="text-xs font-mono font-bold text-clay-600 dark:text-clay-400 bg-clay-50 dark:bg-clay-950/50 px-1.5 py-0.5 rounded border border-clay-200 dark:border-clay-800">
                              {col.bankCode || col.bankId?.bankCode}
                            </span>
                            <span className="font-bold text-slate-800 dark:text-slate-100 text-sm">{col.bankId?.ownerName}</span>
                          </div>
                          <span className="text-[11px] text-slate-400 dark:text-slate-500 block mt-0.5">
                            Approved: {formatDate(col.tlReviewedAt)}
                          </span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="font-extrabold text-clay-600 dark:text-clay-400 text-base">৳{formatNumber(col.grandTotal)}</span>
                        <span className="text-[10px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-full border border-emerald-100 dark:border-emerald-800 font-bold block mt-0.5">
                          {t('status.approved_by_tl')}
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
          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="relative w-full md:max-w-md">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                <Search className="w-4.5 h-4.5" />
              </span>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={t('common.search')}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-clay-500"
              />
            </div>

            <div className="flex gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold border transition shrink-0 ${statusFilter === 'all' ? 'bg-clay-500 text-white border-transparent' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'}`}
              >
                All ({formatNumber(managedBanks.length)})
              </button>
              <button
                onClick={() => setStatusFilter('overdue')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold border transition shrink-0 flex items-center gap-1 ${statusFilter === 'overdue' ? 'bg-rose-500 text-white border-transparent' : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-100 dark:border-rose-800'}`}
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                Overdue ({formatNumber(stats.overdueBanks)})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredBanks.map((bank) => (
              <div
                key={bank._id}
                className={`bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-sm border border-slate-100 dark:border-slate-800 transition flex flex-col justify-between relative overflow-hidden ${bank.isOverdue ? 'ring-2 ring-rose-500/20 border-rose-200' : ''}`}
              >
                {bank.isOverdue && (
                  <div className="absolute top-0 right-0 bg-rose-500 text-white text-[10px] px-2.5 py-1 rounded-bl-xl font-bold flex items-center gap-1">
                    <ShieldAlert className="w-3 h-3" /> 4+ Months Overdue
                  </div>
                )}

                <div className="space-y-3">
                  <div>
                    <span className="text-xs font-mono font-bold text-clay-600 dark:text-clay-400 bg-clay-50 dark:bg-clay-950/50 px-2 py-0.5 rounded border border-clay-200 dark:border-clay-800">
                      {bank.bankCode || 'N/A'}
                    </span>
                    <h3 className="font-extrabold text-slate-800 dark:text-slate-100 text-lg leading-tight mt-1">{bank.ownerName}</h3>
                    <p className="text-xs text-slate-400 dark:text-slate-500 font-medium mt-1">Phone: {bank.ownerPhone}</p>
                  </div>

                  <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1.5 pt-2 border-t border-slate-50 dark:border-slate-800">
                    <p>Assigned: <span className="font-semibold text-slate-700 dark:text-slate-200">{formatDate(bank.assignedDate)}</span></p>
                    <p>Last Collection: <span className="font-semibold text-slate-700 dark:text-slate-200">{formatDate(bank.lastCollectionDate)}</span></p>
                  </div>
                </div>

                <div className="pt-5 mt-4 border-t border-slate-50 dark:border-slate-800 flex gap-2">
                  <a
                    href={`tel:${bank.ownerPhone}`}
                    className="p-3 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-600 dark:text-slate-300 transition flex items-center justify-center shrink-0"
                  >
                    <Phone className="w-4 h-4 text-clay-500" />
                  </a>

                  <Link
                    to={`/banks/${bank._id}/collect`}
                    className="flex-1 py-2.5 px-4 bg-clay-500 hover:bg-clay-600 text-white font-bold rounded-xl text-xs transition flex items-center justify-center gap-1 shadow-sm"
                  >
                    {t('donor.collectMoney')}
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
