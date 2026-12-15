import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, supabaseConfigured } from './lib/supabase.ts';
import { cachedData, clearCache, deleteDraw, loadData, setGoal, type RawData } from './lib/data.ts';
import { buildDataset } from './lib/model.ts';
import { Login } from './components/Login.tsx';
import { Overview } from './components/Overview.tsx';
import { DrawsView } from './components/DrawsView.tsx';
import { ImportView } from './components/ImportView.tsx';
import { DetailSheet } from './components/DetailSheet.tsx';

type Tab = 'overview' | 'draws' | 'import';
const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'overview', label: 'Overview', icon: 'M4 13h6V4H4zm0 7h6v-5H4zm10 0h6v-9h-6zm0-16v5h6V4z' },
  { key: 'draws', label: 'Draws', icon: 'M7 3h10v2H7zm-2 4h14v2H5zm-1 4h16v10H4z' },
  { key: 'import', label: 'Import', icon: 'M11 4h2v9.17l3.59-3.58L18 11l-6 6-6-6 1.41-1.41L11 13.17zM5 19h14v2H5z' },
];

export function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [raw, setRaw] = useState<RawData | null>(() => cachedData());
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<Tab>('overview');
  const [detail, setDetail] = useState<string | null>(null);

  useEffect(() => {
    if (!supabaseConfigured) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setRaw(await loadData());
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!session) return;
    refresh();
    const onVis = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [session, refresh]);

  const ds = useMemo(() => (raw ? buildDataset(raw.draws, raw.results, raw.goals) : null), [raw]);

  if (!supabaseConfigured) {
    return (
      <div className="login">
        <div className="card login-card">
          <h1>Labs</h1>
          <p className="muted">Supabase isn't configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY and redeploy.</p>
        </div>
      </div>
    );
  }
  if (session === undefined) return <div className="splash" />;
  if (!session) return <Login />;

  const signOut = async () => {
    clearCache();
    setRaw(null);
    await supabase.auth.signOut();
  };

  const nav = (
    <nav className="tabs" aria-label="Sections">
      {TABS.map((t) => (
        <button key={t.key} className={`tab ${tab === t.key ? 'active' : ''}`} onClick={() => { setTab(t.key); window.scrollTo({ top: 0 }); }}
          aria-current={tab === t.key ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={t.icon} /></svg>
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  );

  return (
    <div className="app">
      <header className="topbar">
        <h1>{tab === 'overview' ? 'Labs' : tab === 'draws' ? 'Draws' : 'Import'}</h1>
        <div className="desktop-only">{nav}</div>
        <div className="topbar-actions">
          <button className={`icon-btn ${loading ? 'spin' : ''}`} onClick={refresh} aria-label="Refresh">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.65 6.35A7.95 7.95 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4z" /></svg>
          </button>
          <button className="icon-btn" onClick={signOut} aria-label="Sign out" title="Sign out">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 17l1.41-1.41L8.83 13H20v-2H8.83l2.58-2.59L10 7l-5 5zM4 5h8V3H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8v-2H4z" /></svg>
          </button>
        </div>
      </header>

      <main className="content">
        {error && <div className="card error">Couldn't refresh: {error}{raw ? ' Showing saved data.' : ''}</div>}
        {!ds ? (
          <div className="card empty">Loading…</div>
        ) : tab === 'overview' ? (
          <Overview ds={ds} onOpen={setDetail} />
        ) : tab === 'draws' ? (
          <DrawsView ds={ds} onOpen={setDetail} onDelete={async (id) => { await deleteDraw(id); await refresh(); }} />
        ) : (
          <ImportView onSaved={refresh} />
        )}
      </main>

      <div className="mobile-only">{nav}</div>

      {detail && ds && (
        <DetailSheet ds={ds} analyte={detail} onClose={() => setDetail(null)}
          onSaveGoal={async (a, t) => { await setGoal(a, t); await refresh(); }} />
      )}
    </div>
  );
}
