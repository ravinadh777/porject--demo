import React, { useState, useEffect, useCallback } from 'react';

const API = `${process.env.REACT_APP_API_BASE || ''}/api/users`;

const Btn = ({ onClick, color = '#6366f1', children, style = {} }) => (
  <button onClick={onClick} style={{
    padding: '8px 16px', borderRadius: 8, background: color, color: '#fff',
    fontSize: 13, fontWeight: 500, cursor: 'pointer', border: 'none',
    transition: 'opacity 0.15s', ...style,
  }}
    onMouseOver={e => e.target.style.opacity = '0.85'}
    onMouseOut={e => e.target.style.opacity = '1'}
  >{children}</button>
);

const Modal = ({ title, onClose, children }) => (
  <div style={{
    position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex',
    alignItems: 'center', justifyContent: 'center', zIndex: 999,
  }} onClick={onClose}>
    <div style={{
      background: 'var(--surface)', border: '1px solid var(--border)',
      borderRadius: 'var(--radius)', padding: 24, width: 420, maxWidth: '90vw',
    }} onClick={e => e.stopPropagation()}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h3 style={{ fontSize: 16, fontWeight: 600 }}>{title}</h3>
        <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text2)', fontSize: 20, cursor: 'pointer' }}>×</button>
      </div>
      {children}
    </div>
  </div>
);

const EMPTY_FORM = { name: '', email: '', role: 'User', department: '' };

export default function UserList() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null); // null | 'add' | 'edit'
  const [form, setForm] = useState(EMPTY_FORM);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch(API);
      const d = await r.json();
      setUsers(d.users || d || []);
    } catch { setError('Failed to fetch users'); }
    setLoading(false);
  }, []);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const openAdd = () => { setForm(EMPTY_FORM); setModal('add'); setError(''); };
  const openEdit = (u) => {
    setForm({ name: u.name, email: u.email, role: u.role || 'User', department: u.department || '' });
    setEditId(u._id);
    setModal('edit');
    setError('');
  };

  const handleSubmit = async () => {
    if (!form.name.trim() || !form.email.trim()) { setError('Name and email are required'); return; }
    setSaving(true);
    try {
      const url = modal === 'edit' ? `${API}/${editId}` : API;
      const method = modal === 'edit' ? 'PUT' : 'POST';
      const r = await fetch(url, {
        method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form),
      });
      if (!r.ok) throw new Error('Request failed');
      setModal(null);
      fetchUsers();
    } catch { setError('Failed to save user'); }
    setSaving(false);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this user?')) return;
    try {
      await fetch(`${API}/${id}`, { method: 'DELETE' });
      fetchUsers();
    } catch { setError('Failed to delete user'); }
  };

  const filtered = users.filter(u =>
    u.name?.toLowerCase().includes(search.toLowerCase()) ||
    u.email?.toLowerCase().includes(search.toLowerCase())
  );

  const roleColor = (r) => ({
    Admin: '#ef4444', Manager: '#f59e0b', User: '#6366f1', Engineer: '#38bdf8',
  }[r] || '#94a3b8');

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 4 }}>User Management</h1>
          <p style={{ color: 'var(--text2)', fontSize: 14 }}>{users.length} total users</p>
        </div>
        <Btn onClick={openAdd}>+ Add User</Btn>
      </div>

      <div style={{ marginBottom: 16 }}>
        <input
          placeholder="🔍  Search users by name or email..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ maxWidth: 360 }}
        />
      </div>

      {error && (
        <div style={{ background: '#ef444422', border: '1px solid #ef4444', borderRadius: 8, padding: '10px 14px', marginBottom: 16, fontSize: 14, color: '#ef4444' }}>
          {error}
        </div>
      )}

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', overflow: 'hidden' }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--text2)' }}>Loading users...</div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--text2)' }}>
            {users.length === 0 ? '👤 No users yet. Add your first user!' : 'No users match your search.'}
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                {['Name', 'Email', 'Role', 'Department', 'Actions'].map(h => (
                  <th key={h} style={{ padding: '12px 16px', textAlign: 'left', fontSize: 12, color: 'var(--text2)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((u, i) => (
                <tr key={u._id} style={{ borderBottom: i < filtered.length - 1 ? '1px solid var(--border)' : 'none', transition: 'background 0.1s' }}
                  onMouseOver={e => e.currentTarget.style.background = 'var(--surface2)'}
                  onMouseOut={e => e.currentTarget.style.background = ''}
                >
                  <td style={{ padding: '14px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{
                        width: 32, height: 32, borderRadius: '50%', background: 'var(--primary)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 13, fontWeight: 700, flexShrink: 0,
                      }}>{u.name?.charAt(0).toUpperCase()}</div>
                      <span style={{ fontWeight: 500 }}>{u.name}</span>
                    </div>
                  </td>
                  <td style={{ padding: '14px 16px', color: 'var(--text2)', fontSize: 14 }}>{u.email}</td>
                  <td style={{ padding: '14px 16px' }}>
                    <span style={{
                      padding: '3px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600,
                      background: `${roleColor(u.role)}22`, color: roleColor(u.role),
                    }}>{u.role || 'User'}</span>
                  </td>
                  <td style={{ padding: '14px 16px', color: 'var(--text2)', fontSize: 14 }}>{u.department || '—'}</td>
                  <td style={{ padding: '14px 16px' }}>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <Btn onClick={() => openEdit(u)} color="#334155" style={{ padding: '5px 12px' }}>Edit</Btn>
                      <Btn onClick={() => handleDelete(u._id)} color="#ef4444" style={{ padding: '5px 12px' }}>Delete</Btn>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modal && (
        <Modal title={modal === 'add' ? 'Add New User' : 'Edit User'} onClose={() => setModal(null)}>
          {['name', 'email', 'department'].map(f => (
            <div key={f} style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6, textTransform: 'capitalize' }}>{f}</label>
              <input
                value={form[f]}
                onChange={e => setForm(p => ({ ...p, [f]: e.target.value }))}
                placeholder={`Enter ${f}`}
                type={f === 'email' ? 'email' : 'text'}
              />
            </div>
          ))}
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>Role</label>
            <select value={form.role} onChange={e => setForm(p => ({ ...p, role: e.target.value }))}
              style={{ width: '100%', background: 'var(--surface2)', border: '1px solid var(--border)', color: 'var(--text)', borderRadius: 8, padding: '8px 12px', fontSize: 14 }}>
              {['Admin', 'Manager', 'Engineer', 'User'].map(r => <option key={r}>{r}</option>)}
            </select>
          </div>
          {error && <p style={{ color: '#ef4444', fontSize: 13, marginBottom: 12 }}>{error}</p>}
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <Btn onClick={() => setModal(null)} color="#334155">Cancel</Btn>
            <Btn onClick={handleSubmit} color="var(--primary)">{saving ? 'Saving...' : modal === 'add' ? 'Add User' : 'Save Changes'}</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}
