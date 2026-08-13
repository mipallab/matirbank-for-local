import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { bankAPI, userAPI, aiAPI } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { ArrowLeft, Save, Sparkles, Upload, AlertCircle, Loader2, History } from 'lucide-react';

export default function NewBank() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [loadingLeaders, setLoadingLeaders] = useState(false);
  const [teamLeaders, setTeamLeaders] = useState([]);
  
  // Form states
  const [bankCode, setBankCode] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [assignedDate, setAssignedDate] = useState(new Date().toISOString().substring(0, 10));
  const [managedByTeamLeader, setManagedByTeamLeader] = useState('');
  
  // Donor history lookup states
  const [priorBanks, setPriorBanks] = useState([]);
  const [searchingHistory, setSearchingHistory] = useState(false);
  
  // AI states
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const loadLeaders = async () => {
      if (user.role === 'team_leader_head') {
        setLoadingLeaders(true);
        try {
          const list = await userAPI.list('team_leader');
          setTeamLeaders(list);
        } catch (err) {
          console.error(err);
        } finally {
          setLoadingLeaders(false);
        }
      }
    };
    loadLeaders();
  }, [user]);

  // Search prior bank history when phone or email changes
  useEffect(() => {
    const query = ownerPhone.trim() || ownerEmail.trim();
    if (query.length >= 4) {
      const timer = setTimeout(async () => {
        setSearchingHistory(true);
        try {
          const results = await bankAPI.searchDonor(query);
          setPriorBanks(results || []);
          // Auto fill name/email/phone if found in past records and current input is partial
          if (results && results.length > 0) {
            const first = results[0];
            if (!ownerName) setOwnerName(first.ownerName);
            if (!ownerEmail && first.ownerEmail) setOwnerEmail(first.ownerEmail);
            if (!ownerPhone && first.ownerPhone) setOwnerPhone(first.ownerPhone);
          }
        } catch (err) {
          console.error('Error searching donor history:', err);
        } finally {
          setSearchingHistory(false);
        }
      }, 500);
      return () => clearTimeout(timer);
    } else {
      setPriorBanks([]);
    }
  }, [ownerPhone, ownerEmail]);

  // Document scan upload for auto-fill
  const handleDocUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setAiLoading(true);
    setError('');

    const formData = new FormData();
    formData.append('document', file);

    try {
      const response = await aiAPI.extractDonorDoc(formData);
      
      setOwnerName(response.name || '');
      setOwnerPhone(response.phone || '');
      setOwnerEmail(response.email || '');
      if (response.date) {
        setAssignedDate(response.date);
      }
    } catch (err) {
      setError('AI ফরমের তথ্য পার্স করতে ব্যর্থ হয়েছে। অনুগ্রহ করে ম্যানুয়ালি লিখুন।');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');

    if (!bankCode.trim()) {
      setError('ইউনিক ব্যাংক কোড প্রদান করা আবশ্যক।');
      setSaving(false);
      return;
    }

    const payload = {
      bankCode: bankCode.trim(),
      ownerName,
      ownerPhone,
      ownerEmail,
      assignedDate,
    };

    if (user.role === 'team_leader_head') {
      if (!managedByTeamLeader) {
        setError('টিম লিডার অ্যাসাইন করা বাধ্যতামূলক।');
        setSaving(false);
        return;
      }
      payload.managedByTeamLeader = managedByTeamLeader;
    }

    try {
      await bankAPI.create(payload);
      
      if (user.role === 'team_leader_head') navigate('/dashboard/head');
      else if (user.role === 'team_leader') navigate('/dashboard/leader');
      else navigate('/dashboard/donor');
    } catch (err) {
      setError(err.message || 'ব্যাংক বিতরণ রেকর্ড সংরক্ষণ করা সম্ভব হয়নি।');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 text-left">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 transition"
      >
        <ArrowLeft className="w-4 h-4" /> ফিরে যান
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Form: (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-6 sm:p-8 border border-slate-100 shadow-sm space-y-6">
          <div>
            <h2 className="text-xl font-bold text-slate-800">নতুন মাটির ব্যাংক বিতরণ এন্ট্রি</h2>
            <p className="text-xs text-slate-400 mt-0.5">নতুন ব্যাংক প্রদানের সময় ইউনিক ব্যাংক কোড ও দাতার তথ্য নিবদ্ধন করুন</p>
          </div>

          {error && (
            <div className="p-3.5 bg-rose-50 border-l-4 border-rose-500 text-rose-800 rounded-lg text-sm flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Repeat donor prior history notification banner */}
          {priorBanks.length > 0 && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-amber-800">
                <History className="w-4 h-4 text-amber-600" />
                পূর্ববর্তী ব্যাংক হিস্ট্রি পাওয়া গেছে ({priorBanks.length}টি)
              </div>
              <p className="text-amber-700">এই দাতার পূর্বে নিম্নোক্ত ব্যাংক কোডগুলো ছিল। নতুন চক্রের জন্য একটি নতুন ইউনিক ব্যাংক কোড দিন:</p>
              <div className="flex flex-wrap gap-2 pt-1">
                {priorBanks.map(b => (
                  <span key={b._id} className="px-2 py-1 bg-white border border-amber-300 rounded font-mono font-semibold text-slate-700">
                    {b.bankCode} ({b.status === 'collected' ? 'সংগৃহীত' : b.status})
                  </span>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Required Unique Bank Code */}
            <div>
              <label className="block text-xs font-bold text-clay-700 uppercase tracking-wider mb-1.5">
                ব্যাংক কোড (Unique Bank Code) <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={bankCode}
                onChange={(e) => setBankCode(e.target.value)}
                placeholder="যেমন: MB-2026-0147"
                className="w-full px-4 py-2.5 bg-clay-50/50 border border-clay-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-clay-500"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">প্রতিটি মাটির ব্যাংকের গায়ে থাকা অনন্য নম্বর লিখুন।</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">দাতার সম্পূর্ণ নাম</label>
                <input
                  type="text"
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="যেমন: জামাল হোসেন"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-clay-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">ফোন নম্বর</label>
                <input
                  type="text"
                  required
                  value={ownerPhone}
                  onChange={(e) => setOwnerPhone(e.target.value)}
                  placeholder="যেমন: 017xxxxxxxx"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-clay-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">ইমেইল ঠিকানা</label>
                <input
                  type="email"
                  required
                  value={ownerEmail}
                  onChange={(e) => setOwnerEmail(e.target.value)}
                  placeholder="যেমন: jamal@example.com"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-clay-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">বিতরণের তারিখ</label>
                <input
                  type="date"
                  required
                  value={assignedDate}
                  onChange={(e) => setAssignedDate(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-clay-500"
                />
              </div>
            </div>

            {/* Coordinator specific fields */}
            {user.role === 'team_leader_head' && (
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">ব্যবস্থাপক টিম লিডার</label>
                <select
                  required
                  value={managedByTeamLeader}
                  onChange={(e) => setManagedByTeamLeader(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-clay-500"
                >
                  <option value="">টিম লিডার নির্বাচন করুন...</option>
                  {teamLeaders.map((tl) => (
                    <option key={tl._id} value={tl._id}>
                      {tl.name} ({tl.phone})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full mt-4 py-3.5 px-4 bg-clay-500 hover:bg-clay-600 active:bg-clay-700 text-white font-bold rounded-xl text-sm shadow-md hover:shadow-lg transition-all duration-150 flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? 'সংরক্ষণ করা হচ্ছে...' : 'ব্যাংক বিতরণ সংরক্ষণ করুন'}
            </button>
          </form>
        </div>

        {/* Right Form: Document AI fill (5 cols) */}
        {user.role !== 'donor' && (
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-clay-500 animate-pulse" />
              AI ডকুমেন্ট অটো-ফিল
            </h3>
            <p className="text-xs text-slate-400">হাতে লেখা আবেদন ফর্ম, স্ক্রিনশট বা নিবন্ধিত কাগজের ছবি আপলোড করুন; AI স্বয়ংক্রিয়ভাবে দাতার তথ্য ও বিতরণ তারিখ এক্সট্র্যাক্ট করবে।</p>

            {aiLoading ? (
              <div className="border border-dashed border-clay-200 bg-clay-50/50 rounded-2xl p-8 flex flex-col items-center justify-center text-center gap-3">
                <Loader2 className="w-10 h-10 text-clay-500 animate-spin" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-700">আবেদনপত্র বিশ্লেষণ হচ্ছে...</p>
                  <p className="text-[10px] text-slate-400">Gemini AI ডেটা প্রসেস করছে।</p>
                </div>
              </div>
            ) : (
              <div className="border-2 border-dashed border-slate-200 hover:border-clay-500/50 bg-slate-50 hover:bg-clay-50/10 rounded-2xl p-6 transition flex flex-col items-center justify-center text-center relative cursor-pointer">
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={handleDocUpload}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <div className="w-12 h-12 rounded-full bg-clay-100 flex items-center justify-center text-clay-500 mb-3 shrink-0">
                  <Upload className="w-5 h-5" />
                </div>
                <span className="text-sm font-bold text-slate-700">ছবি/পিডিএফ ড্রপ বা আপলোড</span>
                <span className="text-[10px] text-slate-400 mt-1">PNG, JPG, PDF ফাইল সমর্থন করে</span>
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
