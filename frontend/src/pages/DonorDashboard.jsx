import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { dashboardAPI } from '../services/api.js';
import { useSocket } from '../context/SocketContext.jsx';
import { PiggyBank, Calendar, Coins, UserPlus, Phone, Edit3, ChevronDown, ChevronUp, Clock, AlertTriangle, ArrowUpRight, CheckCircle2, XCircle, AlertCircle, PlusCircle } from 'lucide-react';

const STATUS_BADGES = {
  pending_tl_approval: { label: 'টিম লিডার অনুমোদনের অপেক্ষায়', bg: 'bg-amber-50 text-amber-800 border-amber-200', icon: Clock },
  rejected_by_tl: { label: 'প্রত্যাখ্যাত', bg: 'bg-rose-50 text-rose-800 border-rose-200', icon: XCircle },
  approved_by_tl: { label: 'টিম লিডার অনুমোদিত (কাস্টডিতে)', bg: 'bg-blue-50 text-blue-800 border-blue-200', icon: CheckCircle2 },
  pending_admin_settlement: { label: 'অ্যাডমিন নিষ্পত্তির অপেক্ষায়', bg: 'bg-indigo-50 text-indigo-800 border-indigo-200', icon: Clock },
  settled_with_admin: { label: 'নিষ্পত্তি সম্পন্ন', bg: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: CheckCircle2 },
};

