import React, { useState, useEffect } from 'react';
import { userAPI } from '../services/api.js';
import { useTranslation } from 'react-i18next';
import { Shield, User, ArrowLeft, RefreshCw, AlertCircle, Save } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function UserManagement() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const [users, setUsers] = useState([]);
  const [teamLeaders, setTeamLeaders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingUserId, setUpdatingUserId] = useState(null);

  // Editing states per user
  const [selectedRole, setSelectedRole] = useState('');
  const [selectedLeader, setSelectedLeader] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const allUsers = await userAPI.list();
      setUsers(allUsers);
      
      const leaders = allUsers.filter((u) => u.role === 'team_leader');
      setTeamLeaders(leaders);
    } catch (err) {
      setError(t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleEditClick = (user) => {
    setUpdatingUserId(user._id);
    setSelectedRole(user.role);
    setSelectedLeader(user.teamLeaderId?._id || user.teamLeaderId || '');
  };

  const handleUpdate = async (userId) => {
    setError('');
    try {
      await userAPI.updateRole(userId, {
        role: selectedRole,
        teamLeaderId: selectedRole === 'donor' ? selectedLeader : null,
      });
      setUpdatingUserId(null);
      loadData();
    } catch (err) {
      setError(err.message || t('common.error'));
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-20">
        <div className="w-10 h-10 border-4 border-clay-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const roleLabels = {
    donor: t('auth.donor'),
    team_leader: t('auth.teamLeader'),
    team_leader_head: t('auth.head'),
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    const locale = i18n.language === 'bn' ? 'bn-BD' : 'en-US';
    return new Date(dateStr).toLocaleDateString(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <div className="space-y-6 text-left max-w-5xl mx-auto pb-12">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition"
      >
        <ArrowLeft className="w-4 h-4" /> {i18n.language === 'bn' ? 'ফিরে যান' : 'Go Back'}
      </button>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex justify-between items-center pb-4 border-b border-slate-50 dark:border-slate-800">
          <div>
            <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">{t('users.title')}</h2>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
              {i18n.language === 'bn' ? 'সংগঠনের সদস্যদের প্রমোশন, ডিমোশন এবং টিম লিডার অ্যাসাইনমেন্ট পরিবর্তন করুন' : 'Manage member roles and team leader assignments.'}
            </p>
          </div>
          <button
            onClick={loadData}
            className="p-2 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition text-slate-500 dark:text-slate-400"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="p-3.5 bg-rose-50 dark:bg-rose-950/40 border-l-4 border-rose-500 text-rose-800 dark:text-rose-300 rounded-lg text-sm flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left text-slate-500 dark:text-slate-400">
            <thead className="text-xs uppercase bg-slate-50 dark:bg-slate-800/60 text-slate-400 dark:text-slate-500 font-bold border-b border-slate-100 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4">{t('users.name')}</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">{t('users.role')}</th>
                <th className="py-3 px-4">Team Leader</th>
                <th className="py-3 px-4 text-right">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map((u) => {
                const isEditing = updatingUserId === u._id;
                return (
                  <tr key={u._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="py-3.5 px-4 font-bold text-slate-800 dark:text-slate-100">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400 text-xs font-bold">
                          {u.name.charAt(0)}
                        </div>
                        <div className="flex flex-col text-left">
                          <span>{u.name}</span>
                          <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">Joined: {formatDate(u.createdAt)}</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-col text-left text-xs">
                        <span>{u.phone}</span>
                        <span className="text-slate-400 dark:text-slate-500 mt-0.5">{u.email}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      {isEditing ? (
                        <select
                          value={selectedRole}
                          onChange={(e) => setSelectedRole(e.target.value)}
                          className="px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs dark:text-slate-100 focus:ring-1 focus:ring-clay-500 focus:outline-none"
                        >
                          <option value="donor">{t('auth.donor')}</option>
                          <option value="team_leader">{t('auth.teamLeader')}</option>
                          <option value="team_leader_head">{t('auth.head')}</option>
                        </select>
                      ) : (
                        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                          u.role === 'team_leader_head' 
                            ? 'bg-slate-900 dark:bg-slate-800 text-white' 
                            : u.role === 'team_leader' 
                              ? 'bg-clay-500 text-white' 
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}>
                          {roleLabels[u.role] || u.role}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {isEditing && selectedRole === 'donor' ? (
                        <select
                          value={selectedLeader}
                          onChange={(e) => setSelectedLeader(e.target.value)}
                          className="px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs dark:text-slate-100 focus:ring-1 focus:ring-clay-500 focus:outline-none"
                        >
                          <option value="">Select TL...</option>
                          {teamLeaders
                            .filter((l) => l._id !== u._id)
                            .map((leader) => (
                              <option key={leader._id} value={leader._id}>
                                {leader.name}
                              </option>
                            ))}
                        </select>
                      ) : (
                        <span className="text-xs text-slate-600 dark:text-slate-400">
                          {u.role === 'donor' 
                            ? u.teamLeaderId?.name || 'Unassigned' 
                            : 'N/A'}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {isEditing ? (
                        <div className="flex justify-end gap-1.5">
                          <button
                            onClick={() => handleUpdate(u._id)}
                            className="p-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl transition shadow-sm"
                            title="Save"
                          >
                            <Save className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setUpdatingUserId(null)}
                            className="px-2.5 py-1 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 rounded-lg text-xs font-semibold"
                          >
                            {t('common.cancel')}
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleEditClick(u)}
                          className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 rounded-xl text-xs font-semibold transition"
                        >
                          {t('common.actions')}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
