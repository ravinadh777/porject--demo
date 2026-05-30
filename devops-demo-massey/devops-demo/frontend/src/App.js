import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, NavLink } from 'react-router-dom';
import Dashboard from './components/Dashboard';
import UserList from './components/UserList';
import ProductList from './components/ProductList';

const API_BASE = process.env.REACT_APP_API_BASE || '';

const NAV_ITEMS = [
  { path: '/', label: 'Dashboard', icon: '📊' },
  { path: '/users', label: 'Users', icon: '👥' },
  { path: '/products', label: 'Products', icon: '📦' },
];

export default function App() {
  const [health, setHealth] = useState({ user: 'checking', product: 'checking' });

  useEffect(() => {
    const check = async () => {
      const checkService = async (url) => {
        try {
          const r = await fetch(url, { signal: AbortSignal.timeout(3000) });
          return r.ok ? 'online' : 'error';
        } catch { return 'offline'; }
      };
      const [user, product] = await Promise.all([
        checkService(`${API_BASE}/api/users/health`),
        checkService(`${API_BASE}/api/products/health`),
      ]);
      setHealth({ user, product });
    };
    check();
    const id = setInterval(check, 15000);
    return () => clearInterval(id);
  }, []);

  const statusColor = (s) => s === 'online' ? '#22c55e' : s === 'checking' ? '#f59e0b' : '#ef4444';

  return (
    <Router>
      <div style={{ display: 'flex', minHeight: '100vh' }}>
        {/* Sidebar */}
        <aside style={{
          width: 240, background: 'var(--surface)', borderRight: '1px solid var(--border)',
          display: 'flex', flexDirection: 'column', padding: '24px 0', flexShrink: 0,
          position: 'fixed', top: 0, left: 0, height: '100vh', zIndex: 100,
        }}>
          <div style={{ padding: '0 20px 24px', borderBottom: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{
                width: 36, height: 36, borderRadius: 8, background: 'var(--primary)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18,
              }}>⚙</div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 15 }}>DevOps Demo</div>
                <div style={{ fontSize: 11, color: 'var(--text2)' }}>Microservices Platform</div>
              </div>
            </div>
          </div>

          <nav style={{ flex: 1, padding: '16px 12px' }}>
            {NAV_ITEMS.map(({ path, label, icon }) => (
              <NavLink key={path} to={path} end={path === '/'} style={({ isActive }) => ({
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '10px 12px', borderRadius: 8, marginBottom: 4,
                textDecoration: 'none', fontSize: 14, fontWeight: 500,
                color: isActive ? 'var(--text)' : 'var(--text2)',
                background: isActive ? 'var(--primary)' : 'transparent',
                transition: 'all 0.15s',
              })}>
                <span>{icon}</span><span>{label}</span>
              </NavLink>
            ))}
          </nav>

          {/* Service Health */}
          <div style={{ padding: '16px 20px', borderTop: '1px solid var(--border)' }}>
            <div style={{ fontSize: 11, color: 'var(--text2)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Service Health
            </div>
            {[
              { name: 'User Service', status: health.user },
              { name: 'Product Service', status: health.product },
            ].map(({ name, status }) => (
              <div key={name} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontSize: 13, color: 'var(--text2)' }}>{name}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <div style={{ width: 7, height: 7, borderRadius: '50%', background: statusColor(status) }} />
                  <span style={{ fontSize: 12, color: statusColor(status), textTransform: 'capitalize' }}>{status}</span>
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Main Content */}
        <main style={{ flex: 1, marginLeft: 240, padding: '32px', overflowY: 'auto', minHeight: '100vh' }}>
          <Routes>
            <Route path="/" element={<Dashboard health={health} />} />
            <Route path="/users" element={<UserList />} />
            <Route path="/products" element={<ProductList />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}
