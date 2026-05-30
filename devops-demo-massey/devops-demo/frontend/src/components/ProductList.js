import React, { useState, useEffect, useCallback } from 'react';

const API = `${process.env.REACT_APP_API_BASE || ''}/api/products`;

const Btn = ({ onClick, color = '#6366f1', children, style = {} }) => (
  <button onClick={onClick} style={{
    padding: '8px 16px', borderRadius: 8, background: color, color: '#fff',
    fontSize: 13, fontWeight: 500, border: 'none', transition: 'opacity 0.15s', ...style,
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
      borderRadius: 'var(--radius)', padding: 24, width: 440, maxWidth: '90vw',
    }} onClick={e => e.stopPropagation()}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h3 style={{ fontSize: 16, fontWeight: 600 }}>{title}</h3>
        <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text2)', fontSize: 20, cursor: 'pointer' }}>×</button>
      </div>
      {children}
    </div>
  </div>
);

const CATEGORIES = ['Electronics', 'Clothing', 'Books', 'Food', 'Health', 'Sports', 'Other'];
const EMPTY_FORM = { name: '', description: '', price: '', category: 'Electronics', stock: '' };

export default function ProductList() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('All');

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch(API);
      const d = await r.json();
      setProducts(d.products || d || []);
    } catch { setError('Failed to fetch products'); }
    setLoading(false);
  }, []);

  useEffect(() => { fetchProducts(); }, [fetchProducts]);

  const openAdd = () => { setForm(EMPTY_FORM); setModal('add'); setError(''); };
  const openEdit = (p) => {
    setForm({ name: p.name, description: p.description || '', price: p.price, category: p.category || 'Other', stock: p.stock || 0 });
    setEditId(p._id);
    setModal('edit');
    setError('');
  };

  const handleSubmit = async () => {
    if (!form.name.trim() || !form.price) { setError('Name and price are required'); return; }
    setSaving(true);
    try {
      const url = modal === 'edit' ? `${API}/${editId}` : API;
      const method = modal === 'edit' ? 'PUT' : 'POST';
      const r = await fetch(url, {
        method, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, price: parseFloat(form.price), stock: parseInt(form.stock) || 0 }),
      });
      if (!r.ok) throw new Error('Request failed');
      setModal(null);
      fetchProducts();
    } catch { setError('Failed to save product'); }
    setSaving(false);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this product?')) return;
    try {
      await fetch(`${API}/${id}`, { method: 'DELETE' });
      fetchProducts();
    } catch { setError('Failed to delete product'); }
  };

  const catColor = (c) => ({
    Electronics: '#38bdf8', Clothing: '#f472b6', Books: '#a78bfa',
    Food: '#4ade80', Health: '#34d399', Sports: '#fb923c', Other: '#94a3b8',
  }[c] || '#94a3b8');

  const categories = ['All', ...CATEGORIES];
  let filtered = products.filter(p =>
    p.name?.toLowerCase().includes(search.toLowerCase()) ||
    p.description?.toLowerCase().includes(search.toLowerCase())
  );
  if (categoryFilter !== 'All') filtered = filtered.filter(p => p.category === categoryFilter);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 4 }}>Product Catalog</h1>
          <p style={{ color: 'var(--text2)', fontSize: 14 }}>{products.length} total products</p>
        </div>
        <Btn onClick={openAdd}>+ Add Product</Btn>
      </div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          placeholder="🔍  Search products..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ maxWidth: 300 }}
        />
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {categories.map(c => (
            <button key={c} onClick={() => setCategoryFilter(c)} style={{
              padding: '6px 14px', borderRadius: 20, fontSize: 12, fontWeight: 500,
              background: categoryFilter === c ? catColor(c) : 'var(--surface)',
              color: categoryFilter === c ? '#fff' : 'var(--text2)',
              border: `1px solid ${categoryFilter === c ? catColor(c) : 'var(--border)'}`,
              cursor: 'pointer', transition: 'all 0.15s',
            }}>{c}</button>
          ))}
        </div>
      </div>

      {error && (
        <div style={{ background: '#ef444422', border: '1px solid #ef4444', borderRadius: 8, padding: '10px 14px', marginBottom: 16, fontSize: 14, color: '#ef4444' }}>
          {error}
        </div>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', padding: 60, color: 'var(--text2)' }}>Loading products...</div>
      ) : filtered.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 60, color: 'var(--text2)', background: 'var(--surface)', borderRadius: 'var(--radius)', border: '1px solid var(--border)' }}>
          {products.length === 0 ? '📦 No products yet. Add your first product!' : 'No products match your search.'}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
          {filtered.map(p => (
            <div key={p._id} style={{
              background: 'var(--surface)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius)', padding: 18, display: 'flex', flexDirection: 'column', gap: 10,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <span style={{
                  padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 600,
                  background: `${catColor(p.category)}22`, color: catColor(p.category),
                }}>{p.category || 'Other'}</span>
                <span style={{ fontSize: 18, fontWeight: 700, color: '#4ade80' }}>${parseFloat(p.price || 0).toFixed(2)}</span>
              </div>
              <h3 style={{ fontSize: 15, fontWeight: 600 }}>{p.name}</h3>
              {p.description && <p style={{ fontSize: 13, color: 'var(--text2)', lineHeight: 1.5 }}>{p.description}</p>}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                <span style={{ fontSize: 12, color: 'var(--text2)' }}>
                  Stock: <strong style={{ color: p.stock > 10 ? '#4ade80' : p.stock > 0 ? '#f59e0b' : '#ef4444' }}>{p.stock ?? 0}</strong>
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <Btn onClick={() => openEdit(p)} color="#334155" style={{ padding: '4px 10px', fontSize: 12 }}>Edit</Btn>
                  <Btn onClick={() => handleDelete(p._id)} color="#ef4444" style={{ padding: '4px 10px', fontSize: 12 }}>Delete</Btn>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modal && (
        <Modal title={modal === 'add' ? 'Add Product' : 'Edit Product'} onClose={() => setModal(null)}>
          {[
            { key: 'name', label: 'Product Name', type: 'text' },
            { key: 'price', label: 'Price ($)', type: 'number' },
            { key: 'stock', label: 'Stock Quantity', type: 'number' },
          ].map(({ key, label, type }) => (
            <div key={key} style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>{label}</label>
              <input type={type} value={form[key]} onChange={e => setForm(p => ({ ...p, [key]: e.target.value }))} placeholder={`Enter ${label.toLowerCase()}`} />
            </div>
          ))}
          <div style={{ marginBottom: 14 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>Category</label>
            <select value={form.category} onChange={e => setForm(p => ({ ...p, category: e.target.value }))}
              style={{ width: '100%', background: 'var(--surface2)', border: '1px solid var(--border)', color: 'var(--text)', borderRadius: 8, padding: '8px 12px', fontSize: 14 }}>
              {CATEGORIES.map(c => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>Description</label>
            <textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
              placeholder="Product description..." rows={3}
              style={{ width: '100%', resize: 'vertical' }} />
          </div>
          {error && <p style={{ color: '#ef4444', fontSize: 13, marginBottom: 12 }}>{error}</p>}
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <Btn onClick={() => setModal(null)} color="#334155">Cancel</Btn>
            <Btn onClick={handleSubmit} color="var(--primary)">{saving ? 'Saving...' : modal === 'add' ? 'Add Product' : 'Save Changes'}</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}
