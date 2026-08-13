import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { bankAPI, userAPI, aiAPI } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Save, Sparkles, Upload, AlertCircle, Loader2, History } from 'lucide-react';

export default function NewBank() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t, i18n } = useTranslation();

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
      setError(i18n.language === 'bn' ? 'AI ফরমের তথ্য পার্স করতে ব্যর্থ হয়েছে। অনুগ্রহ করে ম্যানুয়ালি লিখুন।' : 'AI doc parsing failed. Please write manually.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');

    if (!bankCode.trim()) {
      setError(i18n.language === 'bn' ? 'ইউনিক ব্যাংক কোড প্রদান করা আবশ্যক।' : 'Bank Code is required.');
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
        setError(i18n.language === 'bn' ? 'টিম লিডার অ্যাসাইন করা বাধ্যতামূলক।' : 'Team Leader selection is mandatory.');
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
      setError(err.message || t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 text-left pb-12">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition"
      >
        <ArrowLeft className="w-4 h-4" /> {i18n.language === 'bn' ? 'ফিরে যান' : 'Go Back'}
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Form: (7 cols) */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl p-6 sm:p-8 border border-slate-100 dark:border-slate-800 shadow-sm space-y-6">
          <div>
            <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">{t('newBank.title')}</h2>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
              {i18n.language === 'bn' ? 'নতুন ব্যাংক প্রদানের সময় ইউনিক ব্যাংক কোড ও দাতার তথ্য নিবদ্ধন করুন' : 'Enter unique Bank Code and donor information.'}
            </p>
          </div>

          {error && (
            <div className="p-3.5 bg-rose-50 dark:bg-rose-950/40 border-l-4 border-rose-500 text-rose-800 dark:text-rose-300 rounded-lg text-sm flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Repeat donor prior history notification banner */}
          {priorBanks.length > 0 && (
            <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl text-xs space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-300">
                <History className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                Prior Bank History Found ({priorBanks.length})
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {priorBanks.map(b => (
                  <span key={b._id} className="px-2 py-1 bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 rounded font-mono font-semibold text-slate-700 dark:text-slate-200">
                    {b.bankCode} ({b.status})
                  </span>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-clay-700 dark:text-clay-400 uppercase tracking-wider mb-1.5">
                {t('newBank.bankCode')} <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={bankCode}
                onChange={(e) => setBankCode(e.target.value)}
                placeholder="e.g. MB-2026-0147"
                className="w-full px-4 py-2.5 bg-clay-50/50 dark:bg-slate-800 border border-clay-300 dark:border-slate-700 rounded-xl text-sm font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-clay-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">{t('newBank.ownerName')}</label>
                <input
                  type="text"
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="e.g. Jamal Hossain"
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-clay-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">{t('newBank.ownerPhone')}</label>
                <input
                  type="text"
                  required
                  value={ownerPhone}
                  onChange={(e) => setOwnerPhone(e.target.value)}
                  placeholder="e.g. 017xxxxxxxx"
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-clay-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">{t('newBank.ownerEmail')}</label>
                <input
                  type="email"
                  required
                  value={ownerEmail}
                  onChange={(e) => setOwnerEmail(e.target.value)}
                  placeholder="e.g. jamal@example.com"
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-clay-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Assigned Date</label>
                <input
                  type="date"
                  required
                  value={assignedDate}
                  onChange={(e) => setAssignedDate(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-clay-500"
                />
              </div>
            </div>

            {user.role === 'team_leader_head' && (
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">{t('newBank.assignedTL')}</label>
                <select
                  required
                  value={managedByTeamLeader}
                  onChange={(e) => setManagedByTeamLeader(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-clay-500"
                >
                  <option value="">Select Team Leader...</option>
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
              className="w-full mt-4 py-3.5 px-4 bg-clay-500 hover:bg-clay-600 text-white font-bold rounded-xl text-sm shadow-md hover:shadow-lg transition-all duration-150 flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? t('common.loading') : t('newBank.submit')}
            </button>
          </form>
        </div>

        {/* Right Form: Document AI fill (5 cols) */}
        {user.role !== 'donor' && (
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-clay-500 dark:text-clay-400 animate-pulse" />
              AI Document Auto-Fill
            </h3>
            <p className="text-xs text-slate-400 dark:text-slate-500">Upload paper form / photo; AI extracts donor info automatically.</p>

            {aiLoading ? (
              <div className="border border-dashed border-clay-200 dark:border-clay-800 bg-clay-50/50 dark:bg-slate-800 rounded-2xl p-8 flex flex-col items-center justify-center text-center gap-3">
                <Loader2 className="w-10 h-10 text-clay-500 animate-spin" />
                <p className="text-sm font-bold text-slate-700 dark:text-slate-200">Processing with Gemini AI...</p>
              </div>
            ) : (
              <div className="border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-clay-500/50 bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-6 transition flex flex-col items-center justify-center text-center relative cursor-pointer">
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={handleDocUpload}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <div className="w-12 h-12 rounded-full bg-clay-100 dark:bg-slate-800 flex items-center justify-center text-clay-500 mb-3 shrink-0">
                  <Upload className="w-5 h-5" />
                </div>
                <span className="text-sm font-bold text-slate-700 dark:text-slate-200">Drop / Upload Photo or PDF</span>
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
