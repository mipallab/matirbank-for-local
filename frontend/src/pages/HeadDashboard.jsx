import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { dashboardAPI, userAPI, bankAPI } from '../services/api.js';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, PieChart, Pie, Cell, AreaChart, Area } from 'recharts';
import { PiggyBank, Users, ShieldAlert, Award, TrendingUp, UserPlus, ListOrdered, Edit, Phone } from 'lucide-react';

const COLORS = ['#e17024', '#0f172a', '#0d9488', '#4f46e5', '#ca8a04', '#db2777'];

export default function HeadDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [teamLeaders, setTeamLeaders] = useState([]);
  const [editingBank, setEditingBank] = useState(null);
  const [selectedLeader, setSelectedLeader] = useState('');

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

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleReassign = async (bankId) => {
    if (!selectedLeader) return;
    try {
      await bankAPI.update(bankId, { managedByTeamLeader: selectedLeader });
      setEditingBank(null);
      setSelectedLeader('');
      // Reload data
      fetchDashboardData();
    } catch (err) {
      alert('টিম লিডার পরিবর্তন করতে সমস্যা হয়েছে।');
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

  const { stats, teamBreakdown, monthlyBreakdown, recentCollections } = data;

  const bnDate = (dateStr) => {
    if (!dateStr) return 'কখনো নয়';
    return new Date(dateStr).toLocaleDateString('bn-BD', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <div className="space-y-8">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-clay-500 via-clay-600 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative overflow-hidden text-left">
        <div className="space-y-2 z-10">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">প্রধান সমন্বয়কারী ড্যাশবোর্ড</h1>
          <p className="text-clay-100 text-sm max-w-lg">সমগ্র সংগঠনের মোট মাটির ব্যাংক সংগ্রহ, টিম-ভিত্তিক কার্যক্রম ও রিপোর্ট এখানে দেখা যাবে।</p>
        </div>

        <div className="flex gap-2 z-10 shrink-0">
          <Link
            to="/users"
            className="px-5 py-3 bg-white text-slate-800 hover:bg-slate-50 font-bold rounded-2xl text-sm shadow-md hover:shadow-lg transition duration-150 flex items-center gap-1.5"
          >
            <Users className="w-4.5 h-4.5 text-clay-500" />
            সদস্য রোল পরিবর্তন
          </Link>
          <Link
            to="/banks/new"
            className="px-5 py-3 bg-clay-500 hover:bg-clay-600 text-white font-bold rounded-2xl text-sm shadow-md hover:shadow-lg transition duration-150 flex items-center gap-1.5"
          >
            <UserPlus className="w-4.5 h-4.5" />
            নতুন ব্যাংক ইস্যু
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between text-left">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">সর্বমোট সংগ্রহ</span>
          <span className="text-xl sm:text-2xl font-extrabold text-slate-800 mt-2">৳{stats.totalCollectedAllTime.toLocaleString('bn-BD')}</span>
          <span className="text-[9px] text-emerald-600 font-semibold mt-1">সর্বমোট সংগ্রহ (৳)</span>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between text-left">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">মোট ইস্যুকৃত ব্যাংক</span>
          <span className="text-xl sm:text-2xl font-extrabold text-slate-800 mt-2">{stats.totalBanks} টি</span>
          <span className="text-[9px] text-slate-400 mt-1">সংগঠনের মোট মাটির ব্যাংক</span>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between text-left">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">চলমান ওভারডিউ</span>
          <span className="text-xl sm:text-2xl font-extrabold text-rose-500 mt-2">{stats.overdueBanks} টি</span>
          <span className="text-[9px] text-rose-600 font-semibold mt-1">তাগিদ পাঠানো হয়েছে</span>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between text-left">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">মোট টিম লিডার</span>
          <span className="text-xl sm:text-2xl font-extrabold text-slate-800 mt-2">{stats.totalLeaders} জন</span>
          <span className="text-[9px] text-slate-400 mt-1">দায়িত্বপ্রাপ্ত টিম লিডার</span>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between text-left">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">নিবন্ধিত দাতা</span>
          <span className="text-xl sm:text-2xl font-extrabold text-slate-800 mt-2">{stats.totalDonors} জন</span>
          <span className="text-[9px] text-slate-400 mt-1">মোট ব্যাংকের মালিক দাতা</span>
        </div>
      </div>

      {/* Chart Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 text-left">
        
        {/* Monthly collection trend (7 cols) */}
        <div className="lg:col-span-8 bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-clay-500" />
              সংগ্রহ ট্রেন্ড (মাসিক জমার হার)
            </h2>
          </div>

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

        {/* Team Leader Breakdown (4 cols) */}
        <div className="lg:col-span-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <h2 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2">
            <Award className="w-5 h-5 text-clay-500" />
            টিম-ভিত্তিক সংগ্রহ অবদান
          </h2>
          <div className="h-64 flex items-center justify-center relative">
            {teamBreakdown.length === 0 ? (
              <div className="text-slate-400 text-sm">কোনো সংগ্রহের তথ্য নেই।</div>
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
          {/* Legend */}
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

      {/* Bottom Grid: Recent Collections & Overdue bank re-assignments */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 text-left">
        
        {/* Recent Collections (7 cols) */}
        <div className="lg:col-span-7 bg-white p-6 rounded-2xl shadow-sm border border-slate-100 space-y-4">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <ListOrdered className="w-5 h-5 text-clay-500" />
            সাম্প্রতিক ব্যাংক সংগ্রহের রেকর্ড (সর্বশেষ ১০টি)
          </h2>
          
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left text-slate-500">
              <thead className="text-xs uppercase bg-slate-50 text-slate-400 font-bold border-b">
                <tr>
                  <th className="py-3 px-4">দাতার নাম</th>
                  <th className="py-3 px-4">তারিখ</th>
                  <th className="py-3 px-4">সংগ্রহকারী</th>
                  <th className="py-3 px-4 text-right">পরিমাণ (৳)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentCollections.map((col) => (
                  <tr key={col._id} className="hover:bg-slate-50/50">
                    <td className="py-3.5 px-4 font-bold text-slate-750">{col.bankId?.ownerName || 'অজানা দাতা'}</td>
                    <td className="py-3.5 px-4">{bnDate(col.collectionDate)}</td>
                    <td className="py-3.5 px-4">{col.collectedBy?.name || 'টিম লিডার'}</td>
                    <td className="py-3.5 px-4 font-extrabold text-clay-500 text-right">৳{col.grandTotal}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Overdue Bank Management & Reassignment (5 cols) */}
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
  );
}

// Separate component for re-assignment panel to avoid inline clutter
function OverdueReassignSection({ teamLeaders, editingBank, setEditingBank, selectedLeader, setSelectedLeader, handleReassign }) {
  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchOverdue = async () => {
      try {
        const list = await bankAPI.list();
        // filter overdue banks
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
        বর্তমানে কোনো ওভারডিউ ব্যাংক খালি নেই।
      </div>
    );
  }

  return (
    <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
      {banks.map((bank) => (
        <div key={bank._id} className="bg-slate-50 border border-slate-150 rounded-xl p-4 flex flex-col justify-between gap-3 text-left">
          <div className="flex justify-between items-start">
            <div>
              <h4 className="font-bold text-slate-700 text-sm">{bank.ownerName}</h4>
              <p className="text-[10px] text-slate-400 mt-0.5">লিডার: {bank.managedByTeamLeader?.name || 'অ্যাসাইন করা নেই'}</p>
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
