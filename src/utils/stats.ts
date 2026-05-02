import type { Bet, LeagueStat } from '../types';

// Sort bets oldest-first for chronological calculations.
// Priority: createdAt ISO string > date string > id lexicographic
function sortChronological(bets: Bet[]): Bet[] {
  return [...bets].sort((a, b) => {
    const ca = a.createdAt ?? a.date ?? a.id;
    const cb = b.createdAt ?? b.date ?? b.id;
    return ca < cb ? -1 : ca > cb ? 1 : 0;
  });
}

export interface SummaryStats {
  totalBets: number;
  settledBets: number;
  wins: number;
  losses: number;
  winRate: number;
  currentBankroll: number;
  netProfit: number;
  totalStakedVolume: number;
  roiOnStaked: number;
  roiOnStarting: number;
  avgRoiPerBet: number;
  avgIdealStake: number;
  avgRealStake: number;
  biggestWin: number;
  biggestLoss: number;
  pendingBets: number;
  avgPrice: number;
  maxDrawdown: number;
  longestWinStreak: number;
  longestLoseStreak: number;
  peakBankroll: number;
}

export function computeStats(bets: Bet[], startingBankroll: number): SummaryStats {
  const settled = sortChronological(bets.filter(b => b.status === 'Won' || b.status === 'Lost'));
  const wins = settled.filter(b => b.status === 'Won');
  const losses = settled.filter(b => b.status === 'Lost');

  const netProfit = settled.reduce((sum, b) => sum + b.profitLoss, 0);
  const currentBankroll = startingBankroll + netProfit;

  const totalStakedVolume = settled.reduce((sum, b) => sum + b.idealStake, 0);
  const roiOnStaked = totalStakedVolume > 0 ? netProfit / totalStakedVolume : 0;
  const roiOnStarting = startingBankroll > 0 ? netProfit / startingBankroll : 0;

  const betRois = settled.filter(b => b.idealStake > 0).map(b => b.profitLoss / b.idealStake);
  const avgRoiPerBet = betRois.length > 0 ? betRois.reduce((a, b) => a + b, 0) / betRois.length : 0;

  const settledWithStake = settled.filter(b => b.idealStake > 0);
  const avgIdealStake = settledWithStake.length > 0
    ? settledWithStake.reduce((s, b) => s + b.idealStake, 0) / settledWithStake.length
    : 0;
  const avgRealStake = settledWithStake.length > 0
    ? settledWithStake.reduce((s, b) => s + b.realStake, 0) / settledWithStake.length
    : 0;

  const winPLs = wins.map(b => b.profitLoss);
  const lossPLs = losses.map(b => b.profitLoss);
  const biggestWin = winPLs.length > 0 ? Math.max(...winPLs) : 0;
  const biggestLoss = lossPLs.length > 0 ? Math.min(...lossPLs) : 0;

  const avgPrice = settled.length > 0
    ? settled.reduce((s, b) => s + b.price, 0) / settled.length
    : 0;

  // Drawdown and streaks from settled bets in order
  let peak = startingBankroll;
  let running = startingBankroll;
  let maxDD = 0;
  let curWin = 0, maxWin = 0, curLose = 0, maxLose = 0;
  let peakBR = startingBankroll;

  for (const b of settled) {
    running += b.profitLoss;
    if (running > peak) peak = running;
    if (running > peakBR) peakBR = running;
    const dd = peak > 0 ? (peak - running) / peak : 0;
    if (dd > maxDD) maxDD = dd;

    if (b.status === 'Won') {
      curWin++;
      curLose = 0;
      if (curWin > maxWin) maxWin = curWin;
    } else {
      curLose++;
      curWin = 0;
      if (curLose > maxLose) maxLose = curLose;
    }
  }

  return {
    totalBets: bets.length,
    settledBets: settled.length,
    wins: wins.length,
    losses: losses.length,
    winRate: settled.length > 0 ? wins.length / settled.length : 0,
    currentBankroll,
    netProfit,
    totalStakedVolume,
    roiOnStaked,
    roiOnStarting,
    avgRoiPerBet,
    avgIdealStake,
    avgRealStake,
    biggestWin,
    biggestLoss,
    pendingBets: bets.filter(b => b.status === 'Pending').length,
    avgPrice,
    maxDrawdown: maxDD,
    longestWinStreak: maxWin,
    longestLoseStreak: maxLose,
    peakBankroll: peakBR,
  };
}

