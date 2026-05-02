export type BetStatus = 'Pending' | 'Won' | 'Lost' | 'Skipped';

export interface Bet {
  id: string;
  date: string;
  league: string;
  match: string;
  homeTeam: string;
  awayTeam: string;
  weakestTeam: string;
  betSide: string;
  status: BetStatus;
  homeYesProb: number;
  drawYesProb: number;
  awayYesProb: number;
  noProb: number;
  favDrawGap: number;
  noScore: number;
  gapScore: number;
  edgeScore: number;
  baseBetPct: number;
  finalBetPct: number;
  brakActive: boolean;
  price: number;
  idealStake: number;
  realStake: number;
  payoutIfWin: number;
  kalshiFee: number;
  grossProfitIfWin: number;
  profitLoss: number;
  roiOnStake: number;
  bankrollBefore: number;
  notes: string;
  qualifies: boolean;
  createdAt?: string;
}

export interface AppSettings {
  startingBankroll: number;
  demoMode: boolean;
}

export interface CalculatorInputs {
  currentBankroll: string;
  peakBankroll: string;
  league: string;
  match: string;
  matchDate: string;
  homeTeam: string;
  awayTeam: string;
  homeWinYes: string;
  homeWinNo: string;
  drawYes: string;
  drawNo: string;
  awayWinYes: string;
  awayWinNo: string;
}

export interface CalculatorResult {
  qualifies: boolean;
  weakestTeam: string;
  betSide: string;
  noProb: number;
  favDrawGap: number;
  noScore: number;
  gapScore: number;
  edgeScore: number;
  baseBetPct: number;
  finalBetPct: number;
  brakeActive: boolean;
  idealStake: number;
  price: number;
  grossProfitIfWin: number;
  estimatedPayout: number;
  homeWinProb: number;
  drawProb: number;
  awayWinProb: number;
}

export interface LeagueStat {
  league: string;
  bets: number;
  wins: number;
  losses: number;
  winRate: number;
  totalStaked: number;
  netProfit: number;
  roiOnStaked: number;
  roiOnStarting: number;
  avgRoiPerBet: number;
  avgKalshiFee: number;
  avgStake: number;
  avgPrice: number;
}
