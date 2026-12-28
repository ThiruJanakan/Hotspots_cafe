import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users,
  UserPlus,
  Edit2,
  Trash2,
  RotateCcw,
  Shield,
  Search,
  Archive,
  Power,
  X
} from 'lucide-react';
import { apiRequest } from '../../utils/api';
import { useUI } from '../Common/UIContext';

const UserManagement = ({ currentUser }) => {
  const { notify, confirmAction } = useUI();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [showArchived, setShowArchived] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState({
    username: '',
    full_name: '',
    email: '',
    role: 'staff',
    password: '',
    is_active: true
  });
  const [submitting, setSubmitting] = useState(false);

  const isManager = currentUser?.role === 'manager';

  const fetchUsers = useCallback(async () => {
    if (!isManager) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await apiRequest(`/auth/users?includeDeleted=${showArchived ? 'true' : 'false'}`);
      setUsers(Array.isArray(data) ? data : []);
    } catch (error) {
      notify.error(error.message || 'Failed to load user accounts.');
    } finally {
      setLoading(false);
    }
  }, [isManager, showArchived, notify]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  if (!isManager) {
    return (
      <div className="glass-card rounded-[36px] p-12 border border-white/10 max-w-xl mx-auto text-center space-y-4">
        <Shield size={44} className="text-gold-vibrant mx-auto opacity-60" />
        <h2 className="text-2xl font-serif font-black italic text-white uppercase">
          Manager Access Required
        </h2>
        <p className="text-xs text-white/50 leading-relaxed">
          User management is restricted to accounts with the <strong className="text-gold-vibrant">manager</strong> role.
          You can still update your own password from the Settings icon in the sidebar.
        </p>
      </div>
    );
  }

  const openCreateModal = () => {
    setEditingUser(null);
    setFormData({
      username: '',
      full_name: '',
      email: '',
      role: 'staff',
      password: '',
      is_active: true
    });
    setModalOpen(true);
  };

  const openEditModal = (u) => {
    setEditingUser(u);
    setFormData({
      username: u.username || '',
      full_name: u.full_name || '',
      email: u.email || '',
      role: u.role || 'staff',
      password: '',
      is_active: Boolean(u.is_active)
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editingUser && formData.username.trim().length < 3) {
      return notify.error('Username must be at least 3 characters.');
    }
    if (!editingUser && formData.password.length < 6) {
      return notify.error('Password must be at least 6 characters.');
    }
    if (editingUser && formData.password && formData.password.length < 6) {
      return notify.error('New password must be at least 6 characters.');
    }
    if (formData.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      return notify.error('Please enter a valid email address.');
    }

    setSubmitting(true);
    try {
      if (editingUser) {
        const payload = {
          full_name: formData.full_name.trim() || editingUser.username,
          email: formData.email.trim() || null,
          role: formData.role,
          is_active: formData.is_active
        };
        if (formData.password) payload.password = formData.password;
        await apiRequest(`/auth/users/${editingUser.id}`, { method: 'PUT', body: payload });
        notify.success(`Updated user "@${editingUser.username}".`);
      } else {
        await apiRequest('/auth/users', {
          method: 'POST',
          body: {
            username: formData.username.trim(),
            full_name: formData.full_name.trim() || formData.username.trim(),
            email: formData.email.trim() || undefined,
            role: formData.role,
            password: formData.password
          }
        });
        notify.success(`Created account "@${formData.username.trim()}".`);
      }
      setModalOpen(false);
      fetchUsers();
    } catch (error) {
      notify.error(error.message || 'Failed to save user.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (u) => {
    try {
      await apiRequest(`/auth/users/${u.id}/status`, {
        method: 'PATCH',
        body: { is_active: !u.is_active }
      });
      notify.info(`"@${u.username}" is now ${!u.is_active ? 'active' : 'inactive'}.`);
      fetchUsers();
    } catch (error) {
      notify.error(error.message || 'Failed to update status.');
    }
  };

  const handleSoftDelete = async (u) => {
    const ok = await confirmAction({
      title: 'Archive User Account?',
      message: `Soft-delete "@${u.username}"? They will lose portal access, while historical audit attribution remains preserved.`,
      confirmLabel: 'Archive User',
      variant: 'danger'
    });
    if (!ok) return;
    try {
      await apiRequest(`/auth/users/${u.id}`, { method: 'DELETE' });
      notify.success(`"@${u.username}" archived.`);
      fetchUsers();
    } catch (error) {
      notify.error(error.message || 'Failed to archive user.');
    }
  };

  const handleRestore = async (u) => {
    try {
      await apiRequest(`/auth/users/${u.id}/restore`, { method: 'PATCH' });
      notify.success(`"@${u.username}" restored and activated.`);
      fetchUsers();
    } catch (error) {
      notify.error(error.message || 'Failed to restore user.');
    }
  };

  const filteredUsers = users.filter((u) => {
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        (u.username || '').toLowerCase().includes(q) ||
        (u.full_name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-8 pb-24 max-w-[1600px] mx-auto">
      <div className="flex flex-wrap justify-between items-end gap-6">
        <div>
          <span className="text-[9px] font-black text-gold/50 uppercase tracking-[0.5em] block mb-2">
            Access Control & RBAC
          </span>
          <h1 className="text-4xl md:text-5xl font-serif font-black italic text-white uppercase tracking-tighter leading-none">
            User <span className="text-gold-vibrant not-italic">Management.</span>
          </h1>
          <p className="text-white/40 text-xs uppercase tracking-[0.25em] mt-2">
            Create, edit, activate/deactivate, reset passwords & archive staff/manager accounts
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="px-6 py-3.5 rounded-2xl bg-gold-vibrant text-black text-[10px] font-black uppercase tracking-widest flex items-center gap-2 hover:brightness-110 gold-glow"
        >
          <UserPlus size={16} /> Add User Account
        </button>
      </div>

      {/* Filters */}
      <div className="glass-card p-5 rounded-[28px] border border-white/10 flex flex-wrap items-center justify-between gap-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/30" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search username, full name or email..."
            className="w-full bg-black/50 border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white outline-none focus:border-gold-vibrant/50"
          />
        </div>

        <div className="flex items-center gap-2 bg-black/50 p-1 rounded-xl border border-white/10">
          {['all', 'manager', 'staff'].map((r) => (
            <button
              key={r}
              onClick={() => setRoleFilter(r)}
              className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider ${
                roleFilter === r ? 'bg-gold-vibrant text-black' : 'text-white/45 hover:text-white'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        <button
          onClick={() => setShowArchived((v) => !v)}
          className={`px-4 py-2.5 rounded-xl border text-[10px] font-black uppercase tracking-wider flex items-center gap-2 ${
            showArchived
              ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
              : 'bg-white/5 border-white/10 text-white/50 hover:text-white'
          }`}
        >
          <Archive size={13} /> {showArchived ? 'Showing Archived' : 'Show Archived'}
        </button>
      </div>

      {/* Table */}
      <div className="glass-card p-8 rounded-[36px] border border-white/10 overflow-x-auto">
        {loading ? (
          <p className="py-12 text-center text-xs uppercase tracking-[0.4em] text-white/30">Loading users...</p>
        ) : filteredUsers.length === 0 ? (
          <p className="py-12 text-center text-sm text-white/40">No user accounts match this filter.</p>
        ) : (
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-white/10 text-[10px] font-black text-white/30 uppercase tracking-widest">
                <th className="pb-4">User</th>
                <th className="pb-4">Email</th>
                <th className="pb-4">Role</th>
                <th className="pb-4 text-center">Status</th>
                <th className="pb-4">Created</th>
                <th className="pb-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-xs">
              {filteredUsers.map((u) => {
                const isSelf = u.id === currentUser?.id;
                const isArchived = Boolean(u.deleted_at);
                return (
                  <tr key={u.id} className={isArchived ? 'opacity-50' : 'hover:bg-white/[0.02]'}>
                    <td className="py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-gold-vibrant">
                          <Users size={15} />
                        </div>
                        <div>
                          <span className="font-bold text-white block">
                            {u.full_name || u.username}
                            {isSelf && <span className="ml-2 text-[9px] text-gold-vibrant uppercase">(You)</span>}
                          </span>
                          <span className="text-[11px] text-white/40">@{u.username}</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 text-white/55">{u.email || '—'}</td>
                    <td className="py-4">
                      <span
                        className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-wider border ${
                          u.role === 'manager'
                            ? 'bg-gold-vibrant/15 text-gold-vibrant border-gold-vibrant/30'
                            : 'bg-sky-500/10 text-sky-300 border-sky-500/20'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="py-4 text-center">
                      {isArchived ? (
                        <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 text-[9px] font-black uppercase">
                          Archived
                        </span>
                      ) : (
                        <span
                          className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase ${
                            u.is_active ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'
                          }`}
                        >
                          {u.is_active ? 'Active' : 'Inactive'}
                        </span>
                      )}
                    </td>
                    <td className="py-4 text-white/45">
                      {u.created_at ? new Date(u.created_at).toLocaleDateString() : '—'}
                    </td>
                    <td className="py-4 text-right">
                      <div className="inline-flex gap-2">
                        {!isArchived ? (
                          <>
                            <button
                              onClick={() => openEditModal(u)}
                              title="Edit User"
                              className="p-2 rounded-lg bg-white/5 text-gold-vibrant hover:bg-gold-vibrant hover:text-black"
                            >
                              <Edit2 size={13} />
                            </button>
                            {!isSelf && (
                              <>
                                <button
                                  onClick={() => handleToggleStatus(u)}
                                  title={u.is_active ? 'Deactivate' : 'Activate'}
                                  className="p-2 rounded-lg bg-white/5 text-white/60 hover:text-amber-300"
                                >
                                  <Power size={13} />
                                </button>
                                <button
                                  onClick={() => handleSoftDelete(u)}
                                  title="Archive User"
                                  className="p-2 rounded-lg bg-white/5 text-red-400 hover:bg-red-500 hover:text-white"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </>
                            )}
                          </>
                        ) : (
                          <button
                            onClick={() => handleRestore(u)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 text-[10px] font-bold flex items-center gap-1"
                          >
                            <RotateCcw size={12} /> Restore
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Create / Edit User Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-[220] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-xl"
            />
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="relative w-full max-w-md bg-[#0C0C0C] border border-white/10 rounded-[36px] p-8 shadow-2xl"
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-2xl font-serif font-black italic text-white uppercase">
                  {editingUser ? `Edit @${editingUser.username}` : 'Create Account'}
                </h3>
                <button
                  onClick={() => setModalOpen(false)}
                  className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSave} className="space-y-4">
                {!editingUser && (
                  <div>
                    <label className="text-[10px] font-black uppercase text-white/50 block mb-1">Username *</label>
                    <input
                      type="text"
                      value={formData.username}
                      onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                      placeholder="e.g. staff01"
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none"
                    />
                  </div>
                )}

                <div>
                  <label className="text-[10px] font-black uppercase text-white/50 block mb-1">Full Name</label>
                  <input
                    type="text"
                    value={formData.full_name}
                    onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                    placeholder="Cashier / Manager Name"
                    className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase text-white/50 block mb-1">Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="optional@mrshakers.com"
                    className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-black uppercase text-white/50 block mb-1">Role</label>
                    <select
                      value={formData.role}
                      disabled={editingUser?.id === currentUser?.id}
                      onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none disabled:opacity-50"
                    >
                      <option value="staff" className="bg-black">Staff</option>
                      <option value="manager" className="bg-black">Manager</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase text-white/50 block mb-1">
                      {editingUser ? 'Reset Password (optional)' : 'Password *'}
                    </label>
                    <input
                      type="password"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      placeholder={editingUser ? 'Leave blank to keep' : 'Min 6 characters'}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none"
                    />
                  </div>
                </div>

                {editingUser && editingUser.id !== currentUser?.id && (
                  <label className="flex items-center gap-2.5 text-xs text-white/75 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={formData.is_active}
                      onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                      className="w-4 h-4 accent-[#eec170]"
                    />
                    Account active
                  </label>
                )}

                <div className="flex gap-3 pt-3">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="flex-1 py-3.5 rounded-2xl bg-white/5 text-white/60 text-[10px] font-black uppercase"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 py-3.5 rounded-2xl bg-gold-vibrant text-black text-[10px] font-black uppercase"
                  >
                    {submitting ? 'Saving...' : 'Save Account'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default UserManagement;