export function computeLeagueStats(bets: Bet[], startingBankroll: number): LeagueStat[] {
  const map = new Map<string, Bet[]>();
  for (const b of bets) {
    if (!map.has(b.league)) map.set(b.league, []);
    map.get(b.league)!.push(b);
  }

  const result: LeagueStat[] = [];
  for (const [league, lb] of map) {
    const settled = lb.filter(b => b.status === 'Won' || b.status === 'Lost');
    const wins = settled.filter(b => b.status === 'Won').length;
    const losses = settled.filter(b => b.status === 'Lost').length;
    const totalStaked = settled.reduce((s, b) => s + b.idealStake, 0);
    const netProfit = settled.reduce((s, b) => s + b.profitLoss, 0);
    const roiOnStaked = totalStaked > 0 ? netProfit / totalStaked : 0;
    const roiOnStarting = startingBankroll > 0 ? netProfit / startingBankroll : 0;
    const betRois = settled.filter(b => b.idealStake > 0).map(b => b.profitLoss / b.idealStake);
    const avgRoiPerBet = betRois.length > 0 ? betRois.reduce((a, b) => a + b, 0) / betRois.length : 0;
    const avgKalshiFee = settled.length > 0 ? settled.reduce((s, b) => s + b.kalshiFee, 0) / settled.length : 0;
    const avgStake = settled.length > 0 ? totalStaked / settled.length : 0;
    const avgPrice = settled.length > 0 ? settled.reduce((s, b) => s + b.price, 0) / settled.length : 0;

    result.push({
      league,
      bets: lb.length,
      wins,
      losses,
      winRate: settled.length > 0 ? wins / settled.length : 0,
      totalStaked,
      netProfit,
      roiOnStaked,
      roiOnStarting,
      avgRoiPerBet,
      avgKalshiFee,
      avgStake,
      avgPrice,
    });
  }

  return result.sort((a, b) => b.bets - a.bets);
}

export function buildBankrollCurve(bets: Bet[], startingBankroll: number) {
  const settled = sortChronological(bets.filter(b => b.status === 'Won' || b.status === 'Lost'));
  const points: { n: number; bankroll: number; profit: number; staked: number; roiStaked: number; roiStarting: number }[] = [
    { n: 0, bankroll: startingBankroll, profit: 0, staked: 0, roiStaked: 0, roiStarting: 0 },
  ];
  let cumProfit = 0;
  let cumStaked = 0;
  for (let i = 0; i < settled.length; i++) {
    cumProfit += settled[i].profitLoss;
    cumStaked += settled[i].idealStake;
    points.push({
      n: i + 1,
      bankroll: startingBankroll + cumProfit,
      profit: cumProfit,
      staked: cumStaked,
      roiStaked: cumStaked > 0 ? cumProfit / cumStaked : 0,  // cumStaked = sum of idealStakes
      roiStarting: startingBankroll > 0 ? cumProfit / startingBankroll : 0,
    });
  }
  return points;
}

export function buildDrawdownCurve(bets: Bet[], startingBankroll: number) {
  const settled = sortChronological(bets.filter(b => b.status === 'Won' || b.status === 'Lost'));
  const points: { n: number; drawdown: number }[] = [{ n: 0, drawdown: 0 }];
  let peak = startingBankroll;
  let running = startingBankroll;
  for (let i = 0; i < settled.length; i++) {
    running += settled[i].profitLoss;
    if (running > peak) peak = running;
    const dd = peak > 0 ? (peak - running) / peak * 100 : 0;
    points.push({ n: i + 1, drawdown: -dd });
  }
  return points;
}

// ---------------------------------------------------------------------------
// EV — shared helpers
// ---------------------------------------------------------------------------

type EVBetInput = Pick<Bet, 'noProb' | 'price' | 'idealStake' | 'payoutIfWin' | 'status' | 'edgeScore'>;

function evCalc(winProb: number, profitIfWin: number, lossIfLost: number): { evDollar: number; evPct: number } {
  const evDollar = winProb * profitIfWin - (1 - winProb) * lossIfLost;
  const evPct = lossIfLost > 0 ? evDollar / lossIfLost : 0;
  return { evDollar, evPct };
}

export function modelNoProb(bet: EVBetInput): number {
  const edge = typeof bet.edgeScore === 'number' && isFinite(bet.edgeScore) ? bet.edgeScore : 0;
  return Math.min(bet.noProb + edge * 0.03, 0.95);
}

// ---------------------------------------------------------------------------
// Market EV — uses raw No Probability as the win probability
// ---------------------------------------------------------------------------

