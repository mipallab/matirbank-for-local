import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { useTranslation } from 'react-i18next';
import { usePWA } from '../context/PWAContext.jsx';
import { Coins, LogOut, User as UserIcon, Shield, Sun, Moon, Monitor, Globe, Sparkles, Download } from 'lucide-react';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { isInstallable, isInstalled, promptInstall } = usePWA();
  const { connectionStatus } = useSocket();
  const { themeMode, setThemeMode, resolvedTheme } = useTheme();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  const [themeDropdownOpen, setThemeDropdownOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const toggleLanguage = () => {
    const nextLang = i18n.language === 'bn' ? 'en' : 'bn';
    i18n.changeLanguage(nextLang);
  };

  if (!user) return null;

  const statusConfig = {
    connected: { color: 'bg-emerald-500', text: t('nav.online'), textClass: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800' },
    connecting: { color: 'bg-amber-500 animate-ping', text: t('nav.connecting'), textClass: 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800' },
    disconnected: { color: 'bg-rose-500', text: t('nav.offline'), textClass: 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800' },
  };

  const status = statusConfig[connectionStatus] || statusConfig.disconnected;

  const getDashboardRoute = () => {
    if (user.role === 'team_leader_head') return '/dashboard/head';
    if (user.role === 'team_leader') return '/dashboard/leader';
    return '/dashboard/donor';
  };

  return (
    <nav className="bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 sticky top-0 z-50 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex">
            <Link to={getDashboardRoute()} className="flex-shrink-0 flex items-center gap-2">
              <div className="w-10 h-10 rounded-xl bg-clay-500 flex items-center justify-center text-white shadow-md shadow-clay-500/20">
                <Coins className="w-5 h-5 animate-pulse" />
              </div>
              <div className="flex flex-col text-left">
                <span className="font-bold text-slate-800 dark:text-slate-100 text-lg leading-tight tracking-tight">
                  {t('nav.brandTitle')}
                </span>
                <span className="text-xs text-clay-600 dark:text-clay-400 font-medium">
                  {t('nav.brandSubtitle')}
                </span>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Live Socket Status Dot */}
            <div className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${status.textClass}`}>
              <span className={`w-2 h-2 rounded-full ${status.color}`}></span>
              <span>{status.text}</span>
            </div>

            {/* Language Switcher Toggle */}
            <button
              onClick={toggleLanguage}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition"
              title="Change Language / ভাষা পরিবর্তন"
            >
              <Globe className="w-3.5 h-3.5 text-clay-500 dark:text-clay-400" />
              <span>{i18n.language === 'bn' ? 'EN' : 'বাং'}</span>
            </button>

            {/* Theme Toggle Button & Dropdown */}
            <div className="relative">
              <button
                onClick={() => setThemeDropdownOpen(!themeDropdownOpen)}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition"
                title="Toggle Theme"
              >
                {resolvedTheme === 'dark' ? (
                  <Moon className="w-4 h-4 text-clay-400" />
                ) : (
                  <Sun className="w-4 h-4 text-amber-500" />
                )}
              </button>

              {themeDropdownOpen && (
                <div
                  className="absolute right-0 mt-2 w-36 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl py-1 z-50 text-xs animate-slide-up"
                  onClick={() => setThemeDropdownOpen(false)}
                >
                  <button
                    onClick={() => setThemeMode('light')}
                    className={`w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700 ${
                      themeMode === 'light' ? 'font-bold text-clay-600 dark:text-clay-400' : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    <span>{t('nav.themeLight')}</span>
                  </button>
                  <button
                    onClick={() => setThemeMode('dark')}
                    className={`w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700 ${
                      themeMode === 'dark' ? 'font-bold text-clay-600 dark:text-clay-400' : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" />
                    <span>{t('nav.themeDark')}</span>
                  </button>
                  <button
                    onClick={() => setThemeMode('system')}
                    className={`w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700 ${
                      themeMode === 'system' ? 'font-bold text-clay-600 dark:text-clay-400' : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>{t('nav.themeSystem')}</span>
                  </button>
                </div>
              )}
            </div>

            {/* User Profile Card */}
            <div className="flex items-center gap-2 sm:gap-3 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-clay-100 dark:bg-clay-950/60 text-clay-700 dark:text-clay-300 flex items-center justify-center font-bold text-xs sm:text-sm">
                {user.name.charAt(0)}
              </div>
              <div className="hidden sm:flex flex-col text-left">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200 leading-none">{user.name}</span>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium mt-0.5 flex items-center gap-0.5">
                  <Shield className="w-2.5 h-2.5 text-clay-500" />
                  {t('auth.' + (user.role === 'team_leader_head' ? 'head' : user.role === 'team_leader' ? 'teamLeader' : 'donor'))}
                </span>
              </div>
            </div>

            {/* Settlement Link */}
            {(user.role === 'team_leader_head' || user.role === 'team_leader') && (
              <Link
                to={user.role === 'team_leader_head' ? '/settlement/admin' : '/settlement/team-leader'}
                className="px-2.5 sm:px-3 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-clay-600 dark:hover:text-clay-400 hover:bg-clay-50 dark:hover:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 transition"
              >
                <Shield className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>{t('nav.settlement')}</span>
              </Link>
            )}

            {/* AI Assistant Link */}
            {user.role === 'team_leader_head' && (
              <Link
                to="/admin/ai-chat"
                className="px-2.5 sm:px-3 py-1.5 text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/60 rounded-xl border border-amber-200 dark:border-amber-800 flex items-center gap-1.5 transition shadow-xs"
                title={i18n.language === 'bn' ? 'স্মার্ট AI সহকারী' : 'Smart AI Assistant'}
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
                <span className="hidden sm:inline">{i18n.language === 'bn' ? 'AI সহকারী' : 'AI Assistant'}</span>
              </Link>
            )}

            {/* Admin Users Link */}
            {user.role === 'team_leader_head' && (
              <Link
                to="/users"
                className="p-2 text-slate-500 dark:text-slate-400 hover:text-clay-500 dark:hover:text-clay-400 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition duration-150"
                title={t('nav.users')}
              >
                <UserIcon className="w-5 h-5" />
              </Link>
            )}

            {/* PWA Install Button (if installable and not already installed) */}
            {isInstallable && !isInstalled && (
              <button
                onClick={promptInstall}
                className="px-2.5 sm:px-3 py-1.5 text-xs font-bold text-clay-700 dark:text-clay-300 bg-clay-50 dark:bg-clay-950/60 hover:bg-clay-100 dark:hover:bg-clay-900/60 rounded-xl border border-clay-200 dark:border-clay-800 flex items-center gap-1.5 transition shadow-xs"
                title={i18n.language === 'bn' ? 'অ্যাপ ডিভাইসে ইন্সটল করুন' : 'Install App to Device'}
              >
                <Download className="w-3.5 h-3.5 text-clay-600 dark:text-clay-400" />
                <span className="hidden lg:inline">{i18n.language === 'bn' ? 'অ্যাপ ইন্সটল' : 'Install App'}</span>
              </button>
            )}

            {/* Logout Button */}
            <button
              onClick={handleLogout}
              className="p-2 text-slate-500 dark:text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition duration-150"
              title={t('nav.logout')}
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}
