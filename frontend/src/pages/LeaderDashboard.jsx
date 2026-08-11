import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { dashboardAPI } from '../services/api.js';
import { PiggyBank, Search, ShieldAlert, Phone, CheckCircle, ArrowRight, UserPlus, Filter, AlertCircle } from 'lucide-react';

export default function LeaderDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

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

  const { managedBanks, stats } = data;

  // Filter banks
  const filteredBanks = managedBanks.filter((bank) => {
    const matchesSearch =
      bank.ownerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      bank.ownerPhone.includes(searchTerm) ||
      bank.ownerEmail.toLowerCase().includes(searchTerm.toLowerCase());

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
    <div className="space-y-8">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-800 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 relative overflow-hidden">
        {/* Clay terracotta accents */}
        <div className="absolute right-0 top-0 w-32 h-32 bg-clay-500/10 rounded-full blur-2xl"></div>

        <div className="space-y-2 text-left z-10">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">টিম লিডার ড্যাশবোর্ড</h1>
          <p className="text-slate-300 text-sm max-w-md">আপনার টিমের আন্ডারে থাকা দাতা ও তাদের ব্যাংকের সংগ্রহ ট্র্যাক করুন।</p>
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
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between text-left">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">মোট টিম সংগ্রহ</span>
          <span className="text-2xl sm:text-3xl font-extrabold text-slate-800 mt-2">৳{stats.totalCollected.toLocaleString('bn-BD')}</span>
          <span className="text-[10px] text-slate-400 mt-1">আপনার দলের সংগৃহীত মোট টাকা</span>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between text-left">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">ব্যবস্থাপনাধীন ব্যাংক</span>
          <span className="text-2xl sm:text-3xl font-extrabold text-slate-800 mt-2">{stats.totalManaged} টি</span>
          <span className="text-[10px] text-slate-400 mt-1">আপনার পরিচালনা করা মোট ব্যাংক</span>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between text-left">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">সক্রিয় ব্যাংক</span>
          <span className="text-2xl sm:text-3xl font-extrabold text-emerald-600 mt-2">{stats.activeBanks} টি</span>
          <span className="text-[10px] text-slate-400 mt-1">সংগ্রহের অপেক্ষায় আছে</span>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between text-left">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">তাগিদ প্রয়োজন (Overdue)</span>
          <span className="text-2xl sm:text-3xl font-extrabold text-rose-500 mt-2">{stats.overdueBanks} টি</span>
          <span className="text-[10px] text-slate-400 mt-1">৪ মাস অতিবাহিত হয়েছে</span>
        </div>
      </div>

      {/* Filtering Options */}
      <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col md:flex-row gap-4 items-center justify-between">
        {/* Search */}
        <div className="relative w-full md:max-w-md">
          <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
            <Search className="w-4.5 h-4.5" />
          </span>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="দাতার নাম, ফোন বা ইমেইল দিয়ে খুঁজুন..."
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-clay-500"
          />
        </div>

        {/* Filters */}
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
          <button
            onClick={() => setStatusFilter('collected')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold border transition shrink-0 ${statusFilter === 'collected' ? 'bg-indigo-500 text-white border-transparent' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'}`}
          >
            সংগৃহীত
          </button>
        </div>
      </div>

      {/* Banks List Grid */}
      <div className="space-y-4 text-left">
        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
          <PiggyBank className="w-5 h-5 text-clay-500" />
          ব্যবস্থাপনাধীন দাতাদের ব্যাংক তালিকা
        </h2>

        {filteredBanks.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-200 rounded-2xl py-16 text-center text-slate-400 text-sm">
            খোঁজ করা ব্যাংক পাওয়া যায়নি।
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredBanks.map((bank) => (
              <div
                key={bank._id}
                className={`bg-white rounded-2xl p-6 shadow-sm border border-slate-100 transition-all duration-200 flex flex-col justify-between relative overflow-hidden ${bank.isOverdue ? 'ring-2 ring-rose-500/20 border-rose-200' : ''}`}
              >
                {/* Overdue Badge */}
                {bank.isOverdue && (
                  <div className="absolute top-0 right-0 bg-rose-500 text-white text-[10px] px-2.5 py-1 rounded-bl-xl font-bold flex items-center gap-1">
                    <ShieldAlert className="w-3 h-3" /> ৪+ মাস পার
                  </div>
                )}
                {bank.status === 'collected' && !bank.isOverdue && (
                  <div className="absolute top-0 right-0 bg-emerald-500 text-white text-[10px] px-2.5 py-1 rounded-bl-xl font-bold flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" /> সংগৃহীত
                  </div>
                )}

                <div className="space-y-3">
                  <div>
                    <h3 className="font-extrabold text-slate-800 text-lg leading-tight">{bank.ownerName}</h3>
                    <p className="text-xs text-slate-400 font-medium mt-1">যোগাযোগ: {bank.ownerPhone}</p>
                  </div>

                  <div className="text-xs text-slate-500 space-y-1.5 pt-2 border-t border-slate-50">
                    <p className="flex items-center gap-1 text-slate-400">
                      <span>ইমেইল:</span>
                      <span className="text-slate-600 font-medium">{bank.ownerEmail}</span>
                    </p>
                    <p className="flex items-center gap-1 text-slate-400">
                      <span>বিতরণের তারিখ:</span>
                      <span className="text-slate-600 font-semibold">{bnDate(bank.assignedDate)}</span>
                    </p>
                    <p className="flex items-center gap-1 text-slate-400">
                      <span>সর্বশেষ সংগ্রহ:</span>
                      <span className="text-slate-600 font-semibold">{bnDate(bank.lastCollectionDate)}</span>
                    </p>
                  </div>
                </div>

                <div className="pt-5 mt-4 border-t border-slate-50 flex gap-2">
                  <a
                    href={`tel:${bank.ownerPhone}`}
                    className="p-3 bg-slate-50 hover:bg-slate-100 active:bg-slate-200 border border-slate-200 rounded-xl text-slate-600 transition flex items-center justify-center shrink-0"
                    title="কল করুন"
                  >
                    <Phone className="w-4 h-4 text-clay-500" />
                  </a>

                  <Link
                    to={`/banks/${bank._id}/collect`}
                    className="flex-1 py-2.5 px-4 bg-clay-500 hover:bg-clay-600 active:bg-clay-700 text-white font-bold rounded-xl text-xs transition flex items-center justify-center gap-1 shadow-sm hover:shadow"
                  >
                    টাকা সংগ্রহ
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