export interface MarketBetEV {
  marketEVDollar: number;
  marketEVPct: number;
}

export function calcMarketEV(bet: EVBetInput): MarketBetEV {
  if (bet.status === 'Skipped' || bet.idealStake <= 0) return { marketEVDollar: 0, marketEVPct: 0 };
  const profitIfWin = bet.payoutIfWin - bet.idealStake;
  const { evDollar, evPct } = evCalc(bet.noProb, profitIfWin, bet.idealStake);
  return { marketEVDollar: evDollar, marketEVPct: evPct };
}

// Kept as alias so BetSpreadsheet import still works
export function calcBetEV(bet: EVBetInput): { evDollar: number; evPct: number; winProb: number } {
  const { marketEVDollar, marketEVPct } = calcMarketEV(bet);
  return { evDollar: marketEVDollar, evPct: marketEVPct, winProb: bet.noProb };
}

// ---------------------------------------------------------------------------
// Strategy EV — uses Model No Probability (noProb + edgeScore * 0.03, capped 0.95)
// ---------------------------------------------------------------------------

export interface StrategyBetEV {
  strategyEVDollar: number;
  strategyEVPct: number;
  modelNoProbValue: number;
}

export function calcStrategyEV(bet: EVBetInput): StrategyBetEV {
  if (bet.status === 'Skipped' || bet.idealStake <= 0) {
    return { strategyEVDollar: 0, strategyEVPct: 0, modelNoProbValue: bet.noProb };
  }
  const mnp = modelNoProb(bet);
  const profitIfWin = bet.payoutIfWin - bet.idealStake;
  const { evDollar, evPct } = evCalc(mnp, profitIfWin, bet.idealStake);
  return { strategyEVDollar: evDollar, strategyEVPct: evPct, modelNoProbValue: mnp };
}

// ---------------------------------------------------------------------------
// Aggregated EV stats
// ---------------------------------------------------------------------------

export interface EVStats {
  // Market
  totalMarketEV: number;
  avgMarketEVPerBet: number;
  marketEVROI: number;
  actualVsMarketEVDiff: number;
  // Strategy
  totalStrategyEV: number;
  avgStrategyEVPerBet: number;
  strategyEVROI: number;
  actualVsStrategyEVDiff: number;
  // Shared
  totalActualProfit: number;
}

export function computeEVStats(bets: Bet[]): EVStats {
  const active = bets.filter(b => b.status !== 'Skipped');
  const zero: EVStats = {
    totalMarketEV: 0, avgMarketEVPerBet: 0, marketEVROI: 0, actualVsMarketEVDiff: 0,
    totalStrategyEV: 0, avgStrategyEVPerBet: 0, strategyEVROI: 0, actualVsStrategyEVDiff: 0,
    totalActualProfit: 0,
  };
  if (active.length === 0) return zero;

  const totalMarketEV = active.reduce((s, b) => s + calcMarketEV(b).marketEVDollar, 0);
  const totalStrategyEV = active.reduce((s, b) => s + calcStrategyEV(b).strategyEVDollar, 0);
  const settled = active.filter(b => b.status === 'Won' || b.status === 'Lost');
  const totalActualProfit = settled.reduce((s, b) => s + b.profitLoss, 0);
  const totalStaked = active.reduce((s, b) => s + b.idealStake, 0);

  return {
    totalMarketEV,
    avgMarketEVPerBet: totalMarketEV / active.length,
    marketEVROI: totalStaked > 0 ? totalMarketEV / totalStaked : 0,
    actualVsMarketEVDiff: totalActualProfit - totalMarketEV,
    totalStrategyEV,
    avgStrategyEVPerBet: totalStrategyEV / active.length,
    strategyEVROI: totalStaked > 0 ? totalStrategyEV / totalStaked : 0,
    actualVsStrategyEVDiff: totalActualProfit - totalStrategyEV,
    totalActualProfit,
  };
}

// ---------------------------------------------------------------------------
// Expected vs Actual
// ---------------------------------------------------------------------------

export interface ExpectedVsActual {
  marketExpectedWins: number;
  strategyExpectedWins: number;
  actualWins: number;
  marketExpectedLosses: number;
  strategyExpectedLosses: number;
  actualLosses: number;
  marketExpectedWinRate: number;
  strategyExpectedWinRate: number;
  actualWinRate: number;
  marketDifference: number;
  strategyDifference: number;
  settledCount: number;
}

