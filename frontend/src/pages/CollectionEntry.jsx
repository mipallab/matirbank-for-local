import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { bankAPI, aiAPI } from '../services/api.js';
import { ArrowLeft, Coins, Upload, AlertCircle, Sparkles, CheckCircle2, ChevronRight, HelpCircle, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const DENOMINATIONS_META = [
  { key: 'coin', label: 'কয়েন (Coins)', val: 1 },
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

  // AI Loading states
  const [aiLoading, setAiLoading] = useState(false);
  const [aiConfidence, setAiConfidence] = useState('manual');
  const [sourceImageUrl, setSourceImageUrl] = useState(null);

  // Form inputs
  const [counts, setCounts] = useState({
    coin: 0, tk5: 0, tk10: 0, tk20: 0, tk50: 0, tk100: 0, tk500: 0, tk1000: 0
  });
  const [tornNoteAmount, setTornNoteAmount] = useState(0);
  const [invalidNoteAmount, setInvalidNoteAmount] = useState(0);

  useEffect(() => {
    const fetchBank = async () => {
      try {
        const data = await bankAPI.get(id);
        setBank(data);
      } catch (err) {
        setError('ব্যাংক বিবরণ লোড করা সম্ভব হয়নি।');
      } finally {
        setLoading(false);
      }
    };
    fetchBank();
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

  // Handle Photo AI parsing
  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setAiLoading(true);
    setError('');

    const formData = new FormData();
    formData.append('image', file);

    try {
      const response = await aiAPI.extractMoney(formData);
      
      // Update form values with AI predictions
      const newCounts = {};
      DENOMINATIONS_META.forEach((d) => {
        newCounts[d.key] = response.denominations[d.key]?.count || 0;
      });
      setCounts(newCounts);
      setTornNoteAmount(response.tornNoteAmount || 0);
      setInvalidNoteAmount(response.invalidNoteAmount || 0);
      setAiConfidence(response.confidence || 'low');
      setSourceImageUrl(response.imageUrl);
    } catch (err) {
      setError('AI ছবির তথ্য পার্স করতে ব্যর্থ হয়েছে। অনুগ্রহ করে ম্যানুয়ালি এন্ট্রি করুন।');
      setAiConfidence('manual');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    // Format denominations matching DB schema structure: count and total
    const denominations = {};
    DENOMINATIONS_META.forEach((d) => {
      denominations[d.key] = {
        count: counts[d.key],
        total: counts[d.key] * d.val,
      };
    });

    const collectionData = {
      denominations,
      tornNoteAmount: Number(tornNoteAmount),
      invalidNoteAmount: Number(invalidNoteAmount),
      sourceImageUrl,
      aiConfidence,
    };

    try {
      await bankAPI.addCollection(id, collectionData);
      setSuccess(true);
      setTimeout(() => {
        navigate('/');
      }, 2000);
    } catch (err) {
      setError(err.message || 'সংগ্রহ সংরক্ষণ করতে সমস্যা হয়েছে।');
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
  const showAmberAlert = aiConfidence === 'low' || aiConfidence === 'medium';

  return (
    <div className="max-w-4xl mx-auto space-y-6 text-left relative">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 transition"
      >
        <ArrowLeft className="w-4 h-4" /> ফিরে যান
      </button>

      {/* Success Animation */}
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
              <h3 className="text-xl font-bold text-slate-800">সংগ্রহ সম্পন্ন হয়েছে!</h3>
              <p className="text-xs text-slate-400">৳{grandTotal} টাকা সফলভাবে ডাটাবেজে সংরক্ষণ করা হয়েছে।</p>
              <div className="w-full bg-slate-50 rounded-xl p-3 border text-xs text-slate-500">
                ব্যাংক আইডি: {bank?.ownerName}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Side: Denomination Steppers (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-100 shadow-sm p-6 sm:p-8 space-y-6">
          <div className="flex justify-between items-start pb-4 border-b border-slate-50">
            <div>
              <h2 className="text-xl font-bold text-slate-800">টাকা গণক ক্যালকুলেটর</h2>
              <p className="text-xs text-slate-400 mt-0.5">দাতার নাম: <span className="font-semibold text-slate-700">{bank?.ownerName}</span></p>
            </div>
            
            {/* Live Total Indicator */}
            <div className="bg-clay-50 border border-clay-100 text-clay-700 rounded-2xl px-4 py-2 text-right shrink-0">
              <span className="text-[10px] font-semibold uppercase block tracking-wider">মোট সংগ্রহ</span>
              <span className="text-xl font-extrabold">৳{grandTotal.toLocaleString('bn-BD')}</span>
            </div>
          </div>

          {error && (
            <div className="p-3.5 bg-rose-50 border-l-4 border-rose-500 text-rose-800 rounded-lg text-sm flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* AI Confidence Notice (Amber Alert) */}
          {showAmberAlert && (
            <div className="p-3.5 bg-amber-50 border-l-4 border-amber-500 text-amber-800 rounded-lg text-xs flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 mt-0.5 flex-shrink-0 text-amber-600 animate-spin" />
              <div>
                <span className="font-bold">AI যাচাইকরণ নোটিশ:</span> এই তথ্যগুলো ক্যামেরা ছবি থেকে AI রিড করেছে। আত্মবিশ্বাস মাত্রা ছিল: <span className="font-bold uppercase">{aiConfidence === 'medium' ? 'মাঝারি' : 'নিম্ন'}</span>। অনুগ্রহ করে নিচের প্রতি জোড়া হিসাব মিলিয়ে সংরক্ষণ করুন।
              </div>
            </div>
          )}

          {/* POS Steppers */}
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-3">
              {DENOMINATIONS_META.map((denom) => {
                const countVal = counts[denom.key] || 0;
                const totalVal = countVal * denom.val;
                return (
                  <div
                    key={denom.key}
                    className={`flex items-center justify-between p-3 rounded-xl border transition-all duration-150 ${showAmberAlert && countVal > 0 ? 'bg-amber-50/20 border-amber-200' : 'bg-slate-50/50 border-slate-100 hover:border-slate-200'}`}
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
                        <span className="w-12 h-9 flex items-center justify-center font-bold text-slate-800 text-sm">
                          {countVal}
                        </span>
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
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">ছেঁড়া/ফাঁটা টাকার পরিমাণ (৳)</label>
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
              disabled={submitting || grandTotal === 0}
              className="w-full py-3.5 px-4 bg-clay-500 hover:bg-clay-600 active:bg-clay-700 text-white font-bold rounded-xl text-sm shadow-md hover:shadow-lg transition-all duration-150 flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {submitting ? 'সংরক্ষণ করা হচ্ছে...' : 'সংগ্রহ নিশ্চিত করুন'}
              <ChevronRight className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Right Side: AI Assistant upload box (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-4">
          <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-clay-500 animate-pulse" />
            AI সংগ্রহ সহকারী
          </h3>
          <p className="text-xs text-slate-400">টাকার স্তূপ বা বিলগুলোর ছবি আপলোড করুন; AI স্বয়ংক্রিয়ভাবে ক্যালকুলেটর পূরণ করে দেবে।</p>

          {aiLoading ? (
            <div className="border border-dashed border-clay-200 bg-clay-50/50 rounded-2xl p-8 flex flex-col items-center justify-center text-center gap-3">
              <Loader2 className="w-10 h-10 text-clay-500 animate-spin" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-slate-700">ছবি রিড করা হচ্ছে...</p>
                <p className="text-[10px] text-slate-400">Gemini AI ছবির নোট বিশ্লেষণ করছে। অনুগ্রহ করে অপেক্ষা করুন।</p>
              </div>
            </div>
          ) : (
            <div className="border-2 border-dashed border-slate-200 hover:border-clay-500/50 bg-slate-50 hover:bg-clay-50/10 rounded-2xl p-6 transition flex flex-col items-center justify-center text-center relative cursor-pointer">
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <div className="w-12 h-12 rounded-full bg-clay-100 flex items-center justify-center text-clay-500 mb-3 shrink-0">
                <Upload className="w-5 h-5" />
              </div>
              <span className="text-sm font-bold text-slate-700">ক্যামেরা ছবি তুলুন বা আপলোড</span>
              <span className="text-[10px] text-slate-400 mt-1">PNG, JPG বা JPEG ফরম্যাট সমর্থন করে</span>
            </div>
          )}

          {sourceImageUrl && (
            <div className="mt-4 pt-3 border-t border-slate-50 flex items-center justify-between text-xs">
              <span className="text-slate-400">আপলোড করা ছবি:</span>
              <a
                href={sourceImageUrl}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-clay-500 hover:underline"
              >
                ছবিটি দেখুন
              </a>
            </div>
          )}

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 flex items-start gap-2.5 text-xs text-slate-500 text-left">
            <HelpCircle className="w-4.5 h-4.5 text-slate-400 flex-shrink-0 mt-0.5" />
            <p><strong>নিরাপত্তা পরামর্শ:</strong> আর্থিক রেকর্ডের নির্ভুলতা নিশ্চিতে, সংরক্ষণ বোতাম টিপার পূর্বে অবশ্যই AI পূরণকৃত বিবরণটি ম্যানুয়ালি চেক করুন।</p>
          </div>
        </div>

      </div>
    </div>
  );
}
