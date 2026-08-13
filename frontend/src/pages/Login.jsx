import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Coins, Lock, Mail, ArrowRight, AlertCircle, ShieldCheck, UserCheck, HeartHandshake, Zap } from 'lucide-react';

export default function Login() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e?.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(identifier, password);
      navigate('/');
    } catch (err) {
      setError(err.message || 'লগইন ব্যর্থ হয়েছে। তথ্য যাচাই করুন।');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickSelect = async (email, pass) => {
    setIdentifier(email);
    setPassword(pass);
    setError('');
    setLoading(true);
    try {
      await login(email, pass);
      navigate('/');
    } catch (err) {
      setError(err.message || 'লগইন ব্যর্থ হয়েছে। তথ্য যাচাই করুন।');
    } finally {
      setLoading(false);
    }
  };

  const demoAccounts = [
    {
      role: 'Admin (হেড)',
      icon: ShieldCheck,
      email: 'admin@matirbank.org',
      pass: 'AdminPass123!',
      color: 'bg-purple-50 hover:bg-purple-100 text-purple-700 border-purple-200',
    },
    {
      role: 'টিম লিডার',
      icon: UserCheck,
      email: 'leader1@matirbank.org',
      pass: 'Password123!',
      color: 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200',
    },
    {
      role: 'ডোনোর (দাতা)',
      icon: HeartHandshake,
      email: 'donor1@matirbank.org',
      pass: 'Password123!',
      color: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-100 p-8 flex flex-col relative overflow-hidden">
        {/* Decorative circle */}
        <div className="absolute -top-16 -right-16 w-32 h-32 bg-clay-100 rounded-full opacity-50 blur-xl"></div>
        <div className="absolute -bottom-16 -left-16 w-32 h-32 bg-clay-200 rounded-full opacity-30 blur-xl"></div>

        {/* Brand Header */}
        <div className="flex flex-col items-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-clay-500 flex items-center justify-center text-white shadow-lg shadow-clay-500/20 mb-3 z-10">
            <Coins className="w-7 h-7" />
          </div>
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">মাটির ব্যাংক মনোহরদী</h2>
          <p className="text-slate-400 text-xs mt-1">প্রি-সেল ডেটাবেস ও সংগ্রহ ট্র্যাকিং সিস্টেম</p>
        </div>

        {/* Quick Demo Credentials Box */}
        <div className="mb-6 p-3 bg-slate-50 rounded-xl border border-slate-200/80 z-10">
          <div className="flex items-center gap-1.5 mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
            <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
            <span>কুইক টেস্ট লগইন (Quick Role Login)</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {demoAccounts.map((acc) => {
              const Icon = acc.icon;
              return (
                <button
                  key={acc.role}
                  type="button"
                  disabled={loading}
                  onClick={() => handleQuickSelect(acc.email, acc.pass)}
                  className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center justify-center gap-1 transition-all duration-150 shadow-sm active:scale-95 disabled:opacity-50 ${acc.color}`}
                  title={`${acc.email} | ${acc.pass}`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{acc.role}</span>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3.5 bg-rose-50 border-l-4 border-rose-500 text-rose-800 rounded-lg text-sm flex items-start gap-2.5 z-10">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5 z-10">
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">ইমেইল অথবা ফোন নম্বর</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                <Mail className="w-4.5 h-4.5" />
              </span>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="admin@matirbank.org অথবা 017xxxxxxxx"
                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-clay-500 focus:border-transparent transition-all duration-150"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">পাসওয়ার্ড</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                <Lock className="w-4.5 h-4.5" />
              </span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-clay-500 focus:border-transparent transition-all duration-150"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 bg-clay-500 hover:bg-clay-600 active:bg-clay-700 text-white font-semibold rounded-xl text-sm shadow-md shadow-clay-500/20 hover:shadow-lg transition-all duration-150 flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'প্রবেশ করা হচ্ছে...' : 'লগইন করুন'}
            {!loading && <ArrowRight className="w-4.5 h-4.5" />}
          </button>
        </form>

        <div className="mt-8 text-center text-sm text-slate-500 z-10">
          নতুন একাউন্ট খুলতে চান?{' '}
          <Link to="/register" className="text-clay-500 font-semibold hover:underline">
            নিবন্ধন করুন
          </Link>
        </div>
      </div>
    </div>
  );
}

