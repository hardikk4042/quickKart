// src/admin/AdminUsers.jsx
import { useEffect, useState, useCallback } from 'react';
import {
  Users, Plus, Search, Pencil, Trash2, X, Shield, Store, Truck, User as UserIcon, CheckCircle2, Ban,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { adminAPI } from '@services/admin.api';
import useAuthStore from '@store/authStore';
import { formatDate } from '@utils/format';

const ROLE_OPTIONS = [
  { value: 'CUSTOMER', label: 'Customer', badge: 'bg-blue-50 text-blue-700 border-blue-200', icon: UserIcon },
  { value: 'STORE_MANAGER', label: 'Store Manager', badge: 'bg-purple-50 text-purple-700 border-purple-200', icon: Store },
  { value: 'DELIVERY_PARTNER', label: 'Delivery Partner', badge: 'bg-amber-50 text-amber-700 border-amber-200', icon: Truck },
  { value: 'ADMIN', label: 'Admin', badge: 'bg-[#0D0D0D] text-[#C7F249] border-[#0D0D0D]', icon: Shield },
];

const ROLE_META = Object.fromEntries(ROLE_OPTIONS.map((r) => [r.value, r]));

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  password: '',
  role: 'CUSTOMER',
  isActive: true,
  isEmailVerified: true,
};

