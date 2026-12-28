import React, { useState, useEffect, useCallback } from 'react';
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
      notify.error(error.message || 'Failed to load users.');
    } finally {
      setLoading(false);
    }
  }, [isManager, showArchived, notify]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  if (!isManager) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 max-w-lg mx-auto text-center space-y-3">
        <Shield size={40} className="text-amber-600 mx-auto" />
        <h2 className="text-lg font-bold text-slate-900">Manager Access Required</h2>
        <p className="text-xs text-slate-600">
          User management is restricted to <strong>manager</strong> accounts. You can update your own password from the header settings.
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
        notify.success(`Updated "@${editingUser.username}".`);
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
      message: `Archive "@${u.username}"? They will lose portal access while preserving audit history.`,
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
      notify.success(`"@${u.username}" restored.`);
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
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">User Management</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Create, edit, activate/deactivate, reset passwords, and archive staff/manager accounts
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold flex items-center gap-1.5"
        >
          <UserPlus size={15} /> Add User Account
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search username, full name or email..."
            className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3 py-2 text-xs outline-none focus:border-amber-500"
          />
        </div>

        <div className="flex gap-1 bg-slate-100 p-1 rounded-lg">
          {['all', 'manager', 'staff'].map((r) => (
            <button
              key={r}
              onClick={() => setRoleFilter(r)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize ${
                roleFilter === r ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        <button
          onClick={() => setShowArchived((v) => !v)}
          className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 ${
            showArchived
              ? 'bg-amber-50 border-amber-300 text-amber-800'
              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Archive size={13} /> {showArchived ? 'Archived On' : 'Show Archived'}
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <p className="py-12 text-center text-xs text-slate-400">Loading users...</p>
        ) : filteredUsers.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">No users match this filter.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-3">Email</th>
                  <th className="py-3 px-3">Role</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3">Created</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  const isArchived = Boolean(u.deleted_at);
                  return (
                    <tr key={u.id} className={isArchived ? 'bg-amber-50/40 opacity-70' : 'hover:bg-slate-50'}>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
                            <Users size={14} />
                          </div>
                          <div>
                            <span className="font-bold text-slate-900 block">
                              {u.full_name || u.username}
                              {isSelf && <span className="ml-1.5 text-[10px] text-amber-700">(You)</span>}
                            </span>
                            <span className="text-[11px] text-slate-500">@{u.username}</span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-600">{u.email || '—'}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                            u.role === 'manager' ? 'bg-amber-100 text-amber-800' : 'bg-sky-100 text-sky-800'
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        {isArchived ? (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-semibold uppercase">
                            Archived
                          </span>
                        ) : (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                              u.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {u.is_active ? 'Active' : 'Inactive'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-500">
                        {u.created_at ? new Date(u.created_at).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex gap-1.5">
                          {!isArchived ? (
                            <>
                              <button
                                onClick={() => openEditModal(u)}
                                title="Edit User"
                                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                              >
                                <Edit2 size={13} />
                              </button>
                              {!isSelf && (
                                <>
                                  <button
                                    onClick={() => handleToggleStatus(u)}
                                    title={u.is_active ? 'Deactivate' : 'Activate'}
                                    className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-amber-50 hover:text-amber-700"
                                  >
                                    <Power size={13} />
                                  </button>
                                  <button
                                    onClick={() => handleSoftDelete(u)}
                                    title="Archive User"
                                    className="p-1.5 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </>
                              )}
                            </>
                          ) : (
                            <button
                              onClick={() => handleRestore(u)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-semibold flex items-center gap-1"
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
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-[220] flex items-center justify-center p-4">
          <div onClick={() => setModalOpen(false)} className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs" />
          <div className="relative w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 shadow-2xl">
            <div className="flex justify-between items-center pb-3 border-b border-slate-200 mb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {editingUser ? `Edit @${editingUser.username}` : 'Create User Account'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="p-1.5 text-slate-400 hover:text-slate-700">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              {!editingUser && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Username *</label>
                  <input
                    type="text"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    placeholder="e.g. cashier01"
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-amber-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="optional@mrshakers.com"
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
                  <select
                    value={formData.role}
                    disabled={editingUser?.id === currentUser?.id}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none disabled:opacity-50"
                  >
                    <option value="staff">Staff</option>
                    <option value="manager">Manager</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {editingUser ? 'Reset Password (optional)' : 'Password *'}
                  </label>
                  <input
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder={editingUser ? 'Leave blank to keep' : 'Min 6 characters'}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                  />
                </div>
              </div>

              {editingUser && editingUser.id !== currentUser?.id && (
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_active}
                    onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                    className="w-4 h-4 accent-amber-500"
                  />
                  Account active
                </label>
              )}

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Save Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserManagement;