export function computeExpectedVsActual(bets: Bet[]): ExpectedVsActual {
  const settled = bets.filter(b => b.status === 'Won' || b.status === 'Lost');
  const zero: ExpectedVsActual = {
    marketExpectedWins: 0, strategyExpectedWins: 0, actualWins: 0,
    marketExpectedLosses: 0, strategyExpectedLosses: 0, actualLosses: 0,
    marketExpectedWinRate: 0, strategyExpectedWinRate: 0, actualWinRate: 0,
    marketDifference: 0, strategyDifference: 0, settledCount: 0,
  };
  if (settled.length === 0) return zero;

  const marketExpectedWins = settled.reduce((s, b) => s + b.noProb, 0);
  const strategyExpectedWins = settled.reduce((s, b) => s + modelNoProb(b), 0);
  const actualWins = settled.filter(b => b.status === 'Won').length;
  const actualLosses = settled.filter(b => b.status === 'Lost').length;

  return {
    marketExpectedWins,
    strategyExpectedWins,
    actualWins,
    marketExpectedLosses: settled.reduce((s, b) => s + (1 - b.noProb), 0),
    strategyExpectedLosses: settled.reduce((s, b) => s + (1 - modelNoProb(b)), 0),
    actualLosses,
    marketExpectedWinRate: marketExpectedWins / settled.length,
    strategyExpectedWinRate: strategyExpectedWins / settled.length,
    actualWinRate: actualWins / settled.length,
    marketDifference: actualWins - marketExpectedWins,
    strategyDifference: actualWins - strategyExpectedWins,
    settledCount: settled.length,
  };
}

export function buildExpectedVsActualCurve(bets: Bet[]) {
  const settled = sortChronological(bets.filter(b => b.status === 'Won' || b.status === 'Lost'));
  const points: {
    n: number;
    marketExpectedWins: number;
    strategyExpectedWins: number;
    actualWins: number;
    cumMarketEV: number;
    cumStrategyEV: number;
    cumProfit: number;
  }[] = [{ n: 0, marketExpectedWins: 0, strategyExpectedWins: 0, actualWins: 0, cumMarketEV: 0, cumStrategyEV: 0, cumProfit: 0 }];

  let cumMarketExp = 0, cumStrategyExp = 0, cumActual = 0;
  let cumMarketEV = 0, cumStrategyEV = 0, cumProfit = 0;

  for (let i = 0; i < settled.length; i++) {
    const b = settled[i];
    cumMarketExp += b.noProb;
    cumStrategyExp += modelNoProb(b);
    cumActual += b.status === 'Won' ? 1 : 0;
    cumMarketEV += calcMarketEV(b).marketEVDollar;
    cumStrategyEV += calcStrategyEV(b).strategyEVDollar;
    cumProfit += b.profitLoss;
    points.push({
      n: i + 1,
      marketExpectedWins: cumMarketExp,
      strategyExpectedWins: cumStrategyExp,
      actualWins: cumActual,
      cumMarketEV,
      cumStrategyEV,
      cumProfit,
    });
  }
  return points;
}

// ---------------------------------------------------------------------------
// Price Range Performance
// ---------------------------------------------------------------------------

export interface PriceRangeBucket {
  label: string;
  min: number;
  max: number;
}

export const PRICE_BUCKETS: PriceRangeBucket[] = [
  { label: '79–82%', min: 0.79, max: 0.82 },
  { label: '82–85%', min: 0.82, max: 0.85 },
  { label: '85–88%', min: 0.85, max: 0.88 },
  { label: '88–92%', min: 0.88, max: 0.92 },
  { label: 'Outside', min: -Infinity, max: Infinity },
];

export interface PriceRangeStat {
  label: string;
  bets: number;
  wins: number;
  losses: number;
  winRate: number;
  netProfit: number;
  totalStaked: number;
  roiOnStaked: number;
  avgMarketEVPct: number;
  avgStrategyEVPct: number;
  avgPayout: number;
  biggestWin: number;
  biggestLoss: number;
}

