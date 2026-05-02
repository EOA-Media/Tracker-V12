import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import type { Bet, AppSettings } from '../types';
import {
  getBets, saveBets, getSettings, saveSettings,
  getDemoBets, saveDemoBets, restoreBackup,
} from '../utils/storage';
import type { BackupData } from '../utils/storage';
import { generateDemoData } from '../utils/demoData';
import { computeProfitLoss } from '../utils/calculations';
import { useAuth } from './AuthContext';
import {
  fetchBets, fetchSettings,
  saveBetToCloud, updateBetInCloud, deleteBetFromCloud,
  uploadAllBets, clearAllBetsInCloud,
  saveSettingsToCloud,
} from '../lib/firestoreSync';

interface AppContextValue {
  bets: Bet[];
  settings: AppSettings;
  activeBets: Bet[];
  cloudReady: boolean;
  showMigrationPrompt: boolean;
  acceptMigration: () => void;
  declineMigration: () => void;
  addBet: (bet: Bet) => void;
  updateBet: (id: string, updates: Partial<Bet>) => void;
  deleteBet: (id: string) => void;
  clearBets: () => void;
  setSettings: (s: AppSettings) => void;
  regenerateDemo: () => void;
  restoreData: (backup: BackupData) => void;
  selectedBetIds: Set<string>;
  setSelectedBetIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  selectionActive: boolean;
  setSelectionActive: React.Dispatch<React.SetStateAction<boolean>>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [settings, setSettingsState] = useState<AppSettings>(getSettings);
  const [realBets, setRealBets] = useState<Bet[]>(getBets);
  const [demoBets, setDemoBets] = useState<Bet[]>(() => {
    const existing = getDemoBets();
    if (existing.length > 0) return existing;
    const generated = generateDemoData(getSettings().startingBankroll);
    saveDemoBets(generated);
    return generated;
  });
  const [cloudReady, setCloudReady] = useState(false);
  const [showMigrationPrompt, setShowMigrationPrompt] = useState(false);
  const migrationBetsRef = useRef<Bet[]>([]);
  const [selectedBetIds, setSelectedBetIds] = useState<Set<string>>(new Set());
  const [selectionActive, setSelectionActive] = useState(false);

  const activeBets = settings.demoMode ? demoBets : realBets;

  // Load from Firestore when user logs in
  useEffect(() => {
    if (!user) {
      setCloudReady(false);
      return;
    }

    (async () => {
      try {
        const [cloudBets, cloudSettings] = await Promise.all([
          fetchBets(user.uid),
          fetchSettings(user.uid),
        ]);

        if (cloudBets.length === 0) {
          const localBets = getBets();
          if (localBets.length > 0) {
            migrationBetsRef.current = localBets;
            setShowMigrationPrompt(true);
          }
        } else {
          setRealBets(cloudBets);
          saveBets(cloudBets);
        }

        if (cloudSettings) {
          setSettingsState(cloudSettings);
          saveSettings(cloudSettings);
        }
      } catch (err) {
        console.error('Firestore load error:', err);
      } finally {
        setCloudReady(true);
      }
    })();
  }, [user]);

  const acceptMigration = useCallback(async () => {
    if (!user) return;
    setShowMigrationPrompt(false);
    const bets = migrationBetsRef.current;
    try {
      await uploadAllBets(user.uid, bets);
    } catch (err) {
      console.error('Migration upload error:', err);
    }
  }, [user]);

  const declineMigration = useCallback(() => {
    setShowMigrationPrompt(false);
  }, []);

  const setSettings = useCallback((s: AppSettings) => {
    setSettingsState(s);
    saveSettings(s);
    if (user) {
      saveSettingsToCloud(user.uid, s).catch(err => console.error('Settings sync error:', err));
    }
  }, [user]);

