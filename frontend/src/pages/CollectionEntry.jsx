import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { bankAPI, collectionAPI } from '../services/api.js';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Coins, AlertCircle, CheckCircle2, ChevronRight, Edit3 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const DENOMINATIONS_META = [
  { key: 'coin', labelKey: 'entry.coin', val: 1 },
  { key: 'tk5', labelKey: 'entry.notes5', labelDefault: '৳5 Note', val: 5 },
  { key: 'tk10', labelKey: 'entry.notes10', labelDefault: '৳10 Note', val: 10 },
  { key: 'tk20', labelKey: 'entry.notes20', labelDefault: '৳20 Note', val: 20 },
  { key: 'tk50', labelKey: 'entry.notes50', labelDefault: '৳50 Note', val: 50 },
  { key: 'tk100', labelKey: 'entry.notes100', val: 100 },
  { key: 'tk500', labelKey: 'entry.notes500', val: 500 },
  { key: 'tk1000', labelKey: 'entry.notes1000', val: 1000 },
];

export default function CollectionEntry() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  const [bank, setBank] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Edit mode: if a pending request already exists for this bank
  const [editMode, setEditMode] = useState(false);
  const [existingCollectionId, setExistingCollectionId] = useState(null);

  // Form inputs
  const [counts, setCounts] = useState({
    coin: 0, tk5: 0, tk10: 0, tk20: 0, tk50: 0, tk100: 0, tk500: 0, tk1000: 0
  });
  const [tornNoteAmount, setTornNoteAmount] = useState(0);
  const [invalidNoteAmount, setInvalidNoteAmount] = useState(0);

  useEffect(() => {
    const fetchBankAndCheck = async () => {
      try {
        const bankData = await bankAPI.get(id);
        setBank(bankData);

        if (bankData.status === 'collected') {
          setError(i18n.language === 'bn' ? 'এই ব্যাংকটি ইতিমধ্যে টিম লিডার দ্বারা অনুমোদিত ও সংগ্রহ করা হয়েছে।' : 'This bank is already collected and approved by Team Leader.');
          setLoading(false);
          return;
        }

        // Check if there's already a pending collection for this bank
        const collections = await bankAPI.getCollections(id);
        const pendingCollection = collections.find(c => c.status === 'pending_tl_approval');

        if (pendingCollection) {
          // Switch to edit mode — load existing data
          setEditMode(true);
          setExistingCollectionId(pendingCollection._id);

          const dens = pendingCollection.denominations || {};
          const newCounts = { coin: 0, tk5: 0, tk10: 0, tk20: 0, tk50: 0, tk100: 0, tk500: 0, tk1000: 0 };
          DENOMINATIONS_META.forEach(d => {
            newCounts[d.key] = dens[d.key]?.count || 0;
          });
          setCounts(newCounts);
          setTornNoteAmount(pendingCollection.tornNoteAmount || 0);
          setInvalidNoteAmount(pendingCollection.invalidNoteAmount || 0);

          try {
            await collectionAPI.startEdit(pendingCollection._id);
          } catch (editErr) {
            console.warn('Could not set editing flag:', editErr);
          }
        }
      } catch (err) {
        setError(t('common.error'));
      } finally {
        setLoading(false);
      }
    };
    fetchBankAndCheck();
  }, [id]);

  const adjustCount = (key, delta) => {
    setCounts((prev) => ({
      ...prev,
      [key]: Math.max(0, prev[key] + delta),
    }));
  };

  const getGrandTotal = () => {
    const sumDenoms = DENOMINATIONS_META.reduce((acc, curr) => {
      return acc + (counts[curr.key] * curr.val);
    }, 0);
    return sumDenoms + Number(tornNoteAmount) + Number(invalidNoteAmount);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    const denominations = {};
    DENOMINATIONS_META.forEach((d) => {
      denominations[d.key] = {
        count: counts[d.key],
        total: counts[d.key] * d.val,
      };
    });

    try {
      if (editMode && existingCollectionId) {
        await collectionAPI.update(existingCollectionId, {
          denominations,
          tornNoteAmount: Number(tornNoteAmount),
          invalidNoteAmount: Number(invalidNoteAmount),
        });
      } else {
        const collectionData = {
          bankId: id,
          denominations,
          tornNoteAmount: Number(tornNoteAmount),
          invalidNoteAmount: Number(invalidNoteAmount),
        };
        await collectionAPI.submitRequest(collectionData);
      }

      setSuccess(true);
      setTimeout(() => {
        navigate(-1);
      }, 2000);
    } catch (err) {
      setError(err.message || t('common.error'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-20">
        <div className="w-10 h-10 border-4 border-clay-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const grandTotal = getGrandTotal();
  const formatNumber = (num) => {
    if (num === undefined || num === null) return '0';
    const locale = i18n.language === 'bn' ? 'bn-BD' : 'en-US';
    return num.toLocaleString(locale);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 text-left relative pb-12">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition"
      >
        <ArrowLeft className="w-4 h-4" /> {i18n.language === 'bn' ? 'ফিরে যান' : 'Go Back'}
      </button>

      {/* Success Modal */}
      <AnimatePresence>
        {success && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl max-w-sm w-full text-center space-y-4 shadow-2xl border border-slate-100 dark:border-slate-800">
              <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto shadow-md">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100">
                {editMode ? (i18n.language === 'bn' ? 'অনুরোধ আপডেট হয়েছে!' : 'Request Updated!') : (i18n.language === 'bn' ? 'সংগ্রহ অনুরোধ জমা হয়েছে!' : 'Collection Request Submitted!')}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                ৳{formatNumber(grandTotal)} {i18n.language === 'bn' ? 'টাকার সংগ্রহ অনুরোধ পাঠানো হয়েছে।' : 'collection request processed.'}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex justify-between items-start pb-4 border-b border-slate-50 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">
                {editMode ? (i18n.language === 'bn' ? 'অনুরোধ সম্পাদনা করুন' : 'Edit Request') : t('entry.title')}
              </h2>
              {editMode && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-2 py-0.5 rounded-full">
                  <Edit3 className="w-3 h-3" /> Edit Mode
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
              {t('entry.subtitle')} <span className="font-semibold text-slate-700 dark:text-slate-300">{bank?.bankCode}</span> ({bank?.ownerName})
            </p>
          </div>

          {/* Live Total Indicator */}
          <div className="bg-clay-50 dark:bg-clay-950/50 border border-clay-100 dark:border-clay-900 text-clay-700 dark:text-clay-300 rounded-2xl px-4 py-2 text-right shrink-0">
            <span className="text-[10px] font-semibold uppercase block tracking-wider">{t('entry.grandTotal')}</span>
            <span className="text-xl font-extrabold">৳{formatNumber(grandTotal)}</span>
          </div>
        </div>

        {error && (
          <div className="p-3.5 bg-rose-50 dark:bg-rose-950/40 border-l-4 border-rose-500 text-rose-800 dark:text-rose-300 rounded-lg text-sm flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-3">
            {DENOMINATIONS_META.map((denom) => {
              const countVal = counts[denom.key] || 0;
              const totalVal = countVal * denom.val;
              const denomLabel = t(denom.labelKey) || denom.labelDefault || denom.key;
              return (
                <div
                  key={denom.key}
                  className="flex items-center justify-between p-3 rounded-xl border bg-slate-50/50 dark:bg-slate-800/50 border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700 transition-all duration-150"
                >
                  <div className="text-left">
                    <span className="font-bold text-slate-700 dark:text-slate-200 text-sm sm:text-base">{denomLabel}</span>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 block mt-0.5">Value: ৳{denom.val}</span>
                  </div>

                  <div className="flex items-center gap-4">
                    {/* Steppers */}
                    <div className="flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden shrink-0">
                      <button
                        type="button"
                        onClick={() => adjustCount(denom.key, -1)}
                        className="w-10 h-9 flex items-center justify-center font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 border-r border-slate-200 dark:border-slate-700 transition"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        min="0"
                        value={countVal}
                        onChange={(e) => {
                          const val = e.target.value === '' ? 0 : parseInt(e.target.value, 10);
                          setCounts((prev) => ({ ...prev, [denom.key]: Math.max(0, isNaN(val) ? 0 : val) }));
                        }}
                        className="w-14 h-9 text-center font-bold text-slate-800 dark:text-slate-100 text-sm bg-transparent outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                      <button
                        type="button"
                        onClick={() => adjustCount(denom.key, 1)}
                        className="w-10 h-9 flex items-center justify-center font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 border-l border-slate-200 dark:border-slate-700 transition"
                      >
                        +
                      </button>
                    </div>

                    {/* Total */}
                    <div className="w-20 text-right font-extrabold text-slate-800 dark:text-slate-100 text-sm sm:text-base shrink-0">
                      ৳{formatNumber(totalVal)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Torn & Invalid Fields */}
          <div className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">{t('entry.tornNote')}</label>
              <input
                type="number"
                min="0"
                value={tornNoteAmount}
                onChange={(e) => setTornNoteAmount(Math.max(0, Number(e.target.value)))}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-clay-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">{t('entry.invalidNote')}</label>
              <input
                type="number"
                min="0"
                value={invalidNoteAmount}
                onChange={(e) => setInvalidNoteAmount(Math.max(0, Number(e.target.value)))}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-clay-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || grandTotal === 0 || bank?.status === 'collected'}
            className={`w-full py-3.5 px-4 text-white font-bold rounded-xl text-sm shadow-md hover:shadow-lg transition-all duration-150 flex items-center justify-center gap-1.5 disabled:opacity-50 ${
              editMode
                ? 'bg-amber-500 hover:bg-amber-600 active:bg-amber-700'
                : 'bg-clay-500 hover:bg-clay-600 active:bg-clay-700'
            }`}
          >
            {editMode ? t('entry.saveEdit') : t('entry.submit')}
            <ChevronRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
