import type { Bet, AppSettings } from '../types';

export interface BackupData {
  version: 1;
  exportedAt: string;
  settings: AppSettings;
  bets: Bet[];
}

const BETS_KEY = 'strategy_tracker_bets';
const SETTINGS_KEY = 'strategy_tracker_settings';
const LOCK_KEY = 'strategy_tracker_unlocked';
const DEMO_BETS_KEY = 'strategy_tracker_demo_bets';

export function getBets(): Bet[] {
  try {
    const raw = localStorage.getItem(BETS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as Bet[];
  } catch {
    return [];
  }
}

export function saveBets(bets: Bet[]): void {
  localStorage.setItem(BETS_KEY, JSON.stringify(bets));
}

export function getDemoBets(): Bet[] {
  try {
    const raw = localStorage.getItem(DEMO_BETS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as Bet[];
  } catch {
    return [];
  }
}

export function saveDemoBets(bets: Bet[]): void {
  localStorage.setItem(DEMO_BETS_KEY, JSON.stringify(bets));
}

export function getSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { startingBankroll: 50, demoMode: false };
    return JSON.parse(raw) as AppSettings;
  } catch {
    return { startingBankroll: 50, demoMode: false };
  }
}

export function saveSettings(settings: AppSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function isUnlocked(): boolean {
  return localStorage.getItem(LOCK_KEY) === 'true';
}

export function setUnlocked(val: boolean): void {
  if (val) {
    localStorage.setItem(LOCK_KEY, 'true');
  } else {
    localStorage.removeItem(LOCK_KEY);
  }
}

function todayStr(): string {
  return new Date().toISOString().split('T')[0];
}

function triggerDownload(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportJSON(): void {
  const backup: BackupData = {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: getSettings(),
    bets: getBets(),
  };
  triggerDownload(
    JSON.stringify(backup, null, 2),
    `strategy-tracker-backup-${todayStr()}.json`,
    'application/json'
  );
}

const CSV_FIELDS: { key: keyof Bet; label: string }[] = [
  { key: 'date', label: 'Date' },
  { key: 'league', label: 'League' },
  { key: 'match', label: 'Match' },
  { key: 'weakestTeam', label: 'Weakest Team' },
  { key: 'status', label: 'Status' },
  { key: 'noProb', label: 'No Probability' },
  { key: 'favDrawGap', label: 'Fav-Draw Gap' },
  { key: 'edgeScore', label: 'Edge Score' },
  { key: 'price', label: 'Price' },
  { key: 'idealStake', label: 'Ideal Stake' },
  { key: 'realStake', label: 'Real Stake' },
  { key: 'kalshiFee', label: 'Kalshi Fee' },
  { key: 'payoutIfWin', label: 'Payout If Win' },
  { key: 'profitLoss', label: 'Profit/Loss' },
  { key: 'roiOnStake', label: 'ROI On Stake' },
  { key: 'notes', label: 'Notes' },
];

function csvCell(val: unknown): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportCSV(): void {
  const bets = getBets();
  const header = CSV_FIELDS.map(f => f.label).join(',');
  const rows = bets.map(bet =>
    CSV_FIELDS.map(f => csvCell(bet[f.key])).join(',')
  );
  triggerDownload(
    [header, ...rows].join('\n'),
    `strategy-tracker-bets-${todayStr()}.csv`,
    'text/csv'
  );
}

export function validateBackup(raw: unknown): raw is BackupData {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1) return false;
  if (!obj.settings || typeof obj.settings !== 'object') return false;
  const s = obj.settings as Record<string, unknown>;
  if (typeof s.startingBankroll !== 'number') return false;
  if (!Array.isArray(obj.bets)) return false;
  return true;
}

export function restoreBackup(data: BackupData): void {
  saveBets(data.bets);
  saveSettings(data.settings);
}