export default function AdminUsers() {
  const { user: currentUser } = useAuthStore();
  const [users, setUsers] = useState([]);
  const [summary, setSummary] = useState({ CUSTOMER: 0, STORE_MANAGER: 0, DELIVERY_PARTNER: 0, ADMIN: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const loadUsers = useCallback(async () => {
    try {
      setLoading(true);
      const data = await adminAPI.listUsers({
        search: search.trim() || undefined,
        role: roleFilter || undefined,
        limit: 100,
      });
      setUsers(data.users || []);
      if (data.summary) setSummary(data.summary);
    } catch (err) {
      toast.error(err.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter]);

  useEffect(() => {
    document.title = 'Manage Users — QuickKart Admin';
    const timer = setTimeout(loadUsers, 180);
    return () => clearTimeout(timer);
  }, [loadUsers]);

  const openAddModal = () => {
    setEditingUser(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (u) => {
    setEditingUser(u);
    setForm({
      name: u.name || '',
      email: u.email || '',
      phone: u.phone || '',
      password: '',
      role: u.role || 'CUSTOMER',
      isActive: u.isActive ?? true,
      isEmailVerified: u.isEmailVerified ?? true,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) {
      toast.error('Name and email are required');
      return;
    }
    if (!editingUser && form.password.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }

    setSubmitting(true);
    try {
      if (editingUser) {
        const payload = {
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim() || null,
          role: form.role,
          isActive: form.isActive,
          isEmailVerified: form.isEmailVerified,
        };
        if (form.password.trim()) payload.password = form.password.trim();
        await adminAPI.updateUser(editingUser.id, payload);
        toast.success(`Updated user ${form.name.trim()}`);
      } else {
        await adminAPI.createUser({
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim() || null,
          password: form.password,
          role: form.role,
          isActive: form.isActive,
          isEmailVerified: form.isEmailVerified,
        });
        toast.success(`Created user ${form.name.trim()}`);
      }
      setModalOpen(false);
      await loadUsers();
    } catch (err) {
      toast.error(err.message || 'Failed to save user');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (u) => {
    try {
      await adminAPI.updateUser(u.id, { isActive: !u.isActive });
      toast.success(`${u.name} ${!u.isActive ? 'activated' : 'suspended'}`);
      loadUsers();
    } catch (err) {
      toast.error(err.message || 'Could not update status');
    }
  };

  const handleDelete = async (u) => {
    if (!window.confirm(`Delete user "${u.name}" (${u.email})? This cannot be undone.`)) {
      return;
    }
    setDeletingId(u.id);
    try {
      await adminAPI.deleteUser(u.id);
      toast.success(`Deleted ${u.name}`);
      await loadUsers();
    } catch (err) {
      toast.error(err.message || 'Could not delete user');
    } finally {
      setDeletingId(null);
    }
  };

  const totalCount =
    (summary.CUSTOMER || 0) +
    (summary.STORE_MANAGER || 0) +
    (summary.DELIVERY_PARTNER || 0) +
    (summary.ADMIN || 0);

  return (
    <div className="space-y-6 page-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono-num text-[10px] font-bold uppercase tracking-widest text-dark-400 mb-1">
            ACCESS &amp; ACCOUNTS
          </p>
          <h1 className="font-display text-3xl font-bold text-dark-900">
            Manage <span className="font-serif-italic font-normal text-4xl text-dark-700">Users</span>
          </h1>
          <p className="text-dark-400 text-sm mt-1">
            View, add, update roles/status, and remove platform users ({totalCount} registered).
          </p>
        </div>
        <button
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0D0D0D] text-white hover:bg-[#C7F249] hover:text-[#0D0D0D] font-bold text-xs transition-colors shadow-sm self-start sm:self-auto"
        >
          <Plus size={15} /> Add User
        </button>
      </div>

      {/* Role summary pills */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {ROLE_OPTIONS.map((r) => {
          const Icon = r.icon;
          const active = roleFilter === r.value;
          return (
            <button
              key={r.value}
              type="button"
              onClick={() => setRoleFilter(active ? '' : r.value)}
              className={`text-left rounded-[20px] p-4 border transition-all ${
                active
                  ? 'bg-[#0D0D0D] text-white border-[#0D0D0D]'
                  : 'bg-white border-black/[0.07] hover:border-black/20'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className={`text-[11px] font-bold uppercase tracking-wider ${active ? 'text-[#C7F249]' : 'text-dark-400'}`}>
                  {r.label}s
                </span>
                <Icon size={15} className={active ? 'text-[#C7F249]' : 'text-dark-400'} />
              </div>
              <p className="font-mono-num text-2xl font-bold">{summary[r.value] || 0}</p>
            </button>
          );
        })}
      </div>

      {/* Search & filter bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-dark-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or phone..."
            className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white border border-black/[0.08] text-sm outline-none focus:border-[#0D0D0D]"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-4 py-2.5 rounded-full bg-white border border-black/[0.08] text-sm font-medium outline-none"
        >
          <option value="">All Roles</option>
          {ROLE_OPTIONS.map((r) => (
            <option key={r.value} value={r.value}>{r.label}</option>
          ))}
        </select>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-[24px] border border-black/[0.07] shadow-[0_4px_20px_rgba(0,0,0,0.03)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-black/[0.06] text-[11px] font-mono-num uppercase tracking-wider text-dark-400 text-left">
                <th className="px-5 py-3.5">User</th>
                <th className="px-5 py-3.5">Phone</th>
                <th className="px-5 py-3.5">Role</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Orders</th>
                <th className="px-5 py-3.5">Joined</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-dark-400">
                    Loading users from PostgreSQL...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-dark-400">
                    No matching users found.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const roleInfo = ROLE_META[u.role] || ROLE_META.CUSTOMER;
                  const isSelf = currentUser?.id === u.id || currentUser?.userId === u.id;
                  return (
                    <tr key={u.id} className="hover:bg-black/[0.015] transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-dark-900 text-[#C7F249] flex items-center justify-center font-bold text-xs flex-shrink-0">
                            {u.name?.[0]?.toUpperCase() || 'U'}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-dark-900 truncate flex items-center gap-1.5">
                              {u.name}
                              {isSelf && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/[0.06] text-dark-500 font-medium">
                                  You
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-dark-400 truncate">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-dark-600 font-mono-num text-xs">
                        {u.phone || '—'}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${roleInfo.badge}`}>
                          {roleInfo.label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => handleToggleActive(u)}
                          title={isSelf ? 'Current admin account' : 'Click to toggle active status'}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                            u.isActive
                              ? 'bg-green-50 text-green-700 hover:bg-green-100'
                              : 'bg-red-50 text-red-700 hover:bg-red-100'
                          } disabled:opacity-60`}
                        >
                          {u.isActive ? <CheckCircle2 size={12} /> : <Ban size={12} />}
                          {u.isActive ? 'Active' : 'Suspended'}
                        </button>
                      </td>
                      <td className="px-5 py-3.5 font-mono-num font-semibold text-dark-800">
                        {u._count?.orders ?? 0}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-dark-400">
                        {formatDate(u.createdAt)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            className="p-2 rounded-xl hover:bg-black/[0.06] text-dark-600 hover:text-dark-900 transition-colors"
                            title="Edit user"
                            aria-label={`Edit ${u.name}`}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            disabled={isSelf || deletingId === u.id}
                            onClick={() => handleDelete(u)}
                            className="p-2 rounded-xl hover:bg-red-50 text-dark-400 hover:text-red-600 disabled:opacity-40 transition-colors"
                            title={isSelf ? 'Cannot delete current session account' : 'Delete user'}
                            aria-label={`Delete ${u.name}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-[28px] max-w-md w-full p-6 shadow-2xl border border-black/[0.08]">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#0D0D0D] text-[#C7F249] flex items-center justify-center">
                  <Users size={16} />
                </div>
                <h2 className="font-display text-xl font-bold text-dark-900">
                  {editingUser ? 'Edit User' : 'Add New User'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-black/[0.05]"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-dark-600 block mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Enter full name"
                  className="input-field"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-dark-600 block mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  placeholder="user@quickkart.com"
                  className="input-field"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-dark-600 block mb-1">Phone</label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                    placeholder="+91 9876543210"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-dark-600 block mb-1">Role *</label>
                  <select
                    value={form.role}
                    onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
                    className="input-field"
                  >
                    {ROLE_OPTIONS.map((r) => (
                      <option key={r.value} value={r.value}>{r.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-dark-600 block mb-1">
                  {editingUser ? 'New Password (leave blank to keep unchanged)' : 'Password *'}
                </label>
                <input
                  type="password"
                  required={!editingUser}
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  placeholder={editingUser ? 'Optional (min 6 chars)' : 'Minimum 6 characters'}
                  className="input-field"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-dark-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                    className="rounded accent-[#0D0D0D]"
                  />
                  Account Active
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-dark-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isEmailVerified}
                    onChange={(e) => setForm((f) => ({ ...f, isEmailVerified: e.target.checked }))}
                    className="rounded accent-[#0D0D0D]"
                  />
                  Email Verified
                </label>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-secondary flex-1 py-2.5 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary flex-1 py-2.5 text-sm disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingUser ? 'Save Changes' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