export function computePriceRangeStats(bets: Bet[]): PriceRangeStat[] {
  const settled = bets.filter(b => b.status === 'Won' || b.status === 'Lost');

  return PRICE_BUCKETS.map(bucket => {
    const inBucket = bucket.label === 'Outside'
      ? settled.filter(b => b.noProb < 0.79 || b.noProb > 0.92)
      : settled.filter(b => b.noProb >= bucket.min && b.noProb < bucket.max);

    if (inBucket.length === 0) return null;

    const wins = inBucket.filter(b => b.status === 'Won');
    const losses = inBucket.filter(b => b.status === 'Lost');
    const netProfit = inBucket.reduce((s, b) => s + b.profitLoss, 0);
    const totalStaked = inBucket.reduce((s, b) => s + b.idealStake, 0);
    const avgMarketEVPct = inBucket.reduce((s, b) => s + calcMarketEV(b).marketEVPct, 0) / inBucket.length;
    const avgStrategyEVPct = inBucket.reduce((s, b) => s + calcStrategyEV(b).strategyEVPct, 0) / inBucket.length;
    const avgPayout = wins.length > 0 ? wins.reduce((s, b) => s + b.payoutIfWin, 0) / wins.length : 0;
    const winPLs = wins.map(b => b.profitLoss);
    const lossPLs = losses.map(b => b.profitLoss);

    return {
      label: bucket.label,
      bets: inBucket.length,
      wins: wins.length,
      losses: losses.length,
      winRate: wins.length / inBucket.length,
      netProfit,
      totalStaked,
      roiOnStaked: totalStaked > 0 ? netProfit / totalStaked : 0,
      avgMarketEVPct,
      avgStrategyEVPct,
      avgPayout,
      biggestWin: winPLs.length > 0 ? Math.max(...winPLs) : 0,
      biggestLoss: lossPLs.length > 0 ? Math.min(...lossPLs) : 0,
    };
  }).filter((s): s is PriceRangeStat => s !== null);
}

// ---------------------------------------------------------------------------
// Fav-Draw Gap Performance
// ---------------------------------------------------------------------------

const FAV_DRAW_GAP_BUCKETS = [
  { label: '< 10%',    min: -Infinity, max: 0.10 },
  { label: '10–20%',   min: 0.10,      max: 0.20 },
  { label: '20–30%',   min: 0.20,      max: 0.30 },
  { label: '30–40%',   min: 0.30,      max: 0.40 },
  { label: '40–50%',   min: 0.40,      max: 0.50 },
  { label: '50%+',     min: 0.50,      max: Infinity },
];

export interface FavDrawGapStat {
  label: string;
  bets: number;
  wins: number;
  losses: number;
  winRate: number;
  netProfit: number;
  totalStaked: number;
  roiOnStaked: number;
  avgMarketEVPct: number;
  avgStrategyEVPct: number;
  avgPayout: number;
  biggestWin: number;
  biggestLoss: number;
}

export function computeFavDrawGapStats(bets: Bet[]): FavDrawGapStat[] {
  const settled = bets.filter(b => b.status === 'Won' || b.status === 'Lost');

  return FAV_DRAW_GAP_BUCKETS.map(bucket => {
    const inBucket = settled.filter(b => b.favDrawGap >= bucket.min && b.favDrawGap < bucket.max);
    if (inBucket.length === 0) return null;

    const wins = inBucket.filter(b => b.status === 'Won');
    const losses = inBucket.filter(b => b.status === 'Lost');
    const netProfit = inBucket.reduce((s, b) => s + b.profitLoss, 0);
    const totalStaked = inBucket.reduce((s, b) => s + b.idealStake, 0);
    const avgMarketEVPct = inBucket.reduce((s, b) => s + calcMarketEV(b).marketEVPct, 0) / inBucket.length;
    const avgStrategyEVPct = inBucket.reduce((s, b) => s + calcStrategyEV(b).strategyEVPct, 0) / inBucket.length;
    const avgPayout = wins.length > 0 ? wins.reduce((s, b) => s + b.payoutIfWin, 0) / wins.length : 0;
    const winPLs = wins.map(b => b.profitLoss);
    const lossPLs = losses.map(b => b.profitLoss);

    return {
      label: bucket.label,
      bets: inBucket.length,
      wins: wins.length,
      losses: losses.length,
      winRate: wins.length / inBucket.length,
      netProfit,
      totalStaked,
      roiOnStaked: totalStaked > 0 ? netProfit / totalStaked : 0,
      avgMarketEVPct,
      avgStrategyEVPct,
      avgPayout,
      biggestWin: winPLs.length > 0 ? Math.max(...winPLs) : 0,
      biggestLoss: lossPLs.length > 0 ? Math.min(...lossPLs) : 0,
    };
  }).filter((s): s is FavDrawGapStat => s !== null);
}

// ---------------------------------------------------------------------------
// EdgeScore Performance
// ---------------------------------------------------------------------------

export interface EdgeScoreBucket {
  label: string;
  min: number;
  max: number;
}

