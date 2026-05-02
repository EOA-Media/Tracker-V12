import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppProvider } from './context/AppContext';
import LoginScreen from './components/LoginScreen';
import Header from './components/Header';
import Navigation from './components/Navigation';
import Calculator from './components/Calculator';
import BetSpreadsheet from './components/BetSpreadsheet';
import StatsDashboard from './components/StatsDashboard';
import { useApp } from './context/AppContext';
import { Cloud, Loader2, Upload, X, AlertTriangle } from 'lucide-react';
import { firebaseConfigMissing } from './lib/firebase';

type Tab = 'calculator' | 'bets' | 'stats';

function MigrationPrompt() {
  const { showMigrationPrompt, acceptMigration, declineMigration } = useApp();

  if (!showMigrationPrompt) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div
        className="glass-card rounded-2xl p-6 w-full max-w-sm space-y-4"
        style={{ borderColor: 'rgba(37,99,235,0.3)', boxShadow: '0 0 40px rgba(37,99,235,0.15)' }}
      >
        <div className="flex items-start gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: 'rgba(37,99,235,0.15)', border: '1px solid rgba(37,99,235,0.3)' }}
          >
            <Upload className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-white">Import local bets to cloud?</h3>
            <p className="text-sm text-slate-400 mt-1">
              You have bets saved locally. Upload them to your cloud account so they sync across all your devices.
            </p>
          </div>
        </div>
        <div className="flex gap-3">
          <button
            onClick={acceptMigration}
            className="flex-1 py-2.5 rounded-xl text-white text-sm font-semibold transition"
            style={{ background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)' }}
          >
            Upload to Cloud
          </button>
          <button
            onClick={declineMigration}
            className="flex items-center justify-center w-10 h-10 rounded-xl bg-white/8 hover:bg-white/12 text-slate-400 hover:text-white transition shrink-0"
            title="Skip"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

function CloudSyncBadge() {
  const { cloudReady } = useApp();

  return (
    <div
      className="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium"
      style={
        cloudReady
          ? { color: '#34d399', background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)' }
          : { color: '#94a3b8', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }
      }
    >
      {cloudReady
        ? <Cloud className="w-3 h-3" />
        : <Loader2 className="w-3 h-3 animate-spin" />}
      {cloudReady ? 'Synced' : 'Syncing...'}
    </div>
  );
}

function AppInner() {
  const [tab, setTab] = useState<Tab>('calculator');
  const { settings } = useApp();
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-navy-950">
      <Header onLock={() => {}} cloudBadge={<CloudSyncBadge />} userEmail={user?.email ?? undefined} />
      {settings.demoMode && (
        <div className="flex items-center justify-center gap-2 py-2 bg-amber-500/10 border-b border-amber-500/20 text-amber-400 text-xs font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
          Demo Mode Active — Showing sample data only
        </div>
      )}
      <Navigation activeTab={tab} onChange={setTab} />
      <main className="max-w-7xl mx-auto px-4 py-4 sm:py-6 pb-24 sm:pb-10">
        {tab === 'calculator' && <Calculator />}
        {tab === 'bets' && <BetSpreadsheet />}
        {tab === 'stats' && <StatsDashboard />}
      </main>
      <MigrationPrompt />
    </div>
  );
}

function AuthGate() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-navy-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
          <p className="text-slate-400 text-sm">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  return (
    <AppProvider>
      <AppInner />
    </AppProvider>
  );
}

function FirebaseConfigError() {
  return (
    <div className="min-h-screen bg-navy-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md text-center space-y-5">
        <div
          className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mx-auto"
          style={{ background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.3)' }}
        >
          <AlertTriangle className="w-8 h-8 text-red-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white mb-2">Configuration Error</h1>
          <p className="text-slate-400 text-sm leading-relaxed">
            Firebase environment variables are missing. Check Netlify env vars.
          </p>
        </div>
        <div
          className="rounded-xl p-4 text-left space-y-1.5"
          style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)' }}
        >
          <p className="text-xs font-semibold text-red-400 mb-2">Required variables:</p>
          {[
            'VITE_FIREBASE_API_KEY',
            'VITE_FIREBASE_AUTH_DOMAIN',
            'VITE_FIREBASE_PROJECT_ID',
            'VITE_FIREBASE_STORAGE_BUCKET',
            'VITE_FIREBASE_MESSAGING_SENDER_ID',
            'VITE_FIREBASE_APP_ID',
          ].map(k => (
            <p key={k} className="text-xs font-mono text-slate-400">{k}</p>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  if (firebaseConfigMissing) {
    return <FirebaseConfigError />;
  }

  return (
    <AuthProvider>
      <AuthGate />
    </AuthProvider>
  );
}
