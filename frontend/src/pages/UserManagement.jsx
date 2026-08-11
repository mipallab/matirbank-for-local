import React, { useState, useEffect } from 'react';
import { userAPI } from '../services/api.js';
import { Shield, User, ArrowLeft, RefreshCw, AlertCircle, Save } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function UserManagement() {
  const navigate = useNavigate();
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
      setError('ব্যবহারকারী তালিকা লোড করা সম্ভব হয়নি।');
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
      setError(err.message || 'ভূমিকা পরিবর্তন করতে সমস্যা হয়েছে।');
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
    donor: 'দাতা (Donor)',
    team_leader: 'টিম লিডার (Team Leader)',
    team_leader_head: 'প্রধান সমন্বয়কারী (Head)',
  };

  return (
    <div className="space-y-6 text-left max-w-5xl mx-auto">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 transition"
      >
        <ArrowLeft className="w-4 h-4" /> ফিরে যান
      </button>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex justify-between items-center pb-4 border-b border-slate-50">
          <div>
            <h2 className="text-xl font-bold text-slate-800">সদস্য ও ব্যবহারকারী ভূমিকা ব্যবস্থাপনা</h2>
            <p className="text-xs text-slate-400 mt-0.5">সংগঠনের সদস্যদের প্রমোশন, ডিমোশন এবং টিম লিডার অ্যাসাইনমেন্ট পরিবর্তন করুন</p>
          </div>
          <button
            onClick={loadData}
            className="p-2 border border-slate-150 rounded-xl hover:bg-slate-50 transition text-slate-500"
            title="রিফ্রেশ করুন"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="p-3.5 bg-rose-50 border-l-4 border-rose-500 text-rose-800 rounded-lg text-sm flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left text-slate-500">
            <thead className="text-xs uppercase bg-slate-50 text-slate-400 font-bold border-b">
              <tr>
                <th className="py-3 px-4">নাম</th>
                <th className="py-3 px-4">যোগাযোগ</th>
                <th className="py-3 px-4">বর্তমান ভূমিকা</th>
                <th className="py-3 px-4">টিম লিডার</th>
                <th className="py-3 px-4 text-right">পদক্ষেপ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => {
                const isEditing = updatingUserId === u._id;
                return (
                  <tr key={u._id} className="hover:bg-slate-50/50">
                    <td className="py-3.5 px-4 font-bold text-slate-800">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-500 text-xs font-bold">
                          {u.name.charAt(0)}
                        </div>
                        <div className="flex flex-col text-left">
                          <span>{u.name}</span>
                          <span className="text-[10px] text-slate-400 font-medium">নিবন্ধন: {new Date(u.createdAt).toLocaleDateString('bn-BD')}</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-col text-left text-xs">
                        <span>{u.phone}</span>
                        <span className="text-slate-400 mt-0.5">{u.email}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      {isEditing ? (
                        <select
                          value={selectedRole}
                          onChange={(e) => setSelectedRole(e.target.value)}
                          className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-clay-500 focus:outline-none"
                        >
                          <option value="donor">দাতা (Donor)</option>
                          <option value="team_leader">টিম লিডার (TL)</option>
                          <option value="team_leader_head">প্রধান সমন্বয়কারী (Head)</option>
                        </select>
                      ) : (
                        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                          u.role === 'team_leader_head' 
                            ? 'bg-slate-900 text-white' 
                            : u.role === 'team_leader' 
                              ? 'bg-clay-500 text-white' 
                              : 'bg-slate-100 text-slate-700'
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
                          className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-clay-500 focus:outline-none"
                        >
                          <option value="">টিম লিডার নির্বাচন...</option>
                          {teamLeaders
                            .filter((l) => l._id !== u._id) // Cannot assign self
                            .map((leader) => (
                              <option key={leader._id} value={leader._id}>
                                {leader.name}
                              </option>
                            ))}
                        </select>
                      ) : (
                        <span className="text-xs text-slate-600">
                          {u.role === 'donor' 
                            ? u.teamLeaderId?.name || 'অ্যাসাইন করা নেই' 
                            : 'প্রযোজ্য নয়'}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {isEditing ? (
                        <div className="flex justify-end gap-1.5">
                          <button
                            onClick={() => handleUpdate(u._id)}
                            className="p-2 bg-emerald-500 text-white hover:bg-emerald-600 rounded-xl transition shadow-sm"
                            title="সংরক্ষণ করুন"
                          >
                            <Save className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setUpdatingUserId(null)}
                            className="px-2.5 py-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg text-xs font-semibold"
                          >
                            বাতিল
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleEditClick(u)}
                          className="px-3 py-1.5 bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-150 rounded-xl text-xs font-semibold transition"
                        >
                          পরিবর্তন করুন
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
