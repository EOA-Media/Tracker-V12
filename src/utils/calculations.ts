import type { CalculatorResult } from '../types';

export function parseProb(val: string): number {
  const s = val.trim().replace('%', '');
  const n = parseFloat(s);
  if (isNaN(n)) return NaN;
  if (n > 1) return n / 100;
  return n;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.min(Math.max(val, min), max);
}

export function calculateBet(
  homeYesProb: number,
  drawYesProb: number,
  awayYesProb: number,
  currentBankroll: number,
  peakBankroll: number,
  homeNoProb?: number,
  awayNoProb?: number,
  brakeEnabled = true,
): CalculatorResult {
  const homeWinProb = homeYesProb;
  const drawProb = drawYesProb;
  const awayWinProb = awayYesProb;

  const weakTeamProb = Math.min(homeWinProb, awayWinProb);
  const favProb = Math.max(homeWinProb, awayWinProb);
  const weakestTeam = homeWinProb <= awayWinProb ? 'Home' : 'Away';
  const betSide = `NO on ${weakestTeam}`;

  // Use the weakest team's explicit NO probability if provided, otherwise fall back to 1 - YES
  const noProb = weakestTeam === 'Home'
    ? (homeNoProb !== undefined ? homeNoProb : 1 - weakTeamProb)
    : (awayNoProb !== undefined ? awayNoProb : 1 - weakTeamProb);

  const favDrawGap = favProb - drawProb;

  const qualifies = noProb >= 0.79 && noProb <= 0.92 && favDrawGap >= 0.27;

  const noScore = clamp((noProb - 0.79) / 0.13, 0, 1);
  const gapScore = clamp((favDrawGap - 0.27) / 0.20, 0, 1);
  const edgeScore = 0.6 * noScore + 0.4 * gapScore;
  const baseBetPct = 0.08 + 0.07 * edgeScore;

  const brakeActive = brakeEnabled && currentBankroll < 0.70 * peakBankroll;
  const finalBetPct = brakeActive ? baseBetPct * 0.4 : baseBetPct;

  const idealStake = currentBankroll * finalBetPct;
  const price = noProb;
  const grossProfitIfWin = idealStake * ((1 - price) / price);
  const estimatedPayout = idealStake + grossProfitIfWin;

  return {
    qualifies,
    weakestTeam,
    betSide,
    noProb,
    favDrawGap,
    noScore,
    gapScore,
    edgeScore,
    baseBetPct,
    finalBetPct,
    brakeActive,
    idealStake,
    price,
    grossProfitIfWin,
    estimatedPayout,
    homeWinProb,
    drawProb,
    awayWinProb,
  };
}

export function computeProfitLoss(
  status: string,
  idealStake: number,
  payoutIfWin: number,
): number {
  if (status === 'Won') return payoutIfWin - idealStake;
  if (status === 'Lost') return -idealStake;
  return 0;
}
