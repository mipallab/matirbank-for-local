import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useTranslation } from 'react-i18next';
import { Coins, Lock, Mail, ArrowRight, AlertCircle, ShieldCheck, UserCheck, HeartHandshake, Zap } from 'lucide-react';

export default function Login() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  const handleSubmit = async (e) => {
    e?.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(identifier, password);
      navigate('/');
    } catch (err) {
      setError(err.message || t('common.error'));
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
      setError(err.message || t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  const demoAccounts = [
    {
      role: t('auth.head'),
      icon: ShieldCheck,
      email: 'admin@matirbank.org',
      pass: 'AdminPass123!',
      color: 'bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800',
    },
    {
      role: t('auth.teamLeader'),
      icon: UserCheck,
      email: 'leader1@matirbank.org',
      pass: 'Password123!',
      color: 'bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800',
    },
    {
      role: t('auth.donor'),
      icon: HeartHandshake,
      email: 'donor1@matirbank.org',
      pass: 'Password123!',
      color: 'bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-800 p-8 flex flex-col relative overflow-hidden">
        {/* Brand Header */}
        <div className="flex flex-col items-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-clay-500 flex items-center justify-center text-white shadow-lg shadow-clay-500/20 mb-3 z-10">
            <Coins className="w-7 h-7" />
          </div>
          <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">{t('brand.name')}</h2>
          <p className="text-slate-400 dark:text-slate-500 text-xs mt-1">{t('brand.subtitle')}</p>
        </div>

        {/* Quick Demo Credentials Box */}
        <div className="mb-6 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-700 z-10">
          <div className="flex items-center gap-1.5 mb-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
            <span>Quick Test Role Login</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {demoAccounts.map((acc) => {
              const Icon = acc.icon;
              return (
                <button
                  key={acc.email}
                  type="button"
                  disabled={loading}
                  onClick={() => handleQuickSelect(acc.email, acc.pass)}
                  className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center justify-center gap-1 transition-all duration-150 shadow-sm active:scale-95 disabled:opacity-50 ${acc.color}`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{acc.role}</span>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3.5 bg-rose-50 dark:bg-rose-950/40 border-l-4 border-rose-500 text-rose-800 dark:text-rose-300 rounded-lg text-sm flex items-start gap-2.5 z-10">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5 z-10">
          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">{t('auth.emailOrPhone')}</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                <Mail className="w-4.5 h-4.5" />
              </span>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="admin@matirbank.org"
                className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-clay-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">{t('auth.password')}</label>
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
                className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-clay-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 bg-clay-500 hover:bg-clay-600 text-white font-semibold rounded-xl text-sm shadow-md transition flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            {loading ? t('common.loading') : t('auth.login')}
            {!loading && <ArrowRight className="w-4.5 h-4.5" />}
          </button>
        </form>

        <div className="mt-8 text-center text-sm text-slate-500 dark:text-slate-400 z-10">
          Need an account?{' '}
          <Link to="/register" className="text-clay-500 dark:text-clay-400 font-semibold hover:underline">
            {t('auth.register')}
          </Link>
        </div>
      </div>
    </div>
  );
}
