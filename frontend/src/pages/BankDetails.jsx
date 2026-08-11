import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { bankAPI, userAPI } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { ArrowLeft, Save, ShieldAlert, Award, Calendar, HelpCircle, CheckCircle } from 'lucide-react';

export default function BankDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);

  // Form states
  const [ownerName, setOwnerName] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [assignedDate, setAssignedDate] = useState('');
  const [status, setStatus] = useState('active');
  const [referredBy, setReferredBy] = useState(null);
  const [managedByTeamLeader, setManagedByTeamLeader] = useState('');
  
  // Auxiliary lists
  const [teamLeaders, setTeamLeaders] = useState([]);
  const [isReferrer, setIsReferrer] = useState(false);

  useEffect(() => {
    const fetchBankData = async () => {
      try {
        const bank = await bankAPI.get(id);
        
        setOwnerName(bank.ownerName);
        setOwnerPhone(bank.ownerPhone);
        setOwnerEmail(bank.ownerEmail);
        setAssignedDate(bank.assignedDate ? new Date(bank.assignedDate).toISOString().substring(0, 10) : '');
        setStatus(bank.status);
        setReferredBy(bank.referredBy);
        setManagedByTeamLeader(bank.managedByTeamLeader?._id || bank.managedByTeamLeader || '');

        // Check if current user referred this bank
        if (bank.referredBy && bank.referredBy._id && bank.referredBy._id.toString() === user._id.toString()) {
          setIsReferrer(true);
        } else if (bank.referredBy && bank.referredBy.toString() === user._id.toString()) {
          setIsReferrer(true);
        }

        // If head, load all team leaders
        if (user.role === 'team_leader_head') {
          const leaders = await userAPI.list('team_leader');
          setTeamLeaders(leaders);
        }
      } catch (err) {
        setError('ব্যাংক তথ্য সংগ্রহ করা সম্ভব হয়নি।');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchBankData();
  }, [id, user]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSuccess(false);
    setError('');

    const updatePayload = {
      ownerName,
      ownerPhone,
      ownerEmail,
      assignedDate,
    };

    // Only non-donors can change status
    if (user.role !== 'donor') {
      updatePayload.status = status;
    }

    // Only coordinator head can change managedByTeamLeader
    if (user.role === 'team_leader_head') {
      updatePayload.managedByTeamLeader = managedByTeamLeader;
    }

    try {
      await bankAPI.update(id, updatePayload);
      setSuccess(true);
      setTimeout(() => {
        // Go back to dashboard based on role
        if (user.role === 'team_leader_head') navigate('/dashboard/head');
        else if (user.role === 'team_leader') navigate('/dashboard/leader');
        else navigate('/dashboard/donor');
      }, 1500);
    } catch (err) {
      setError(err.message || 'ব্যাংক তথ্য আপডেট করতে ব্যর্থ হয়েছে।');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-20">
        <div className="w-10 h-10 border-4 border-clay-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const isEditable = 
    user.role === 'team_leader_head' || 
    user.role === 'team_leader' || 
    (user.role === 'donor' && isReferrer);

  return (
    <div className="max-w-2xl mx-auto space-y-6 text-left">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 transition"
      >
        <ArrowLeft className="w-4 h-4" /> ফিরে যান
      </button>

      <div className="bg-white rounded-2xl p-8 border border-slate-100 shadow-sm space-y-6">
        <div className="flex justify-between items-center pb-4 border-b border-slate-50">
          <div>
            <h2 className="text-xl font-bold text-slate-800">ব্যাংক তথ্য সম্পাদনা</h2>
            <p className="text-xs text-slate-400 mt-0.5">ব্যাংকের মালিকের বিবরণ ও অ্যাসাইনমেন্ট পরিবর্তন</p>
          </div>
          {status === 'overdue' && (
            <span className="bg-rose-50 border border-rose-100 text-rose-700 text-xs px-2.5 py-1 rounded-full font-semibold flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5 animate-bounce" /> সময় পার হয়েছে
            </span>
          )}
          {status === 'collected' && (
            <span className="bg-emerald-50 border border-emerald-100 text-emerald-700 text-xs px-2.5 py-1 rounded-full font-semibold flex items-center gap-1">
              <CheckCircle className="w-3.5 h-3.5" /> সংগৃহীত
            </span>
          )}
          {status === 'active' && (
            <span className="bg-amber-50 border border-amber-100 text-amber-700 text-xs px-2.5 py-1 rounded-full font-semibold flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> সক্রিয়
            </span>
          )}
        </div>

        {error && (
          <div className="p-3.5 bg-rose-50 border-l-4 border-rose-500 text-rose-800 rounded-lg text-sm flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="p-3.5 bg-emerald-50 border-l-4 border-emerald-500 text-emerald-800 rounded-lg text-sm flex items-start gap-2.5">
            <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <span>ব্যাংক তথ্য সফলভাবে সংরক্ষণ করা হয়েছে। ফিরে যাওয়া হচ্ছে...</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">দাতার নাম</label>
              <input
                type="text"
                required
                disabled={!isEditable}
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-clay-500 disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">ফোন নম্বর</label>
              <input
                type="text"
                required
                disabled={!isEditable}
                value={ownerPhone}
                onChange={(e) => setOwnerPhone(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-clay-500 disabled:opacity-60"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">ইমেইল ঠিকানা</label>
              <input
                type="email"
                required
                disabled={!isEditable}
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-clay-500 disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">বিতরণের তারিখ</label>
              <input
                type="date"
                required
                disabled={!isEditable}
                value={assignedDate}
                onChange={(e) => setAssignedDate(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-clay-500 disabled:opacity-60"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {user.role !== 'donor' && (
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">ব্যাংক অবস্থা (Status)</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-clay-500"
                >
                  <option value="active">সক্রিয় (Active)</option>
                  <option value="collected">সংগৃহীত (Collected)</option>
                  <option value="overdue">ওভারডিউ (Overdue)</option>
                </select>
              </div>
            )}

            {user.role === 'team_leader_head' && (
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">টিম লিডার অ্যাসাইনমেন্ট</label>
                <select
                  value={managedByTeamLeader}
                  onChange={(e) => setManagedByTeamLeader(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-clay-500"
                >
                  <option value="">টিম লিডার নির্বাচন...</option>
                  {teamLeaders.map((tl) => (
                    <option key={tl._id} value={tl._id}>{tl.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {referredBy && (
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 flex flex-col gap-1 text-xs">
              <span className="font-semibold text-slate-400">রেফারার বিবরণ:</span>
              <span className="font-bold text-slate-700">{referredBy.name || referredBy.email} ({referredBy.phone || 'ফোন নেই'})</span>
            </div>
          )}

          {isEditable ? (
            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 px-4 bg-clay-500 hover:bg-clay-600 active:bg-clay-700 text-white font-semibold rounded-xl text-sm shadow-md hover:shadow-lg transition-all duration-150 flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? 'সংরক্ষণ করা হচ্ছে...' : 'পরিবর্তনসমূহ সংরক্ষণ করুন'}
            </button>
          ) : (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-center text-slate-400 font-semibold flex items-center justify-center gap-1.5">
              <HelpCircle className="w-4 h-4 text-slate-400" />
              আপনি শুধুমাত্র এই ব্যাংকের বিবরণ দেখতে পারবেন, কিন্তু পরিবর্তন করতে পারবেন না।
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
