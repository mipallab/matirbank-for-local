import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { dashboardAPI, userAPI, bankAPI, handoverAPI } from '../services/api.js';
import { useSocket } from '../context/SocketContext.jsx';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, PieChart, Pie, Cell, AreaChart, Area } from 'recharts';
import { PiggyBank, Users, ShieldAlert, Award, TrendingUp, UserPlus, ListOrdered, Edit, Phone, Inbox, Check, Landmark, Calendar, BarChart3 } from 'lucide-react';

const COLORS = ['#e17024', '#0f172a', '#0d9488', '#4f46e5', '#ca8a04', '#db2777'];

export default function HeadDashboard() {
  const { socket } = useSocket();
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
      setError('সমন্বয়কারী ড্যাশবোর্ড তথ্য লোড করা সম্ভব হয়নি।');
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
      await bankAPI.update(bankId, { managedByTeamLeader: selectedLeader });
      setEditingBank(null);
      setSelectedLeader('');
      fetchDashboardData();
    } catch (err) {
      alert('টিম লিডার পরিবর্তন করতে সমস্যা হয়েছে।');
    }
  };

  const handleAcceptHandover = async (teamLeaderId, collectionIds) => {
    setAcceptingBatchId(teamLeaderId);
    try {
      await handoverAPI.acceptBatch(teamLeaderId, collectionIds);
      await fetchHandoverRequests();
      await fetchDashboardData();
    } catch (err) {
      alert(err.message || 'হস্তান্তর গ্রহণ করতে সমস্যা হয়েছে।');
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
      <div className="bg-rose-50 text-rose-800 p-4 rounded-xl text-center font-medium max-w-lg mx-auto mt-10">
        {error}
      </div>
    );
  }

  const { stats, teamBreakdown, monthlyBreakdown, cycleBreakdown = [], recentCollections } = data;

  const bnDate = (dateStr) => {
    if (!dateStr) return 'কখনো নয়';
    return new Date(dateStr).toLocaleDateString('bn-BD', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <div className="space-y-8 text-left">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-clay-500 via-clay-600 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative overflow-hidden">
        <div className="space-y-2 z-10">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">প্রধান সমন্বয়কারী ড্যাশবোর্ড</h1>
          <p className="text-clay-100 text-sm max-w-lg">সংগঠনের সার্বিক মাটির ব্যাংক তহবিল, টিম হস্তান্তরের অনুমোদন ও ৪-মাসিক চক্রের রিপোর্ট দেখুন।</p>
        </div>

        <div className="flex gap-2 z-10 shrink-0">
          <Link
            to="/users"
            className="px-5 py-3 bg-white text-slate-800 hover:bg-slate-50 font-bold rounded-2xl text-sm shadow-md transition flex items-center gap-1.5"
          >
            <Users className="w-4.5 h-4.5 text-clay-500" />
            সদস্য রোল
          </Link>
          <Link
            to="/banks/new"
            className="px-5 py-3 bg-clay-500 hover:bg-clay-600 text-white font-bold rounded-2xl text-sm shadow-md transition flex items-center gap-1.5"
          >
            <UserPlus className="w-4.5 h-4.5" />
            নতুন ব্যাংক ইস্যু
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">সর্বমোট জমা</span>
          <span className="text-xl sm:text-2xl font-extrabold text-slate-800 mt-2">৳{stats.totalCollectedAllTime.toLocaleString('bn-BD')}</span>
          <span className="text-[9px] text-emerald-600 font-semibold mt-1">সর্বমোট অনুমোদিত ফান্ড</span>
        </div>

        <Link to="/settlement/admin" className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between hover:border-clay-300 transition">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">বাকি নিষ্পত্তি লেজার</span>
          <span className="text-xl sm:text-2xl font-extrabold text-clay-600 mt-2">৳{(stats.outstandingLedger || 0).toLocaleString('bn-BD')}</span>
          <span className="text-[9px] text-clay-700 font-semibold mt-1 underline flex items-center justify-between">
            <span>{stats.pendingSettlementCount || 0}টি ব্যাংক MR নিষ্পত্তির অপেক্ষায়</span>
            <span>যান &rarr;</span>
          </span>
        </Link>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">মোট ব্যাংক</span>
          <span className="text-xl sm:text-2xl font-extrabold text-slate-800 mt-2">{stats.totalBanks} টি</span>
          <span className="text-[9px] text-slate-400 mt-1">সক্রিয়: {stats.activeBanks} | সংগৃহীত: {stats.collectedBanks}</span>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">ওভারডিউ</span>
          <span className="text-xl sm:text-2xl font-extrabold text-rose-500 mt-2">{stats.overdueBanks} টি</span>
          <span className="text-[9px] text-rose-600 font-semibold mt-1">৪+ মাস পার হওয়া</span>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">টিম লিডার</span>
          <span className="text-xl sm:text-2xl font-extrabold text-slate-800 mt-2">{stats.totalLeaders} জন</span>
          <span className="text-[9px] text-slate-400 mt-1">দায়িত্বপ্রাপ্ত টিম লিডার</span>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">নিবন্ধিত দাতা</span>
          <span className="text-xl sm:text-2xl font-extrabold text-slate-800 mt-2">{stats.totalDonors} জন</span>
          <span className="text-[9px] text-slate-400 mt-1">মোট ব্যাংকের মালিক</span>
        </div>
      </div>

      {/* Main Tab Navigation */}
      <div className="flex border-b border-slate-200 gap-2">
        <button
          onClick={() => setActiveTab('overview')}
          className={`pb-3 px-4 font-bold text-sm flex items-center gap-2 border-b-2 transition ${
            activeTab === 'overview'
              ? 'border-clay-500 text-clay-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          সিস্টেম ওভারভিউ
        </button>

        <button
          onClick={() => setActiveTab('handovers')}
          className={`pb-3 px-4 font-bold text-sm flex items-center gap-2 border-b-2 transition ${
            activeTab === 'handovers'
              ? 'border-clay-500 text-clay-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Inbox className="w-4 h-4" />
          হস্তান্তর অনুরোধ ({stats.pendingSettlementCount || 0})
        </button>

        <button
          onClick={() => setActiveTab('cycles')}
          className={`pb-3 px-4 font-bold text-sm flex items-center gap-2 border-b-2 transition ${
            activeTab === 'cycles'
              ? 'border-clay-500 text-clay-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          ৪ মাস চক্র রিপোর্ট (Part F)
        </button>
      </div>

      {/* TAB 1: SYSTEM OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          {/* Charts Section */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Monthly trend */}
            <div className="lg:col-span-8 bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
              <h2 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-clay-500" />
                মাসিক মোট সংগ্রহ ট্রেন্ড (৳)
              </h2>
              <div className="h-64 sm:h-80">
                {monthlyBreakdown.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-slate-400 text-sm">কোনো সংগ্রহের তথ্য নেই।</div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={monthlyBreakdown}>
                      <defs>
                        <linearGradient id="colorAmount" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#e17024" stopOpacity={0.8}/>
                          <stop offset="95%" stopColor="#e17024" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(value) => [`৳${value}`, 'সংগ্রহ পরিমাণ']} />
                      <Area type="monotone" dataKey="amount" stroke="#e17024" strokeWidth={2} fillOpacity={1} fill="url(#colorAmount)" />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Team Leader Breakdown */}
            <div className="lg:col-span-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
              <h2 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2">
                <Award className="w-5 h-5 text-clay-500" />
                টিম-ভিত্তিক অবদান
              </h2>
              <div className="h-64 flex items-center justify-center relative">
                {teamBreakdown.length === 0 ? (
                  <div className="text-slate-400 text-sm">কোনো তথ্য নেই।</div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={teamBreakdown}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {teamBreakdown.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => `৳${value}`} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 mt-4 text-xs font-semibold text-slate-600">
                {teamBreakdown.map((entry, index) => (
                  <div key={entry.name} className="flex items-center gap-1.5 truncate">
                    <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: COLORS[index % COLORS.length] }}></span>
                    <span className="truncate">{entry.name}: ৳{entry.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Bottom Grid: Recent Collections & Overdue Reassignments */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 bg-white p-6 rounded-2xl shadow-sm border border-slate-100 space-y-4">
              <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <ListOrdered className="w-5 h-5 text-clay-500" />
                সাম্প্রতিক ব্যাংক সংগ্রহের রেকর্ড (সর্বশেষ ১০টি)
              </h2>
              
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left text-slate-500">
                  <thead className="text-xs uppercase bg-slate-50 text-slate-400 font-bold border-b">
                    <tr>
                      <th className="py-3 px-4">কোড / দাতা</th>
                      <th className="py-3 px-4">তারিখ</th>
                      <th className="py-3 px-4">অবস্থা</th>
                      <th className="py-3 px-4 text-right">পরিমাণ (৳)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recentCollections.map((col) => (
                      <tr key={col._id} className="hover:bg-slate-50/50">
                        <td className="py-3.5 px-4">
                          <span className="font-mono text-xs font-bold text-clay-600">{col.bankCode || col.bankId?.bankCode}</span>
                          <span className="block font-bold text-slate-800 text-xs">{col.bankId?.ownerName || 'অজানা দাতা'}</span>
                        </td>
                        <td className="py-3.5 px-4 text-xs">{bnDate(col.collectionDate)}</td>
                        <td className="py-3.5 px-4 text-xs">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                            {col.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-extrabold text-clay-500 text-right">৳{col.grandTotal}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white p-6 rounded-2xl shadow-sm border border-slate-100 space-y-4">
              <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-rose-500" />
                ওভারডিউ ব্যাংক টিম লিডার পরিবর্তন
              </h2>
              <p className="text-xs text-slate-400">যেসব ব্যাংকের ৪ মাস পার হয়েছে কিন্তু সংগ্রহ সম্পন্ন হয়নি, সমন্বয়কারী তা অন্য টিম লিডারের কাছে হস্তান্তর করতে পারেন।</p>
              
              <OverdueReassignSection 
                teamLeaders={teamLeaders}
                editingBank={editingBank}
                setEditingBank={setEditingBank}
                selectedLeader={selectedLeader}
                setSelectedLeader={setSelectedLeader}
                handleReassign={handleReassign}
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: HANDOVER REQUESTS FROM TEAM LEADERS */}
      {activeTab === 'handovers' && (
        <div className="space-y-4">
          <div className="bg-clay-50 p-4 rounded-2xl border border-clay-200 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-clay-800 text-base">টিম লিডারদের থেকে আগত হস্তান্তর অনুরোধ</h3>
              <p className="text-xs text-clay-700">টিম লিডাররা তাদের সংগৃহীত নগদ ফান্ডের ব্যাচ জমা দিয়েছেন। যাচাই করে গ্রহণ করুন।</p>
            </div>
          </div>

          {loadingHandovers ? (
            <div className="py-12 text-center text-slate-400 text-xs">হস্তান্তর অনুরোধ লোড হচ্ছে...</div>
          ) : handoverBatches.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-200 rounded-2xl py-16 text-center text-slate-400 text-sm">
              বর্তমানে কোনো নতুন হস্তান্তর অনুরোধ নেই।
            </div>
          ) : (
            <div className="space-y-6">
              {handoverBatches.map((batch) => (
                <div key={batch.teamLeaderId} className="bg-white rounded-2xl border border-slate-150 shadow-sm overflow-hidden">
                  <div className="bg-slate-800 text-white p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                    <div>
                      <h4 className="font-bold text-base">{batch.teamLeaderName || 'টিম লিডার'}</h4>
                      <p className="text-xs text-slate-300">ফোন: {batch.teamLeaderPhone} | ইমেইল: {batch.teamLeaderEmail}</p>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 uppercase block">ব্যাচ মোট টাকা</span>
                        <span className="text-xl font-extrabold text-clay-400">৳{batch.batchTotal.toLocaleString('bn-BD')}</span>
                      </div>
                      <button
                        onClick={() => handleAcceptHandover(batch.teamLeaderId, batch.collections.map(c => c._id))}
                        disabled={acceptingBatchId === batch.teamLeaderId}
                        className="py-2.5 px-4 bg-clay-500 hover:bg-clay-600 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow transition disabled:opacity-50"
                      >
                        <Check className="w-4 h-4" />
                        এই {batch.collections.length}টি ব্যাংকের টাকা শারীরিক গ্রহণ করুন
                      </button>
                    </div>
                  </div>

                  <div className="p-4 overflow-x-auto">
                    <table className="w-full text-xs text-left text-slate-600">
                      <thead className="bg-slate-50 text-slate-400 uppercase font-bold border-b">
                        <tr>
                          <th className="p-2.5">ব্যাংক কোড</th>
                          <th className="p-2.5">দাতার নাম ও ফোন</th>
                          <th className="p-2.5">হস্তান্তর অনুরোধ সময়</th>
                          <th className="p-2.5 text-right">পরিমাণ (৳)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {batch.collections.map((col) => (
                          <tr key={col._id} className="hover:bg-slate-50/50">
                            <td className="p-2.5 font-mono font-bold text-clay-600">{col.bankCode || col.bankId?.bankCode}</td>
                            <td className="p-2.5 font-bold text-slate-700">
                              {col.bankId?.ownerName} ({col.bankId?.ownerPhone})
                            </td>
                            <td className="p-2.5 text-slate-500">{bnDate(col.handoverRequestedAt)}</td>
                            <td className="p-2.5 font-extrabold text-slate-800 text-right">৳{col.grandTotal}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: 4-MONTH CYCLE REPORT (PART F) */}
      {activeTab === 'cycles' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-clay-500" />
                ৪ মাস চক্র ভিত্তিক কালেকশন রিপোর্ট (Part F)
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                প্রতিটি বছরের কালেকশন ৩টি ৪-মাসিক চক্রে (জানুয়ারি–এপ্রিল, মে–আগস্ট, সেপ্টেম্বর–ডিসেম্বর) বিভক্ত করে পরিসংখ্যান।
              </p>
            </div>

            {/* Cycle Bar Chart */}
            <div className="h-72 pt-4">
              {cycleBreakdown.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-400 text-sm">কোনো চক্রের তথ্য নেই।</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={cycleBreakdown}>
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(value) => [`৳${value}`, 'চক্রে সংগৃহীত টাকা']} />
                    <Bar dataKey="totalAmount" fill="#e17024" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Cycle Breakdown Table */}
            <div className="pt-4 border-t border-slate-100 overflow-x-auto">
              <table className="w-full text-xs text-left text-slate-600">
                <thead className="bg-slate-50 text-slate-400 uppercase font-bold border-b">
                  <tr>
                    <th className="p-3">বছর</th>
                    <th className="p-3">চক্র</th>
                    <th className="p-3">মাসিক পর্যায়</th>
                    <th className="p-3 text-right">মোট সংগৃহীত পরিমাণ (৳)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cycleBreakdown.map((item, index) => (
                    <tr key={index} className="hover:bg-slate-50/50 font-medium">
                      <td className="p-3 font-bold text-slate-800">{item.year}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 bg-clay-50 text-clay-700 rounded font-bold border border-clay-200">
                          Cycle {item.cycle}
                        </span>
                      </td>
                      <td className="p-3 font-semibold text-slate-700">{item.label}</td>
                      <td className="p-3 font-extrabold text-clay-600 text-right">৳{item.totalAmount.toLocaleString('bn-BD')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Re-assignment helper component
function OverdueReassignSection({ teamLeaders, editingBank, setEditingBank, selectedLeader, setSelectedLeader, handleReassign }) {
  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchOverdue = async () => {
      try {
        const list = await bankAPI.list();
        setBanks(list.filter(b => b.status === 'overdue'));
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchOverdue();
  }, [editingBank]);

  if (loading) return <div className="text-slate-400 text-xs py-4">তথ্য লোড হচ্ছে...</div>;

  if (banks.length === 0) {
    return (
      <div className="bg-slate-50 border border-slate-100 rounded-xl p-6 text-center text-xs text-slate-400">
        বর্তমানে কোনো ওভারডিউ ব্যাংক পাওয়া যায়নি।
      </div>
    );
  }

  return (
    <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
      {banks.map((bank) => (
        <div key={bank._id} className="bg-slate-50 border border-slate-150 rounded-xl p-4 flex flex-col justify-between gap-3 text-left">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[10px] font-mono font-bold text-clay-600 bg-white px-1.5 py-0.5 rounded border">
                {bank.bankCode || 'কোড নেই'}
              </span>
              <h4 className="font-bold text-slate-700 text-sm mt-0.5">{bank.ownerName}</h4>
              <p className="text-[10px] text-slate-400">লিডার: {bank.managedByTeamLeader?.name || 'অ্যাসাইন করা নেই'}</p>
            </div>
            
            {editingBank === bank._id ? (
              <button 
                onClick={() => setEditingBank(null)}
                className="text-xs text-slate-400 font-bold"
              >
                বাতিল
              </button>
            ) : (
              <button
                onClick={() => setEditingBank(bank._id)}
                className="text-xs text-clay-500 hover:underline font-bold flex items-center gap-0.5"
              >
                <Edit className="w-3.5 h-3.5" /> পরিবর্তন
              </button>
            )}
          </div>

          {editingBank === bank._id && (
            <div className="flex gap-2">
              <select
                value={selectedLeader}
                onChange={(e) => setSelectedLeader(e.target.value)}
                className="flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-clay-500"
              >
                <option value="">টিম লিডার নির্বাচন...</option>
                {teamLeaders.map((tl) => (
                  <option key={tl._id} value={tl._id}>{tl.name}</option>
                ))}
              </select>
              <button
                onClick={() => handleReassign(bank._id)}
                disabled={!selectedLeader}
                className="px-3 py-1.5 bg-clay-500 text-white font-bold rounded-lg text-xs hover:bg-clay-600 disabled:opacity-50"
              >
                সংরক্ষণ
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
