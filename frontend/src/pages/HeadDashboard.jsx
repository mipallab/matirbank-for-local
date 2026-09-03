import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { dashboardAPI, userAPI, bankAPI, handoverAPI } from '../services/api.js';
import { useSocket } from '../context/SocketContext.jsx';
import { useTranslation } from 'react-i18next';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, PieChart, Pie, Cell, AreaChart, Area } from 'recharts';
import { PiggyBank, Users, ShieldAlert, Award, TrendingUp, UserPlus, ListOrdered, Edit, Phone, Inbox, Check, Landmark, Calendar, BarChart3, Sparkles } from 'lucide-react';

const COLORS = ['#e17024', '#0f172a', '#0d9488', '#4f46e5', '#ca8a04', '#db2777'];

export default function HeadDashboard() {
  const { socket } = useSocket();
  const { t, i18n } = useTranslation();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'handovers' | 'cycles'

  const [teamLeaders, setTeamLeaders] = useState([]);
  const [editingBank, setEditingBank] = useState(null);
  const [selectedLeader, setSelectedLeader] = useState('');

  // Handover requests state
  const [handoverBatches, setHandoverBatches] = useState([]);
  const [loadingHandovers, setLoadingHandovers] = useState(false);
  const [acceptingBatchId, setAcceptingBatchId] = useState(null);

  const fetchDashboardData = async () => {
    try {
      const result = await dashboardAPI.getHead();
      setData(result);
      
      const leadersList = await userAPI.list('team_leader');
      setTeamLeaders(leadersList);
    } catch (err) {
      setError(t('common.error'));
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchHandoverRequests = async () => {
    setLoadingHandovers(true);
    try {
      const list = await handoverAPI.getAdminRequests();
      setHandoverBatches(list || []);
    } catch (err) {
      console.error('Error fetching handover requests:', err);
    } finally {
      setLoadingHandovers(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();

    // 60s fallback interval
    const interval = setInterval(() => {
      fetchDashboardData();
      fetchHandoverRequests();
    }, 60000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (activeTab === 'handovers') {
      fetchHandoverRequests();
    }
  }, [activeTab]);

  useEffect(() => {
    if (!socket) return;

    const handleRealtimeUpdate = () => {
      fetchDashboardData();
      fetchHandoverRequests();
    };

    socket.on('collection:handover_requested', handleRealtimeUpdate);
    socket.on('collection:handover_accepted', handleRealtimeUpdate);
    socket.on('collection:settled', handleRealtimeUpdate);
    socket.on('collection:approved', handleRealtimeUpdate);

    return () => {
      socket.off('collection:handover_requested', handleRealtimeUpdate);
      socket.off('collection:handover_accepted', handleRealtimeUpdate);
      socket.off('collection:settled', handleRealtimeUpdate);
      socket.off('collection:approved', handleRealtimeUpdate);
    };
  }, [socket]);

  const handleReassign = async (bankId) => {
    if (!selectedLeader) return;
    try {
      await bankAPI.assignLeader(bankId, selectedLeader);
      setEditingBank(null);
      setSelectedLeader('');
      await fetchDashboardData();
    } catch (err) {
      alert(err.message || t('common.error'));
    }
  };

  const handleAcceptBatch = async (batch) => {
    setAcceptingBatchId(batch.teamLeaderId);
    try {
      const colIds = batch.collections.map(c => c._id);
      await handoverAPI.acceptBatch(batch.teamLeaderId, colIds);
      await fetchHandoverRequests();
      await fetchDashboardData();
    } catch (err) {
      alert(err.message || t('common.error'));
    } finally {
      setAcceptingBatchId(null);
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

  const { stats, teamBreakdown = [], monthlyBreakdown = [], cycleBreakdown = [], recentCollections = [] } = data;

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    const locale = i18n.language === 'bn' ? 'bn-BD' : 'en-US';
    return new Date(dateStr).toLocaleDateString(locale, {
      year: 'numeric',
      month: 'short',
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
      <div className="bg-gradient-to-r from-slate-900 to-clay-900 dark:from-slate-950 dark:to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 relative overflow-hidden border border-slate-800">
        <div className="space-y-2 z-10">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{t('head.title')}</h1>
          <p className="text-slate-300 dark:text-slate-400 text-sm max-w-md">
            {i18n.language === 'bn' 
              ? 'সমগ্র মনোহরদী প্রি-সেলের অর্থ সংগ্রহ ওভারভিউ, হ্যান্ডওভার রিকোয়েস্ট এবং রিপোর্টস।' 
              : 'Monohardi pre-sale financial overview, handover requests, and analytics.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-3 z-10">
          <Link
            to="/admin/ai-chat"
            className="px-5 py-3 bg-gradient-to-r from-amber-500 to-clay-500 hover:from-amber-600 hover:to-clay-600 text-white font-bold rounded-2xl text-sm shadow-md transition flex items-center gap-1.5"
          >
            <Sparkles className="w-4.5 h-4.5" />
            <span>{i18n.language === 'bn' ? 'AI সহকারী' : 'AI Assistant'}</span>
          </Link>
          <Link
            to="/settlement/admin"
            className="px-5 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl text-sm shadow-md transition flex items-center gap-1.5"
          >
            <ShieldAlert className="w-4.5 h-4.5" />
            {t('nav.settlement')}
          </Link>
          <Link
            to="/banks/new"
            className="px-5 py-3 bg-clay-500 hover:bg-clay-600 text-white font-bold rounded-2xl text-sm shadow-md transition flex items-center gap-1.5"
          >
            <UserPlus className="w-4.5 h-4.5" />
            {t('newBank.title')}
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">{t('head.totalCollectedAllTime')}</span>
          <span className="text-xl sm:text-2xl font-extrabold text-slate-800 dark:text-slate-100 mt-2">৳{formatNumber(stats.totalCollectedAllTime)}</span>
          <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1">Settled Fund</span>
        </div>

        <Link to="/settlement/admin" className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col justify-between hover:border-clay-300 dark:hover:border-clay-700 transition">
          <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">{t('head.outstandingLedger')}</span>
          <span className="text-xl sm:text-2xl font-extrabold text-clay-600 dark:text-clay-400 mt-2">৳{formatNumber(stats.outstandingLedger || 0)}</span>
          <span className="text-[9px] text-clay-700 dark:text-clay-300 font-semibold mt-1 underline flex items-center justify-between">
            <span>{formatNumber(stats.pendingSettlementCount || 0)} pending MR</span>
            <span>&rarr;</span>
          </span>
        </Link>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">{t('head.totalBanks')}</span>
          <span className="text-xl sm:text-2xl font-extrabold text-slate-800 dark:text-slate-100 mt-2">{formatNumber(stats.totalBanks)}</span>
          <span className="text-[9px] text-slate-400 dark:text-slate-500 mt-1">Active: {formatNumber(stats.activeBanks)}</span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">{t('head.overdueBanks')}</span>
          <span className="text-xl sm:text-2xl font-extrabold text-rose-500 dark:text-rose-400 mt-2">{formatNumber(stats.overdueBanks)}</span>
          <span className="text-[9px] text-rose-600 dark:text-rose-400 font-semibold mt-1">4+ Months</span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">{t('auth.donor')}</span>
          <span className="text-xl sm:text-2xl font-extrabold text-slate-800 dark:text-slate-100 mt-2">{formatNumber(stats.totalDonors)}</span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">{t('auth.teamLeader')}</span>
          <span className="text-xl sm:text-2xl font-extrabold text-slate-800 dark:text-slate-100 mt-2">{formatNumber(stats.totalLeaders)}</span>
        </div>
      </div>

      {/* Main Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-2">
        <button
          onClick={() => setActiveTab('overview')}
          className={`pb-3 px-4 font-bold text-sm flex items-center gap-2 border-b-2 transition ${
            activeTab === 'overview'
              ? 'border-clay-500 text-clay-600 dark:text-clay-400'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          {t('head.overviewTab')}
        </button>

        <button
          onClick={() => setActiveTab('handovers')}
          className={`pb-3 px-4 font-bold text-sm flex items-center gap-2 border-b-2 transition ${
            activeTab === 'handovers'
              ? 'border-clay-500 text-clay-600 dark:text-clay-400'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
          }`}
        >
          <Inbox className="w-4 h-4" />
          {t('head.handoversTab')} ({formatNumber(handoverBatches.length)})
        </button>

        <button
          onClick={() => setActiveTab('cycles')}
          className={`pb-3 px-4 font-bold text-sm flex items-center gap-2 border-b-2 transition ${
            activeTab === 'cycles'
              ? 'border-clay-500 text-clay-600 dark:text-clay-400'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
          }`}
        >
          <Calendar className="w-4 h-4" />
          {t('head.cyclesTab')}
        </button>
      </div>

      {/* TAB 1: OVERVIEW & CHARTS */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* TL Breakdown Bar Chart */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-4">
              <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base">{t('head.tlBreakdown')}</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={teamBreakdown}>
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                    <YAxis stroke="#94a3b8" fontSize={12} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff', borderRadius: '12px' }} />
                    <Bar dataKey="value" fill="#e17024" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Monthly Trend Area Chart */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-4">
              <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base">{t('head.monthlyBreakdown')}</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlyBreakdown}>
                    <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} />
                    <YAxis stroke="#94a3b8" fontSize={12} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff', borderRadius: '12px' }} />
                    <Area type="monotone" dataKey="amount" stroke="#0d9488" fill="#0d9488" fillOpacity={0.2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: HANDOVER REQUESTS */}
      {activeTab === 'handovers' && (
        <div className="space-y-4">
          {loadingHandovers ? (
            <div className="flex justify-center items-center py-12">
              <div className="w-8 h-8 border-4 border-clay-500 border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : handoverBatches.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl py-12 text-center text-slate-400 dark:text-slate-500 text-sm">
              {t('common.noData')}
            </div>
          ) : (
            <div className="space-y-4">
              {handoverBatches.map((batch) => (
                <div key={batch.teamLeaderId} className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-4">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                    <div>
                      <h3 className="font-extrabold text-slate-800 dark:text-slate-100 text-lg">{batch.teamLeaderName || 'Team Leader'}</h3>
                      <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">Phone: {batch.teamLeaderPhone}</p>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <span className="text-xs text-slate-400 dark:text-slate-500 block">Total Batch</span>
                        <span className="text-2xl font-extrabold text-clay-600 dark:text-clay-400">৳{formatNumber(batch.batchTotal)}</span>
                      </div>

                      <button
                        disabled={acceptingBatchId === batch.teamLeaderId}
                        onClick={() => handleAcceptBatch(batch)}
                        className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow"
                      >
                        <Check className="w-4 h-4" />
                        {t('head.acceptBatch')} ({formatNumber(batch.collections.length)})
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {batch.collections.map((col) => (
                      <div key={col._id} className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-100 dark:border-slate-700/50 flex justify-between items-center text-xs">
                        <div>
                          <span className="font-mono font-bold text-clay-600 dark:text-clay-400 bg-white dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                            {col.bankId?.bankCode || 'Code N/A'}
                          </span>
                          <span className="font-bold text-slate-700 dark:text-slate-200 block mt-1">{col.bankId?.ownerName}</span>
                        </div>
                        <span className="font-extrabold text-slate-800 dark:text-slate-100">৳{formatNumber(col.grandTotal)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: 4-MONTH CYCLES */}
      {activeTab === 'cycles' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-400 dark:text-slate-500 text-xs font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                  <th className="p-4">Cycle</th>
                  <th className="p-4">Year</th>
                  <th className="p-4">Period</th>
                  <th className="p-4 text-right">Total Collection</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {cycleBreakdown.map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="p-4 font-bold text-clay-600 dark:text-clay-400 font-mono">Cycle {item.cycle}</td>
                    <td className="p-4 font-medium text-slate-700 dark:text-slate-300">{item.year}</td>
                    <td className="p-4 text-slate-600 dark:text-slate-400">{item.label}</td>
                    <td className="p-4 text-right font-extrabold text-slate-800 dark:text-slate-100">৳{formatNumber(item.totalAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
