import React, { useState, useEffect } from 'react';
import { settlementAPI } from '../services/api.js';
import { useSocket } from '../context/SocketContext.jsx';
import { useTranslation } from 'react-i18next';
import { ShieldCheck, CheckCircle2, Clock, Calendar, Building2, User, Phone } from 'lucide-react';

export default function TeamLeaderSettlement() {
  const { socket } = useSocket();
  const { t, i18n } = useTranslation();
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchTLView = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await settlementAPI.getTeamLeaderView();
      setCollections(data.collections || []);
    } catch (err) {
      setError(err.message || t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTLView();

    // 60s periodic fallback
    const interval = setInterval(fetchTLView, 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!socket) return;

    const events = [
      'collection:handover_accepted',
      'collection:settled',
      'collection:approved',
    ];

    events.forEach(evt => {
      socket.on(evt, fetchTLView);
    });

    return () => {
      events.forEach(evt => {
        socket.off(evt, fetchTLView);
      });
    };
  }, [socket]);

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
    <div className="space-y-6 text-left max-w-5xl mx-auto pb-12">
      {/* Banner */}
      <div className="bg-gradient-to-r from-clay-600 to-clay-700 dark:from-slate-900 dark:to-slate-950 text-white p-6 sm:p-8 rounded-3xl shadow-lg border border-clay-500/20 dark:border-slate-800">
        <h1 className="text-2xl font-extrabold flex items-center gap-2">
          <ShieldCheck className="w-7 h-7 text-emerald-300" />
          {t('leader.custodyTab')} & {t('nav.settlement')}
        </h1>
        <p className="text-clay-100 dark:text-slate-400 text-sm mt-1">
          {i18n.language === 'bn' 
            ? 'আপনার পরিচালিত ব্যাংকসমূহের কালেকশন কাস্টডি, এডমিন জমা ও ফাইনাল মানি রিসিট (MR) নম্বর স্টেটাস এখানে দেখতে পাবেন।'
            : 'View collection custody, admin handovers, and final MR receipt statuses.'}
        </p>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-xl text-sm font-medium">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-slate-400 dark:text-slate-500">{t('common.loading')}</div>
      ) : collections.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl py-12 text-center text-slate-400 dark:text-slate-500 text-sm">
          {t('common.noData')}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
          {collections.map(col => {
            const isSettled = col.status === 'settled_with_admin';
            const isPendingAdmin = col.status === 'pending_admin_settlement';

            return (
              <div key={col._id} className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs bg-slate-100 dark:bg-slate-800 font-bold px-2 py-0.5 rounded text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      {col.bankCode || 'N/A'}
                    </span>
                    <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base">
                      {col.bankId?.ownerName || 'Unknown Donor'}
                    </h3>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-4 gap-y-1">
                    <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {col.bankId?.ownerPhone}</span>
                    <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> Approved: {formatDate(col.tlReviewedAt)}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-50 dark:border-slate-800">
                  <div className="text-right">
                    <span className="text-lg font-extrabold text-clay-600 dark:text-clay-400 block">৳{formatNumber(col.grandTotal)}</span>
                    {col.mrNumber ? (
                      <span className="text-[11px] bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-mono border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded font-bold block">
                        MR: {col.mrNumber}
                      </span>
                    ) : (
                      <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase inline-flex items-center gap-1 ${isPendingAdmin ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800' : 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'}`}>
                        <Clock className="w-3 h-3" />
                        {t('status.' + col.status)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