export default function DonorDashboard() {
  const { socket } = useSocket();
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

    // 60s periodic fallback
    const interval = setInterval(fetchDashboardData, 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!socket) return;

    const events = [
      'collection:approved',
      'collection:rejected',
      'collection:settled',
      'collection:request_created',
      'collection:request_updated',
    ];

    events.forEach(evt => {
      socket.on(evt, fetchDashboardData);
    });

    return () => {
      events.forEach(evt => {
        socket.off(evt, fetchDashboardData);
      });
    };
  }, [socket]);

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
    <div className="space-y-8 text-left">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-clay-500 to-clay-600 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-clay-500/10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 relative overflow-hidden">
        <div className="space-y-2 z-10">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">দাতা ড্যাশবোর্ড</h1>
          <p className="text-clay-100 text-sm max-w-md">আপনার ব্যক্তিগত মাটির ব্যাংক ও রেফার করা ব্যাংকের তথ্য এবং সংগ্রহ অনুরোধের অবস্থা এখানে দেখতে পাবেন।</p>
        </div>

        <div className="flex flex-wrap gap-3 z-10">
          <Link
            to="/banks/new"
            className="px-5 py-3 bg-white text-clay-700 hover:bg-clay-50 font-bold rounded-2xl text-sm shadow-md transition flex items-center gap-1.5 shrink-0"
          >
            <UserPlus className="w-4.5 h-4.5" />
            নতুন ব্যাংক রেফার করুন
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">সর্বমোট জমা (অনুমোদিত)</span>
          <span className="text-2xl sm:text-3xl font-extrabold text-slate-800 mt-2">৳{stats.totalCollected.toLocaleString('bn-BD')}</span>
          <span className="text-[10px] text-slate-400 mt-1">টিম লিডার বা অ্যাডমিন কর্তৃক অনুমোদিত মোট জমা</span>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">পেন্ডিং অনুরোধ</span>
          <span className="text-2xl sm:text-3xl font-extrabold text-amber-600 mt-2">{stats.pendingRequests || 0} টি</span>
          <span className="text-[10px] text-slate-400 mt-1">টিম লিডার অনুমোদনের অপেক্ষায়</span>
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

      {/* Personal Banks Section with Submit Request Button */}
      {personalBanks && personalBanks.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <PiggyBank className="w-5 h-5 text-clay-500" /> আপনার মাটির ব্যাংকসমূহ
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {personalBanks.map(b => (
              <div key={b._id} className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-3">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-xs font-mono font-bold text-clay-600 px-2 py-0.5 bg-clay-50 rounded border border-clay-200">
                      {b.bankCode || 'কোড নেই'}
                    </span>
                    <h3 className="font-bold text-slate-800 text-base mt-1">{b.ownerName}</h3>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${b.status === 'active' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-600'}`}>
                    {b.status === 'active' ? 'সচল' : b.status === 'collected' ? 'সংগৃহীত' : 'ওভারডিউ'}
                  </span>
                </div>
                <div className="text-xs text-slate-500 space-y-1">
                  <p>বিতরণের তারিখ: {bnDate(b.assignedDate)}</p>
                  <p>টিম লিডার: {b.managedByTeamLeader?.name || 'অ্যাসাইনড'}</p>
                </div>
                {b.status === 'active' && (
                  <Link
                    to={`/banks/${b._id}/collect`}
                    className="w-full py-2.5 bg-clay-500 hover:bg-clay-600 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition shadow"
                  >
                    <PlusCircle className="w-4 h-4" /> টাকা গণক ও জমা অনুরোধ পাঠান
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Grid: Collections & Referrals */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left: Collections History (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Coins className="w-5 h-5 text-clay-500" />
              <h2 className="text-lg font-bold text-slate-800">সংগ্রহ অনুরোধ ও জমা ইতিহাস</h2>
            </div>
          </div>

          {collections.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-200 rounded-2xl py-12 text-center text-slate-400 text-sm">
              এখনো কোনো সংগ্রহ অনুরোধ বা জমা তথ্য নেই।
            </div>
          ) : (
            <div className="space-y-3">
              {collections.map((col) => {
                const isExpanded = expandedCollection === col._id;
                const badge = STATUS_BADGES[col.status] || STATUS_BADGES.pending_tl_approval;
                const BadgeIcon = badge.icon;

                return (
                  <div key={col._id} className="bg-white border border-slate-100 rounded-2xl shadow-sm overflow-hidden transition-all duration-200">
                    <div
                      onClick={() => toggleCollection(col._id)}
                      className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 transition"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-slate-50 text-slate-600 flex items-center justify-center border border-slate-100 shrink-0">
                          <Calendar className="w-5 h-5" />
                        </div>
                        <div className="text-left">
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-slate-700 text-sm sm:text-base">সংগ্রহ তারিখ: {bnDate(col.collectionDate)}</p>
                            {col.bankCode && (
                              <span className="text-[10px] font-mono px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded">
                                {col.bankCode}
                              </span>
                            )}
                          </div>
                          <span className={`inline-flex items-center gap-1 mt-1 text-[11px] font-bold px-2 py-0.5 rounded-full border ${badge.bg}`}>
                            <BadgeIcon className="w-3 h-3" />
                            {badge.label}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-50">
                        <div className="text-right">
                          <p className="font-extrabold text-clay-500 text-base sm:text-lg">৳{col.grandTotal}</p>
                          {col.mrNumber && (
                            <span className="text-[10px] bg-emerald-50 text-emerald-700 font-mono border border-emerald-200 px-2 py-0.5 rounded font-bold block mt-0.5">
                              MR: {col.mrNumber}
                            </span>
                          )}
                        </div>
                        {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                      </div>
                    </div>

                    {/* Phase 2: Live Countdown & Deadline Banner */}
                    {col.status !== 'settled_with_admin' && col.donorSettlementDeadline && (
                      <div className="px-5 pb-3">
                        {(() => {
                          const deadline = new Date(col.donorSettlementDeadline);
                          const now = new Date();
                          const diffMs = deadline - now;
                          const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
                          const diffDays = Math.floor(diffHours / 24);
                          const remHours = diffHours % 24;

                          if (diffMs <= 0) {
                            return (
                              <div className="p-3 bg-rose-500 text-white rounded-xl text-xs flex items-center justify-between shadow-sm">
                                <div className="flex items-center gap-2 font-bold">
                                  <AlertCircle className="w-4 h-4 shrink-0" />
                                  <span>নিষ্পত্তির সময়সীমা (১০ দিন) শেষ হয়েছে!</span>
                                </div>
                                {col.bankId?.managedByTeamLeader?.phone && (
                                  <a
                                    href={`tel:${col.bankId.managedByTeamLeader.phone}`}
                                    className="px-3 py-1.5 bg-white text-rose-700 font-extrabold rounded-lg text-xs hover:bg-rose-50 transition flex items-center gap-1 shadow"
                                  >
                                    <Phone className="w-3.5 h-3.5" /> টিম লিডারকে কল করুন
                                  </a>
                                )}
                              </div>
                            );
                          }

                          let colorClass = 'bg-emerald-50 text-emerald-800 border-emerald-200';
                          if (diffDays < 2) {
                            colorClass = 'bg-rose-50 text-rose-800 border-rose-200';
                          } else if (diffDays <= 5) {
                            colorClass = 'bg-amber-50 text-amber-800 border-amber-200';
                          }

                          return (
                            <div className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between ${colorClass}`}>
                              <span className="flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5" />
                                <span>নিষ্পত্তির বাকী সময়: <strong>{diffDays} দিন {remHours} ঘণ্টা</strong></span>
                              </span>
                              <span className="text-[10px] opacity-75">শেষ সময: {bnDate(col.donorSettlementDeadline)}</span>
                            </div>
                          );
                        })()}
                      </div>
                    )}

                    {/* Rejection notice banner if rejected */}
                    {col.status === 'rejected_by_tl' && col.tlRejectionReason && (
                      <div className="mx-5 mb-3 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold">টিম লিডারের প্রত্যাখ্যানে কারণ:</span> {col.tlRejectionReason}
                          <p className="mt-1 text-[11px] text-rose-700">অনুগ্রহ করে টাকা পুনরাবৃত্তি গণনা করে সঠিক তথ্য নিয়ে পুনরায় অনুরোধ জমা দিন।</p>
                        </div>
                      </div>
                    )}

                    {isExpanded && (
                      <div className="px-5 pb-5 pt-3 border-t border-slate-50 bg-slate-50/50 text-sm text-slate-600">
                        <h4 className="font-bold text-slate-700 mb-3 text-xs uppercase tracking-wider">টাকার নোট ও কয়েনের বিবরণ:</h4>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {Object.entries(col.denominations).map(([key, value]) => {
                            if (!value || value.count === 0) return null;
                            const labels = {
                              coin: 'কয়েন', tk5: '৳৫', tk10: '৳১০', tk20: '৳২০',
                              tk50: '৳৫০', tk100: '৳১০০', tk500: '৳৫০০', tk1000: '৳১০০০',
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
            <h2 className="text-lg font-bold text-slate-800">রেফার করা ব্যাংকসমূহ ({referredBanks.length})</h2>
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
                      <div>
                        <span className="text-[10px] font-mono font-bold text-clay-600 bg-clay-50 px-1.5 py-0.5 rounded border border-clay-200">
                          {bank.bankCode || 'কোড নেই'}
                        </span>
                        <h3 className="font-bold text-slate-800 text-base mt-0.5">{bank.ownerName}</h3>
                      </div>
                      <Link to={`/banks/${bank._id}`} className="text-xs text-clay-500 hover:text-clay-600 font-semibold flex items-center gap-0.5">
                        <Edit3 className="w-3 h-3" /> সম্পাদনা
                      </Link>
                    </div>

                    <div className="text-xs text-slate-500 space-y-1">
                      <p>ফোন নম্বর: {bank.ownerPhone}</p>
                      <p>বিতরণ: {bnDate(bank.assignedDate)}</p>
                      <p>টিম লিডার: {bank.managedByTeamLeader?.name || 'অ্যাসাইন করা নেই'}</p>
                    </div>

                    <div className="pt-2 border-t border-slate-50 flex gap-2">
                      <Link
                        to={`/banks/${bank._id}/collect`}
                        className="flex-1 py-2 px-3 bg-clay-500 hover:bg-clay-600 text-white rounded-xl text-xs font-bold text-center transition flex items-center justify-center gap-1"
                      >
                        <PlusCircle className="w-3.5 h-3.5" /> জমা অনুরোধ
                      </Link>
                      <a
                        href={`tel:${bank.ownerPhone}`}
                        className="py-2 px-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 transition flex items-center justify-center gap-1"
                      >
                        <Phone className="w-3.5 h-3.5 text-clay-500" /> কল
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
