import { useEffect, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { apiUrl } from './lib/env';
import { PublicHome } from './pages/PublicHome';
import { AdminHome } from './pages/AdminHome';

export function App() {
  const [apiStatus, setApiStatus] = useState<string>('…');

  useEffect(() => {
    fetch(apiUrl('/api/health'))
      .then((r) => r.json())
      .then((d) => setApiStatus(d.ok ? 'API ok' : 'API error'))
      .catch(() => setApiStatus('API no alcanzable (¿wrangler dev?)'));
  }, []);

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link to="/">Rifa TyT</Link>
        <span className="muted">{apiStatus}</span>
      </header>
      <Routes>
        <Route path="/" element={<PublicHome />} />
        <Route path="/admin/*" element={<AdminHome />} />
      </Routes>
    </div>
  );
}