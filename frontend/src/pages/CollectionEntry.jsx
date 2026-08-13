import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { bankAPI, collectionAPI } from '../services/api.js';
import { ArrowLeft, Coins, AlertCircle, CheckCircle2, ChevronRight, Edit3 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const DENOMINATIONS_META = [
  { key: 'coin', label: 'কয়েন (Coins)', val: 1 },
  { key: 'tk5', label: '৳৫ নোট', val: 5 },
  { key: 'tk10', label: '৳১০ নোট', val: 10 },
  { key: 'tk20', label: '৳২০ নোট', val: 20 },
  { key: 'tk50', label: '৳৫০ নোট', val: 50 },
  { key: 'tk100', label: '৳১০০ নোট', val: 100 },
  { key: 'tk500', label: '৳৫০০ নোট', val: 500 },
  { key: 'tk1000', label: '৳১০০০ নোট', val: 1000 },
];

export default function CollectionEntry() {
  const { id } = useParams();
  const navigate = useNavigate();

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
          setError('এই ব্যাংকটি ইতিমধ্যে টিম লিডার দ্বারা অনুমোদিত ও সংগ্রহ করা হয়েছে। এই ব্যাংকে আর কোনো তথ্য পরিবর্তন বা নতুন অনুরোধ জমা দেওয়া সম্ভব নয়।');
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

          // Pre-fill the form with existing denominations
          const dens = pendingCollection.denominations || {};
          const newCounts = { coin: 0, tk5: 0, tk10: 0, tk20: 0, tk50: 0, tk100: 0, tk500: 0, tk1000: 0 };
          DENOMINATIONS_META.forEach(d => {
            newCounts[d.key] = dens[d.key]?.count || 0;
          });
          setCounts(newCounts);
          setTornNoteAmount(pendingCollection.tornNoteAmount || 0);
          setInvalidNoteAmount(pendingCollection.invalidNoteAmount || 0);

          // Notify backend that donor is editing
          try {
            await collectionAPI.startEdit(pendingCollection._id);
          } catch (editErr) {
            // Non-fatal — TL just won't see the editing flag immediately
            console.warn('Could not set editing flag:', editErr);
          }
        }
      } catch (err) {
        setError('ব্যাংক বিবরণ লোড করা সম্ভব হয়নি।');
      } finally {
        setLoading(false);
      }
    };
    fetchBankAndCheck();

    // Cleanup: if the user navigates away while editing, cancel the editing flag
    return () => {
      // We can't await in cleanup, so fire-and-forget
      if (existingCollectionId) {
        // The update endpoint will clear isBeingEdited, but if user navigates away
        // without saving, we should cancel editing. We'll handle this via a 
        // beforeunload or leave it for the TL to see the live status.
      }
    };
  }, [id]);

  // Stepper increment/decrement
  const adjustCount = (key, delta) => {
    setCounts((prev) => ({
      ...prev,
      [key]: Math.max(0, prev[key] + delta),
    }));
  };

  // Grand total live calculation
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
        // UPDATE existing pending request
        await collectionAPI.update(existingCollectionId, {
          denominations,
          tornNoteAmount: Number(tornNoteAmount),
          invalidNoteAmount: Number(invalidNoteAmount),
        });
      } else {
        // CREATE new request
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
      setError(err.message || 'সংগ্রহ অনুরোধ জমা দিতে সমস্যা হয়েছে।');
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

  return (
    <div className="max-w-2xl mx-auto space-y-6 text-left relative">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 transition"
      >
        <ArrowLeft className="w-4 h-4" /> ফিরে যান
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
            <div className="bg-white p-8 rounded-3xl max-w-sm w-full text-center space-y-4 shadow-2xl">
              <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-md">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <h3 className="text-xl font-bold text-slate-800">
                {editMode ? 'অনুরোধ আপডেট হয়েছে!' : 'সংগ্রহ অনুরোধ জমা হয়েছে!'}
              </h3>
              <p className="text-xs text-slate-500">
                ৳{grandTotal} টাকার সংগ্রহ অনুরোধ {editMode ? 'আপডেট করা হয়েছে।' : 'টিম লিডারের কাছে পাঠানো হয়েছে।'}
              </p>
              <div className="w-full bg-slate-50 rounded-xl p-3 border text-xs text-slate-600">
                ব্যাংক কোড: <span className="font-bold">{bank?.bankCode || bank?.ownerName}</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex justify-between items-start pb-4 border-b border-slate-50">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-slate-800">
                {editMode ? 'অনুরোধ সম্পাদনা করুন' : 'টাকা গণনা ও জমা অনুরোধ'}
              </h2>
              {editMode && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                  <Edit3 className="w-3 h-3" /> সম্পাদনা মোড
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              ব্যাংক কোড: <span className="font-semibold text-slate-700">{bank?.bankCode}</span> ({bank?.ownerName})
            </p>
            {editMode && (
              <p className="text-xs text-amber-600 mt-1">
                ⚠ এই ব্যাংকের একটি পেন্ডিং অনুরোধ আছে। আপনি সেটি সম্পাদনা করছেন।
              </p>
            )}
          </div>

          {/* Live Total Indicator */}
          <div className="bg-clay-50 border border-clay-100 text-clay-700 rounded-2xl px-4 py-2 text-right shrink-0">
            <span className="text-[10px] font-semibold uppercase block tracking-wider">মোট গণনা</span>
            <span className="text-xl font-extrabold">৳{grandTotal.toLocaleString('bn-BD')}</span>
          </div>
        </div>

        {error && (
          <div className="p-3.5 bg-rose-50 border-l-4 border-rose-500 text-rose-800 rounded-lg text-sm flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-3">
            {DENOMINATIONS_META.map((denom) => {
              const countVal = counts[denom.key] || 0;
              const totalVal = countVal * denom.val;
              return (
                <div
                  key={denom.key}
                  className="flex items-center justify-between p-3 rounded-xl border bg-slate-50/50 border-slate-100 hover:border-slate-200 transition-all duration-150"
                >
                  <div className="text-left">
                    <span className="font-bold text-slate-700 text-sm sm:text-base">{denom.label}</span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">মান: ৳{denom.val}</span>
                  </div>

                  <div className="flex items-center gap-4">
                    {/* Steppers */}
                    <div className="flex items-center bg-white border border-slate-200 rounded-lg overflow-hidden shrink-0">
                      <button
                        type="button"
                        onClick={() => adjustCount(denom.key, -1)}
                        className="w-10 h-9 flex items-center justify-center font-bold text-slate-600 hover:bg-slate-50 border-r border-slate-150 transition"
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
                        className="w-14 h-9 text-center font-bold text-slate-800 text-sm bg-transparent outline-none focus:bg-clay-50 transition [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                      <button
                        type="button"
                        onClick={() => adjustCount(denom.key, 1)}
                        className="w-10 h-9 flex items-center justify-center font-bold text-slate-600 hover:bg-slate-50 border-l border-slate-150 transition"
                      >
                        +
                      </button>
                    </div>

                    {/* Total */}
                    <div className="w-20 text-right font-extrabold text-slate-800 text-sm sm:text-base shrink-0">
                      ৳{totalVal.toLocaleString('bn-BD')}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Torn & Invalid Fields */}
          <div className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-100">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">ছেঁড়া/ফাঁটা টাকার পরিমাণ (৳)</label>
              <input
                type="number"
                min="0"
                value={tornNoteAmount}
                onChange={(e) => setTornNoteAmount(Math.max(0, Number(e.target.value)))}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-clay-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">বাতিল নোটের পরিমাণ (৳)</label>
              <input
                type="number"
                min="0"
                value={invalidNoteAmount}
                onChange={(e) => setInvalidNoteAmount(Math.max(0, Number(e.target.value)))}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-clay-500"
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
            {submitting
              ? (editMode ? 'আপডেট হচ্ছে...' : 'অনুরোধ জমা হচ্ছে...')
              : (editMode ? 'আপডেট করে টিম লিডারের কাছে পাঠান' : 'টিম লিডারের কাছে জমা অনুরোধ পাঠান')
            }
            <ChevronRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
