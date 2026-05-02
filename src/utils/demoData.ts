import type { Bet, BetStatus } from '../types';
import { computeProfitLoss } from './calculations';

const leagues = ['EC', 'T1', 'SP1', 'I1', 'SC2', 'F1', 'E2', 'N1'];
const teams: Record<string, [string, string][]> = {
  EC: [['France', 'Germany'], ['Spain', 'Italy'], ['England', 'Portugal'], ['Netherlands', 'Belgium']],
  T1: [['Galatasaray', 'Fenerbahce'], ['Besiktas', 'Trabzonspor'], ['Istanbul BB', 'Sivasspor']],
  SP1: [['Real Madrid', 'Barcelona'], ['Atletico Madrid', 'Sevilla'], ['Valencia', 'Villarreal']],
  I1: [['Juventus', 'Inter Milan'], ['AC Milan', 'Napoli'], ['Roma', 'Lazio']],
  SC2: [['Celtic', 'Rangers'], ['Hearts', 'Hibernian'], ['Aberdeen', 'Dundee']],
  F1: [['PSG', 'Marseille'], ['Lyon', 'Monaco'], ['Lille', 'Nice']],
  E2: [['Leeds', 'Coventry'], ['Sunderland', 'West Brom'], ['Sheffield Wed', 'Bristol City']],
  N1: [['Ajax', 'Feyenoord'], ['PSV', 'AZ Alkmaar'], ['Utrecht', 'Twente']],
};

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function randomChoice<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function generateDemoData(startingBankroll: number = 50): Bet[] {
  const bets: Bet[] = [];
  let currentDate = new Date('2024-09-01');
  const totalBets = 155;

  for (let i = 0; i < totalBets; i++) {
    currentDate = addDays(currentDate, Math.floor(randomBetween(0.5, 2)));
    const league = randomChoice(leagues);
    const [homeTeam, awayTeam] = randomChoice(teams[league]);

    const homeWinProb = randomBetween(0.30, 0.60);
    const awayWinProb = randomBetween(0.08, 0.25);
    const drawProb = 1 - homeWinProb - awayWinProb;

    const weakTeamProb = Math.min(homeWinProb, awayWinProb);
    const favProb = Math.max(homeWinProb, awayWinProb);
    const weakestTeam = homeWinProb <= awayWinProb ? 'Home' : 'Away';
    const noProb = 1 - weakTeamProb;
    const favDrawGap = favProb - drawProb;

    const noScore = Math.min(Math.max((noProb - 0.79) / 0.13, 0), 1);
    const gapScore = Math.min(Math.max((favDrawGap - 0.27) / 0.20, 0), 1);
    const edgeScore = 0.6 * noScore + 0.4 * gapScore;
    const baseBetPct = 0.08 + 0.07 * edgeScore;
    const finalBetPct = baseBetPct;
    const price = noProb;

    const idealStake = parseFloat(randomBetween(3, 12).toFixed(2));
    const realStake = parseFloat((idealStake * randomBetween(0.9, 1.1)).toFixed(2));
    const grossProfitIfWin = parseFloat((realStake * ((1 - price) / price)).toFixed(2));
    const payoutIfWin = parseFloat((realStake + grossProfitIfWin).toFixed(2));
    const kalshiFee = parseFloat(randomBetween(0.01, 0.08).toFixed(2));

    let status: BetStatus;
    const r = Math.random();
    if (i >= totalBets - 8) {
      status = 'Pending';
    } else if (r < 0.05) {
      status = 'Skipped';
    } else if (r < 0.92) {
      status = 'Won';
    } else {
      status = 'Lost';
    }

    const profitLoss = computeProfitLoss(status, realStake, payoutIfWin, kalshiFee);
    const roiOnStake = (status === 'Won' || status === 'Lost') && realStake > 0
      ? profitLoss / realStake
      : 0;

    const bet: Bet = {
      id: `demo-${i}-${Date.now()}`,
      date: currentDate.toISOString().split('T')[0],
      league,
      match: `${homeTeam} vs ${awayTeam}`,
      homeTeam,
      awayTeam,
      weakestTeam,
      betSide: `NO on ${weakestTeam === 'Home' ? homeTeam : awayTeam}`,
      status,
      homeYesProb: homeWinProb,
      drawYesProb: drawProb,
      awayYesProb: awayWinProb,
      noProb,
      favDrawGap,
      noScore,
      gapScore,
      edgeScore,
      baseBetPct,
      finalBetPct,
      brakActive: false,
      price,
      idealStake,
      realStake: status === 'Skipped' ? 0 : realStake,
      payoutIfWin: status === 'Skipped' ? 0 : payoutIfWin,
      kalshiFee: status === 'Skipped' ? 0 : kalshiFee,
      grossProfitIfWin,
      profitLoss,
      roiOnStake,
      bankrollBefore: startingBankroll,
      notes: '',
      qualifies: noProb >= 0.79 && noProb <= 0.92 && favDrawGap >= 0.27,
    };

    bets.push(bet);
  }

  return bets;
}