export const EDGE_SCORE_BUCKETS: EdgeScoreBucket[] = [
  { label: '0.0–0.2', min: 0.0, max: 0.2 },
  { label: '0.2–0.4', min: 0.2, max: 0.4 },
  { label: '0.4–0.6', min: 0.4, max: 0.6 },
  { label: '0.6–0.8', min: 0.6, max: 0.8 },
  { label: '0.8–1.0', min: 0.8, max: 1.0 },
];

export interface EdgeScoreStat {
  label: string;
  bets: number;
  wins: number;
  losses: number;
  winRate: number;
  netProfit: number;
  totalStaked: number;
  roiOnStaked: number;
  avgMarketEVPct: number;
  avgStrategyEVPct: number;
  avgNoProb: number;
  avgPayout: number;
  biggestWin: number;
  biggestLoss: number;
}

export function computeEdgeScoreStats(bets: Bet[]): EdgeScoreStat[] {
  const settled = bets.filter(b => b.status === 'Won' || b.status === 'Lost');

  return EDGE_SCORE_BUCKETS.map(bucket => {
    const inBucket = settled.filter(b => b.edgeScore >= bucket.min && b.edgeScore < bucket.max);
    // include 1.0 in the last bucket
    const adjusted = bucket.max === 1.0
      ? settled.filter(b => b.edgeScore >= bucket.min && b.edgeScore <= bucket.max)
      : inBucket;

    if (adjusted.length === 0) return null;

    const wins = adjusted.filter(b => b.status === 'Won');
    const losses = adjusted.filter(b => b.status === 'Lost');
    const netProfit = adjusted.reduce((s, b) => s + b.profitLoss, 0);
    const totalStaked = adjusted.reduce((s, b) => s + b.idealStake, 0);
    const avgMarketEVPct = adjusted.reduce((s, b) => s + calcMarketEV(b).marketEVPct, 0) / adjusted.length;
    const avgStrategyEVPct = adjusted.reduce((s, b) => s + calcStrategyEV(b).strategyEVPct, 0) / adjusted.length;
    const avgNoProb = adjusted.reduce((s, b) => s + b.noProb, 0) / adjusted.length;
    const avgPayout = wins.length > 0 ? wins.reduce((s, b) => s + b.payoutIfWin, 0) / wins.length : 0;
    const winPLs = wins.map(b => b.profitLoss);
    const lossPLs = losses.map(b => b.profitLoss);

    return {
      label: bucket.label,
      bets: adjusted.length,
      wins: wins.length,
      losses: losses.length,
      winRate: wins.length / adjusted.length,
      netProfit,
      totalStaked,
      roiOnStaked: totalStaked > 0 ? netProfit / totalStaked : 0,
      avgMarketEVPct,
      avgStrategyEVPct,
      avgNoProb,
      avgPayout,
      biggestWin: winPLs.length > 0 ? Math.max(...winPLs) : 0,
      biggestLoss: lossPLs.length > 0 ? Math.min(...lossPLs) : 0,
    };
  }).filter((s): s is EdgeScoreStat => s !== null);
}

export function edgeScoreTier(edgeScore: number): string {
  if (edgeScore > 0.6) return 'High Edge';
  if (edgeScore >= 0.3) return 'Medium Edge';
  return 'Low Edge';
}

export function buildEdgeTierCurve(bets: Bet[]) {
  const settled = sortChronological(bets.filter(b => b.status === 'Won' || b.status === 'Lost'));
  const points: { n: number; high: number; medium: number; low: number }[] = [
    { n: 0, high: 0, medium: 0, low: 0 },
  ];
  let high = 0, medium = 0, low = 0;
  for (let i = 0; i < settled.length; i++) {
    const b = settled[i];
    const tier = edgeScoreTier(b.edgeScore);
    if (tier === 'High Edge') high += b.profitLoss;
    else if (tier === 'Medium Edge') medium += b.profitLoss;
    else low += b.profitLoss;
    points.push({ n: i + 1, high, medium, low });
  }
  return points;
}

export const THEORETICAL_CURVE = [
  { bets: 0, bankroll: 50 },
  { bets: 20, bankroll: 63.40 },
  { bets: 50, bankroll: 88.10 },
  { bets: 100, bankroll: 142.60 },
  { bets: 200, bankroll: 281.90 },
  { bets: 300, bankroll: 445.30 },
  { bets: 500, bankroll: 812.70 },
  { bets: 750, bankroll: 1420.80 },
  { bets: 1000, bankroll: 2210.50 },
];
