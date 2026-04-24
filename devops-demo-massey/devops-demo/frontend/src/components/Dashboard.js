import React, { useState, useEffect } from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

const API_BASE = process.env.REACT_APP_API_BASE || '';

const StatCard = ({ title, value, subtitle, color = 'var(--primary)', icon }) => (
  <div style={{
    background: 'var(--surface)', border: '1px solid var(--border)',
    borderRadius: 'var(--radius)', padding: 20, position: 'relative', overflow: 'hidden',
  }}>
    <div style={{
      position: 'absolute', top: 0, left: 0, right: 0, height: 3,
      background: color, borderRadius: 'var(--radius) var(--radius) 0 0',
    }} />
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
      <div>
        <div style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 6 }}>{title}</div>
        <div style={{ fontSize: 28, fontWeight: 700, color }}>{value}</div>
        {subtitle && <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 4 }}>{subtitle}</div>}
      </div>
      <div style={{ fontSize: 28, opacity: 0.6 }}>{icon}</div>
    </div>
  </div>
);

const ServiceBadge = ({ name, status, port, tech }) => {
  const color = status === 'online' ? '#22c55e' : status === 'checking' ? '#f59e0b' : '#ef4444';
  return (
    <div style={{
      background: 'var(--surface)', border: `1px solid var(--border)`,
      borderRadius: 'var(--radius)', padding: 16, borderLeft: `4px solid ${color}`,
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <span style={{ fontWeight: 600, fontSize: 15 }}>{name}</span>
        <span style={{
          padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 600,
          background: `${color}22`, color,
        }}>{status.toUpperCase()}</span>
      </div>
      <div style={{ display: 'flex', gap: 12 }}>
        <span style={{ fontSize: 12, color: 'var(--text2)' }}>Port: <strong style={{ color: 'var(--text)' }}>{port}</strong></span>
        <span style={{ fontSize: 12, color: 'var(--text2)' }}>Stack: <strong style={{ color: 'var(--text)' }}>{tech}</strong></span>
      </div>
    </div>
  );
};

function generateChartData() {
  return Array.from({ length: 12 }, (_, i) => ({
    time: `${i * 5}m`,
    users: Math.floor(Math.random() * 80 + 20),
    products: Math.floor(Math.random() * 60 + 15),
  }));
}

export default function Dashboard({ health }) {
  const [stats, setStats] = useState({ users: 0, products: 0 });
  const [chartData] = useState(generateChartData);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const [ur, pr] = await Promise.all([
          fetch(`${API_BASE}/api/users`).then(r => r.json()).catch(() => ({ users: [] })),
          fetch(`${API_BASE}/api/products`).then(r => r.json()).catch(() => ({ products: [] })),
        ]);
        setStats({
          users: (ur.users || ur || []).length,
          products: (pr.products || pr || []).length,
        });
      } catch { /* ignore */ }
      setLoading(false);
    };
    fetchStats();
  }, []);

  const services = [
    { name: 'Frontend Service', status: 'online', port: '3000', tech: 'React.js' },
    { name: 'User Service', status: health.user, port: '5001', tech: 'Node.js + Express' },
    { name: 'Product Service', status: health.product, port: '5002', tech: 'Python + Flask' },
  ];

  const onlineCount = services.filter(s => s.status === 'online').length;

  return (
    <div>
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 26, fontWeight: 700, marginBottom: 4 }}>System Dashboard</h1>
        <p style={{ color: 'var(--text2)', fontSize: 14 }}>
          Real-time overview of all microservices and platform health
        </p>
      </div>

      {/* Stats Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 24 }}>
        <StatCard title="Total Users" value={loading ? '...' : stats.users} subtitle="Registered accounts" icon="👤" color="#6366f1" />
        <StatCard title="Total Products" value={loading ? '...' : stats.products} subtitle="In catalog" icon="📦" color="#38bdf8" />
        <StatCard title="Services Online" value={`${onlineCount}/3`} subtitle="Microservices" icon="🟢" color="#22c55e" />
        <StatCard title="Uptime" value="99.9%" subtitle="Last 30 days" icon="⏱" color="#f59e0b" />
      </div>

      {/* Charts */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16, marginBottom: 24 }}>
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: 20 }}>
          <h3 style={{ marginBottom: 16, fontSize: 15, fontWeight: 600 }}>API Request Simulation (Last 60 min)</h3>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="ug" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="pg" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="time" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text)' }} />
              <Area type="monotone" dataKey="users" stroke="#6366f1" fill="url(#ug)" name="User API" strokeWidth={2} />
              <Area type="monotone" dataKey="products" stroke="#38bdf8" fill="url(#pg)" name="Product API" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: 20 }}>
          <h3 style={{ marginBottom: 16, fontSize: 15, fontWeight: 600 }}>Tech Stack</h3>
          {[
            { label: 'React.js', color: '#61DAFB', pct: 92 },
            { label: 'Node.js', color: '#68A063', pct: 88 },
            { label: 'Python Flask', color: '#3776AB', pct: 85 },
            { label: 'MongoDB', color: '#47A248', pct: 90 },
            { label: 'Docker', color: '#2496ED', pct: 95 },
          ].map(({ label, color, pct }) => (
            <div key={label} style={{ marginBottom: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontSize: 13 }}>{label}</span>
                <span style={{ fontSize: 12, color: 'var(--text2)' }}>{pct}%</span>
              </div>
              <div style={{ background: 'var(--surface2)', borderRadius: 4, height: 6 }}>
                <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 4, transition: 'width 1s ease' }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Services */}
      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: 20 }}>
        <h3 style={{ marginBottom: 16, fontSize: 15, fontWeight: 600 }}>Microservices Status</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          {services.map(s => <ServiceBadge key={s.name} {...s} />)}
        </div>
      </div>

      {/* DevOps Tools */}
      <div style={{ marginTop: 16, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: 20 }}>
        <h3 style={{ marginBottom: 16, fontSize: 15, fontWeight: 600 }}>DevOps Toolchain</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {[
            { name: 'GitHub Actions', color: '#2088ff', icon: '⚡' },
            { name: 'SonarQube', color: '#4e9bcd', icon: '🔍' },
            { name: 'Docker', color: '#2496ED', icon: '🐳' },
            { name: 'Trivy', color: '#1904e5', icon: '🛡' },
            { name: 'Prometheus', color: '#e6522c', icon: '📈' },
            { name: 'Grafana', color: '#f46800', icon: '📊' },
            { name: 'Nginx', color: '#009639', icon: '🔀' },
            { name: 'Helm', color: '#0f1689', icon: '⛵' },
          ].map(({ name, color, icon }) => (
            <div key={name} style={{
              padding: '6px 14px', borderRadius: 20,
              border: `1px solid ${color}44`, background: `${color}11`,
              color, fontSize: 13, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 6,
            }}>
              <span>{icon}</span><span>{name}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