  const addBet = useCallback((bet: Bet) => {
    if (settings.demoMode) return;
    setRealBets(prev => {
      const next = [bet, ...prev];
      saveBets(next);
      return next;
    });
    if (user) {
      saveBetToCloud(user.uid, bet).catch(err => console.error('Add bet sync error:', err));
    }
  }, [settings.demoMode, user]);

  const updateBet = useCallback((id: string, updates: Partial<Bet>) => {
    const applyUpdate = (prev: Bet[]): Bet[] => {
      return prev.map(b => {
        if (b.id !== id) return b;
        const updated = { ...b, ...updates };
        if (
          updates.status !== undefined ||
          updates.idealStake !== undefined ||
          updates.realStake !== undefined ||
          updates.payoutIfWin !== undefined
        ) {
          updated.kalshiFee = Math.max(0, updated.idealStake - updated.realStake);
          if (updates.payoutIfWin === undefined && updated.price > 0) {
            updated.payoutIfWin = updated.realStake / updated.price;
          }
          updated.grossProfitIfWin = updated.payoutIfWin - updated.idealStake;
          updated.profitLoss = computeProfitLoss(
            updated.status,
            updated.idealStake,
            updated.payoutIfWin,
          );
          updated.roiOnStake =
            (updated.status === 'Won' || updated.status === 'Lost') && updated.idealStake > 0
              ? updated.profitLoss / updated.idealStake
              : 0;
          if (updated.status === 'Skipped') {
            updated.realStake = 0;
            updated.payoutIfWin = 0;
            updated.kalshiFee = 0;
            updated.profitLoss = 0;
            updated.roiOnStake = 0;
          }
        }
        return updated;
      });
    };

    if (settings.demoMode) {
      setDemoBets(prev => {
        const next = applyUpdate(prev);
        saveDemoBets(next);
        return next;
      });
    } else {
      setRealBets(prev => {
        const next = applyUpdate(prev);
        saveBets(next);
        if (user) {
          const updated = next.find(b => b.id === id);
          if (updated) {
            updateBetInCloud(user.uid, updated).catch(err => console.error('Update bet sync error:', err));
          }
        }
        return next;
      });
    }
  }, [settings.demoMode, user]);

  const deleteBet = useCallback((id: string) => {
    if (settings.demoMode) {
      setDemoBets(prev => {
        const next = prev.filter(b => b.id !== id);
        saveDemoBets(next);
        return next;
      });
    } else {
      setRealBets(prev => {
        const next = prev.filter(b => b.id !== id);
        saveBets(next);
        return next;
      });
      if (user) {
        deleteBetFromCloud(user.uid, id).catch(err => console.error('Delete bet sync error:', err));
      }
    }
  }, [settings.demoMode, user]);

  const clearBets = useCallback(() => {
    if (settings.demoMode) return;
    setRealBets([]);
    saveBets([]);
    if (user) {
      clearAllBetsInCloud(user.uid).catch(err => console.error('Clear bets sync error:', err));
    }
  }, [settings.demoMode, user]);

  const regenerateDemo = useCallback(() => {
    const generated = generateDemoData(settings.startingBankroll);
    saveDemoBets(generated);
    setDemoBets(generated);
  }, [settings.startingBankroll]);

  const restoreData = useCallback((backup: BackupData) => {
    restoreBackup(backup);
    setRealBets(backup.bets);
    setSettingsState(backup.settings);
    if (user) {
      uploadAllBets(user.uid, backup.bets).catch(err => console.error('Restore sync error:', err));
      saveSettingsToCloud(user.uid, backup.settings).catch(err => console.error('Restore settings sync error:', err));
    }
  }, [user]);

  return (
    <AppContext.Provider value={{
      bets: activeBets,
      settings,
      activeBets,
      cloudReady,
      showMigrationPrompt,
      acceptMigration,
      declineMigration,
      addBet,
      updateBet,
      deleteBet,
      clearBets,
      setSettings,
      regenerateDemo,
      restoreData,
      selectedBetIds,
      setSelectedBetIds,
      selectionActive,
      setSelectionActive,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
