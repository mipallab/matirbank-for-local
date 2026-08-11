import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { dashboardAPI, bankAPI } from '../services/api.js';
import { PiggyBank, Calendar, Coins, UserPlus, Phone, Edit3, ChevronDown, ChevronUp, Clock, AlertTriangle, ArrowUpRight } from 'lucide-react';

export default function DonorDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedCollection, setExpandedCollection] = useState(null);

  const fetchDashboardData = async () => {
    try {
      const result = await dashboardAPI.getDonor();
      setData(result);
    } catch (err) {
      setError('ড্যাশবোর্ড তথ্য লোড করা সম্ভব হয়নি।');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const toggleCollection = (id) => {
    if (expandedCollection === id) setExpandedCollection(null);
    else setExpandedCollection(id);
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

  const { personalBanks, collections, referredBanks, stats } = data;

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
      <div className="bg-gradient-to-r from-clay-500 to-clay-600 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-clay-500/10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 relative overflow-hidden">
        {/* Decorative shapes */}
        <div className="absolute right-0 bottom-0 w-48 h-48 bg-white/5 rounded-full -mr-8 -mb-8"></div>
        
        <div className="space-y-2 z-10">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">দাতা ড্যাশবোর্ড</h1>
          <p className="text-clay-100 text-sm max-w-md">আপনার ব্যক্তিগত মাটির ব্যাংকের তথ্য ও রেফার করা ব্যাংকের হিসাব এখানে দেখা যাবে।</p>
        </div>

        <Link
          to="/banks/new"
          className="px-5 py-3 bg-white text-clay-700 hover:bg-clay-50 active:bg-clay-100 font-bold rounded-2xl text-sm shadow-md hover:shadow-lg transition-all duration-150 flex items-center gap-1.5 z-10 shrink-0"
        >
          <UserPlus className="w-4.5 h-4.5" />
          নতুন ব্যাংক রেফার করুন
        </Link>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">সর্বমোট দান</span>
          <span className="text-2xl sm:text-3xl font-extrabold text-slate-800 mt-2">৳{stats.totalCollected.toLocaleString('bn-BD')}</span>
          <span className="text-[10px] text-slate-400 mt-1">সব ব্যাংক মিলিয়ে মোট জমা</span>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">সর্বশেষ সংগ্রহ</span>
          <span className="text-lg sm:text-xl font-bold text-slate-800 mt-2 truncate">
            {stats.lastCollectionDate ? bnDate(stats.lastCollectionDate) : 'তথ্য নেই'}
          </span>
          <span className="text-[10px] text-slate-400 mt-1">সর্বশেষ ব্যাংক ভাঙার তারিখ</span>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">সক্রিয় ব্যাংক</span>
          <span className="text-2xl sm:text-3xl font-extrabold text-clay-500 mt-2">{stats.activeBanksCount} টি</span>
          <span className="text-[10px] text-slate-400 mt-1">বর্তমানে আপনার কাছে সচল</span>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">রেফার করা ব্যাংক</span>
          <span className="text-2xl sm:text-3xl font-extrabold text-slate-800 mt-2">{stats.referredCount} টি</span>
          <span className="text-[10px] text-slate-400 mt-1">আপনার মাধ্যমে যুক্ত ব্যাংক</span>
        </div>
      </div>

      {/* Main Grid: Bank History & Referrals */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left: Collections History (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <PiggyBank className="w-5 h-5 text-clay-500" />
            <h2 className="text-lg font-bold text-slate-800">সংগ্রহের ইতিহাস (ব্যাংক ভাঙার রেকর্ড)</h2>
          </div>

          {collections.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-200 rounded-2xl py-12 text-center text-slate-400 text-sm">
              এখনো কোনো সংগ্রহের তথ্য নেই।
            </div>
          ) : (
            <div className="space-y-3">
              {collections.map((col) => {
                const isExpanded = expandedCollection === col._id;
                return (
                  <div key={col._id} className="bg-white border border-slate-100 rounded-2xl shadow-sm overflow-hidden transition-all duration-200">
                    <div
                      onClick={() => toggleCollection(col._id)}
                      className="p-5 flex items-center justify-between cursor-pointer hover:bg-slate-50 transition"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-slate-50 text-slate-600 flex items-center justify-center border border-slate-100">
                          <Calendar className="w-5 h-5" />
                        </div>
                        <div className="text-left">
                          <p className="font-bold text-slate-700 text-sm sm:text-base">সংগ্রহের তারিখ: {bnDate(col.collectionDate)}</p>
                          <p className="text-xs text-slate-400 mt-0.5">ব্যাংকের মালিক: {col.bankId?.ownerName || 'নিজের ব্যাংক'}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <p className="font-extrabold text-clay-500 text-base sm:text-lg">৳{col.grandTotal}</p>
                          {col.aiConfidence === 'high' && (
                            <span className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-100 px-2 py-0.5 rounded-full font-semibold">AI Verified</span>
                          )}
                        </div>
                        {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="px-5 pb-5 pt-3 border-t border-slate-50 bg-slate-50/50 text-sm text-slate-600">
                        <h4 className="font-bold text-slate-700 mb-3 text-xs uppercase tracking-wider">টাকার নোট ও কয়েনের বিবরণ:</h4>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {Object.entries(col.denominations).map(([key, value]) => {
                            if (value.count === 0) return null;
                            const labels = {
                              coin: 'কয়েন',
                              tk5: '৳৫',
                              tk10: '৳১০',
                              tk20: '৳২০',
                              tk50: '৳৫০',
                              tk100: '৳১০০',
                              tk500: '৳৫০০',
                              tk1000: '৳১০০০',
                            };
                            return (
                              <div key={key} className="bg-white p-2.5 rounded-xl border border-slate-100 flex flex-col justify-between">
                                <span className="text-xs text-slate-400 font-semibold">{labels[key]}</span>
                                <span className="font-bold text-slate-700 mt-1">{value.count}টি (৳{value.total})</span>
                              </div>
                            );
                          })}
                          {col.tornNoteAmount > 0 && (
                            <div className="bg-amber-50/50 p-2.5 rounded-xl border border-amber-100 flex flex-col justify-between col-span-2">
                              <span className="text-xs text-amber-700 font-semibold">ছেঁড়া টাকা</span>
                              <span className="font-bold text-amber-800 mt-1">৳{col.tornNoteAmount}</span>
                            </div>
                          )}
                          {col.invalidNoteAmount > 0 && (
                            <div className="bg-rose-50/50 p-2.5 rounded-xl border border-rose-100 flex flex-col justify-between col-span-2">
                              <span className="text-xs text-rose-700 font-semibold">বাতিল নোট</span>
                              <span className="font-bold text-rose-800 mt-1">৳{col.invalidNoteAmount}</span>
                            </div>
                          )}
                        </div>
                        {col.sourceImageUrl && (
                          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                            <span className="text-xs text-slate-400">উৎস ছবি:</span>
                            <a
                              href={col.sourceImageUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs font-semibold text-clay-500 hover:underline flex items-center gap-1"
                            >
                              ছবি দেখুন <ArrowUpRight className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Referred Banks (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <Coins className="w-5 h-5 text-clay-500" />
            <h2 className="text-lg font-bold text-slate-800">আপনার রেফার করা ব্যাংকসমূহ ({referredBanks.length})</h2>
          </div>

          {referredBanks.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-200 rounded-2xl py-12 text-center text-slate-400 text-sm">
              এখনো কোনো রেফার করা ব্যাংকের তথ্য নেই।
            </div>
          ) : (
            <div className="space-y-3">
              {referredBanks.map((bank) => (
                <div key={bank._id} className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 relative overflow-hidden">
                  
                  {bank.isOverdue && (
                    <div className="absolute top-0 right-0 bg-rose-500 text-white text-[9px] px-2 py-0.5 rounded-bl-lg font-bold flex items-center gap-0.5">
                      <AlertTriangle className="w-2.5 h-2.5" /> ৪ মাস পূর্ণ
                    </div>
                  )}

                  <div className="text-left space-y-2">
                    <div className="flex justify-between items-start">
                      <h3 className="font-bold text-slate-800 text-base">{bank.ownerName}</h3>
                      <Link to={`/banks/${bank._id}`} className="text-xs text-clay-500 hover:text-clay-600 font-semibold flex items-center gap-0.5">
                        <Edit3 className="w-3 h-3" /> সম্পাদনা
                      </Link>
                    </div>

                    <div className="text-xs text-slate-500 space-y-1">
                      <p>ফোন নম্বর: {bank.ownerPhone}</p>
                      <p>ইমেইল: {bank.ownerEmail}</p>
                      <p className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" /> 
                        বিতরণ: {bnDate(bank.assignedDate)}
                      </p>
                      <p>টিম লিডার: {bank.managedByTeamLeader?.name || 'অ্যাসাইন করা নেই'}</p>
                    </div>

                    <div className="pt-2 border-t border-slate-50 flex gap-2">
                      <a
                        href={`tel:${bank.ownerPhone}`}
                        className="flex-1 py-2 px-3 bg-slate-50 hover:bg-slate-100 active:bg-slate-200 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 transition flex items-center justify-center gap-1.5"
                      >
                        <Phone className="w-3.5 h-3.5 text-clay-500" />
                        ফোন কল করুন
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
