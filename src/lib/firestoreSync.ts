import {
  collection, doc, getDocs, setDoc, deleteDoc,
  writeBatch, getDoc,
} from 'firebase/firestore';
import { db } from './firebase';
import type { Bet, AppSettings } from '../types';

function betsCol(uid: string) {
  return collection(db, 'users', uid, 'bets');
}

function settingsDoc(uid: string) {
  return doc(db, 'users', uid, 'settings', 'app');
}

export async function fetchBets(uid: string): Promise<Bet[]> {
  const snap = await getDocs(betsCol(uid));
  return snap.docs.map(d => d.data() as Bet);
}

export async function saveBetToCloud(uid: string, bet: Bet): Promise<void> {
  await setDoc(doc(betsCol(uid), bet.id), bet);
}

export async function updateBetInCloud(uid: string, bet: Bet): Promise<void> {
  await setDoc(doc(betsCol(uid), bet.id), bet);
}

export async function deleteBetFromCloud(uid: string, betId: string): Promise<void> {
  await deleteDoc(doc(betsCol(uid), betId));
}

export async function uploadAllBets(uid: string, bets: Bet[]): Promise<void> {
  const batch = writeBatch(db);
  for (const bet of bets) {
    batch.set(doc(betsCol(uid), bet.id), bet);
  }
  await batch.commit();
}

export async function clearAllBetsInCloud(uid: string): Promise<void> {
  const snap = await getDocs(betsCol(uid));
  const batch = writeBatch(db);
  snap.docs.forEach(d => batch.delete(d.ref));
  await batch.commit();
}

export async function fetchSettings(uid: string): Promise<AppSettings | null> {
  const snap = await getDoc(settingsDoc(uid));
  if (!snap.exists()) return null;
  return snap.data() as AppSettings;
}

export async function saveSettingsToCloud(uid: string, settings: AppSettings): Promise<void> {
  await setDoc(settingsDoc(uid), settings);
}
