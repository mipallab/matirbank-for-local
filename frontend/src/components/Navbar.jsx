import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Coins, LogOut, User as UserIcon, Shield } from 'lucide-react';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (!user) return null;

  const roleLabels = {
    donor: 'দাতা',
    team_leader: 'টিম লিডার',
    team_leader_head: 'প্রধান সমন্বয়কারী',
  };

  const getDashboardRoute = () => {
    if (user.role === 'team_leader_head') return '/dashboard/head';
    if (user.role === 'team_leader') return '/dashboard/leader';
    return '/dashboard/donor';
  };

  return (
    <nav className="bg-white border-b border-slate-100 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex">
            <Link to={getDashboardRoute()} className="flex-shrink-0 flex items-center gap-2">
              <div className="w-10 h-10 rounded-xl bg-clay-500 flex items-center justify-center text-white shadow-md shadow-clay-500/20">
                <Coins className="w-5 h-5 animate-pulse" />
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-slate-800 text-lg leading-tight tracking-tight">মাটির ব্যাংক</span>
                <span className="text-xs text-clay-600 font-medium">মনোহরদী প্রি-সেল</span>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-3">
            {/* User Profile Card */}
            <div className="flex items-center gap-3 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-100">
              <div className="w-8 h-8 rounded-lg bg-clay-100 text-clay-700 flex items-center justify-center font-bold text-sm">
                {user.name.charAt(0)}
              </div>
              <div className="hidden sm:flex flex-col text-left">
                <span className="text-sm font-semibold text-slate-700 leading-none">{user.name}</span>
                <span className="text-[10px] text-slate-400 font-medium mt-0.5 flex items-center gap-0.5">
                  <Shield className="w-2.5 h-2.5 text-clay-500" />
                  {roleLabels[user.role] || user.role}
                </span>
              </div>
            </div>

            {/* Admin Users Link */}
            {user.role === 'team_leader_head' && (
              <Link
                to="/users"
                className="p-2 text-slate-500 hover:text-clay-500 hover:bg-slate-50 rounded-xl transition duration-150"
                title="ব্যবহারকারী ব্যবস্থাপনা"
              >
                <UserIcon className="w-5 h-5" />
              </Link>
            )}

            {/* Logout Button */}
            <button
              onClick={handleLogout}
              className="p-2 text-slate-500 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition duration-150"
              title="লগ আউট"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}
