import { useState, useRef } from 'react';
import { Settings, LogOut, RefreshCw, BarChart3, X, Download, Upload, FileJson, FileText, CheckCircle, AlertCircle } from 'lucide-react';
import { exportJSON, exportCSV, validateBackup } from '../utils/storage';
import type { BackupData } from '../utils/storage';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';

interface Props {
  onLock: () => void;
  cloudBadge?: React.ReactNode;
  userEmail?: string;
}

type BackupStatus = { type: 'success' | 'error'; message: string } | null;

export default function Header({ onLock: _onLock, cloudBadge, userEmail }: Props) {
  const { settings, setSettings, regenerateDemo, restoreData } = useApp();
  const { logOut } = useAuth();
  const [showSettings, setShowSettings] = useState(false);
  const [startingBankrollInput, setStartingBankrollInput] = useState(
    String(settings.startingBankroll)
  );
  const [importConfirm, setImportConfirm] = useState<BackupData | null>(null);
  const [backupStatus, setBackupStatus] = useState<BackupStatus>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function handleToggleDemo() {
    setSettings({ ...settings, demoMode: !settings.demoMode });
  }

  function handleSaveSettings() {
    const val = parseFloat(startingBankrollInput);
    if (!isNaN(val) && val > 0) {
      setSettings({ ...settings, startingBankroll: val });
    }
    setShowSettings(false);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const parsed = JSON.parse(ev.target?.result as string);
        if (!validateBackup(parsed)) {
          setBackupStatus({ type: 'error', message: 'Invalid backup file.' });
          return;
        }
        setImportConfirm(parsed);
      } catch {
        setBackupStatus({ type: 'error', message: 'Invalid backup file.' });
      }
      if (fileRef.current) fileRef.current.value = '';
    };
    reader.readAsText(file);
  }

  function handleConfirmImport() {
    if (!importConfirm) return;
    restoreData(importConfirm);
    setImportConfirm(null);
    setBackupStatus({ type: 'success', message: `Restored ${importConfirm.bets.length} bet${importConfirm.bets.length !== 1 ? 's' : ''} successfully.` });
    setStartingBankrollInput(String(importConfirm.settings.startingBankroll));
  }

  return (
    <>
      <header className="sticky top-0 z-40 backdrop-blur-md border-b border-white/5" style={{ background: 'rgba(11,16,32,0.92)' }}>
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          {/* Logo + name */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
              style={{
                background: 'linear-gradient(135deg, #2563eb 0%, #7c3aed 100%)',
                boxShadow: '0 4px 12px rgba(124, 58, 237, 0.4)',
              }}
            >
              <BarChart3 className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-bold text-white text-base tracking-tight truncate">Strategy Tracker</span>
          </div>

          {/* Right side */}
          <div className="flex items-center gap-1.5 shrink-0">
            {cloudBadge}
            {settings.demoMode && (
              <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold"
                style={{ color: '#f59e0b', background: 'rgba(245,158,11,0.12)', borderColor: 'rgba(245,158,11,0.25)' }}>
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                Demo
              </div>
            )}
            {userEmail && (
              <span className="hidden md:block text-xs text-slate-500 max-w-[120px] truncate">{userEmail}</span>
            )}
            <button
              onClick={() => setShowSettings(true)}
              className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-400 hover:text-white transition"
              style={{ background: 'transparent' }}
              onMouseEnter={e => (e.currentTarget.style.background = 'rgba(124,58,237,0.12)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              aria-label="Settings"
            >
              <Settings className="w-[18px] h-[18px]" />
            </button>
            <button
              onClick={() => logOut()}
              className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-400 hover:text-white transition"
              style={{ background: 'transparent' }}
              onMouseEnter={e => (e.currentTarget.style.background = 'rgba(239,68,68,0.12)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              aria-label="Sign Out"
              title="Sign Out"
            >
              <LogOut className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>
      </header>

      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/70 backdrop-blur-sm">
          <div className="glass-card rounded-t-2xl sm:rounded-2xl p-6 w-full sm:max-w-sm space-y-5 pb-safe max-h-[92dvh] overflow-y-auto"
            style={{ borderColor: 'rgba(124,58,237,0.2)', boxShadow: '0 0 40px rgba(124,58,237,0.15)' }}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">Settings</h2>
              <button onClick={() => setShowSettings(false)} className="w-8 h-8 flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="label">Starting Bankroll ($)</label>
              <input
                type="number"
                value={startingBankrollInput}
                onChange={e => setStartingBankrollInput(e.target.value)}
                className="input-field w-full text-base"
                min="1"
                step="0.01"
              />
              <p className="text-xs text-slate-500 mt-1.5">Used for ROI calculations and theoretical growth</p>
            </div>

            <div className="flex items-center justify-between p-4 rounded-xl bg-white/5 border border-white/10">
              <div>
                <p className="text-sm font-medium text-white">Demo Mode</p>
                <p className="text-xs text-slate-400 mt-0.5">Show sample data without affecting real bets</p>
              </div>
              <button
                onClick={handleToggleDemo}
                className="relative w-12 h-6 rounded-full transition-colors shrink-0 ml-4"
                style={{
                  background: settings.demoMode
                    ? 'linear-gradient(135deg, #2563eb 0%, #7c3aed 100%)'
                    : 'rgba(255,255,255,0.15)',
                }}
              >
                <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${settings.demoMode ? 'translate-x-6' : ''}`} />
              </button>
            </div>

            {settings.demoMode && (
              <button
                onClick={() => regenerateDemo()}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-medium transition"
              >
                <RefreshCw className="w-4 h-4" />
                Reset Demo Data
              </button>
            )}

            {/* Data Backup */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Download className="w-3.5 h-3.5 text-slate-400" />
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Data Backup</p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={exportJSON}
                  className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium transition"
                  style={{ background: 'rgba(37,99,235,0.12)', border: '1px solid rgba(37,99,235,0.25)', color: '#60a5fa' }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'rgba(37,99,235,0.22)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'rgba(37,99,235,0.12)')}
                >
                  <FileJson className="w-4 h-4 shrink-0" />
                  Export JSON
                </button>
                <button
                  onClick={exportCSV}
                  className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium transition"
                  style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.25)', color: '#34d399' }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'rgba(16,185,129,0.2)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'rgba(16,185,129,0.1)')}
                >
                  <FileText className="w-4 h-4 shrink-0" />
                  Export CSV
                </button>
              </div>

              <input
                ref={fileRef}
                type="file"
                accept=".json"
                className="hidden"
                onChange={handleFileChange}
              />
              <button
                onClick={() => { setBackupStatus(null); fileRef.current?.click(); }}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium transition"
                style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#94a3b8' }}
                onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.1)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.05)')}
              >
                <Upload className="w-4 h-4 shrink-0" />
                Import JSON Backup
              </button>

              {/* Import confirmation */}
              {importConfirm && (
                <div className="rounded-xl p-3.5 space-y-3" style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)' }}>
                  <p className="text-xs font-semibold text-amber-400">Replace current data?</p>
                  <p className="text-xs text-slate-400">
                    This will replace your current bets ({importConfirm.bets.length} bet{importConfirm.bets.length !== 1 ? 's' : ''}) and settings with the imported backup.
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={handleConfirmImport}
                      className="flex-1 py-2 rounded-lg text-xs font-semibold text-white transition"
                      style={{ background: 'linear-gradient(135deg, #2563eb 0%, #7c3aed 100%)' }}
                    >
                      Confirm
                    </button>
                    <button
                      onClick={() => setImportConfirm(null)}
                      className="flex-1 py-2 rounded-lg text-xs font-semibold text-slate-400 bg-white/8 hover:bg-white/12 transition"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Status message */}
              {backupStatus && (
                <div className={`flex items-center gap-2 p-3 rounded-xl text-xs font-medium ${
                  backupStatus.type === 'success'
                    ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400'
                    : 'bg-red-500/10 border border-red-500/20 text-red-400'
                }`}>
                  {backupStatus.type === 'success'
                    ? <CheckCircle className="w-4 h-4 shrink-0" />
                    : <AlertCircle className="w-4 h-4 shrink-0" />}
                  {backupStatus.message}
                </div>
              )}
            </div>

            <button onClick={handleSaveSettings} className="w-full btn-primary py-3 text-sm font-semibold">
              Save Settings
            </button>
          </div>
        </div>
      )}
    </>
  );
}
