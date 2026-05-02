import { useMemo, useState } from 'react';
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { ChevronDown, ChevronUp, ArrowUpDown, BarChart2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  computeStats, computeLeagueStats, buildBankrollCurve,
  buildDrawdownCurve, THEORETICAL_CURVE,
  computeEVStats, computeExpectedVsActual, buildExpectedVsActualCurve,
  computePriceRangeStats, computeEdgeScoreStats, buildEdgeTierCurve,
  computeFavDrawGapStats,
  type PriceRangeStat, type EdgeScoreStat, type FavDrawGapStat,
} from '../utils/stats';
import type { LeagueStat } from '../types';

type LeagueSortKey = 'league' | 'bets' | 'wins' | 'losses' | 'winRate' | 'netProfit' | 'totalStaked' | 'roiOnStaked' | 'avgRoiPerBet';

function LeagueSortIcon({ col, sortKey, dir }: { col: LeagueSortKey; sortKey: LeagueSortKey; dir: 'asc' | 'desc' }) {
  if (col !== sortKey) return <ArrowUpDown className="w-3 h-3 opacity-30 inline ml-0.5" />;
  return dir === 'asc'
    ? <ChevronUp className="w-3 h-3 opacity-80 inline ml-0.5" />
    : <ChevronDown className="w-3 h-3 opacity-80 inline ml-0.5" />;
}

function fmtDollar(n: number) {
  if (!isFinite(n)) return '$0.00';
  return (n >= 0 ? '$' : '-$') + Math.abs(n).toFixed(2);
}
function fmtPct(n: number) {
  if (!isFinite(n)) return '0.0%';
  return (n * 100).toFixed(1) + '%';
}

const COLORS = ['#3b82f6', '#7c3aed', '#06b6d4', '#10b981', '#f59e0b', '#a855f7', '#ec4899', '#14b8a6'];
const PIE_COLORS = { Won: '#10b981', Lost: '#ef4444', Pending: '#f59e0b', Skipped: '#6b7280' };

const dollarTick = (v: number) => `$${v >= 1000 ? (v / 1000).toFixed(1) + 'k' : v.toFixed(0)}`;
const pctTick = (v: number) => `${(v * 100).toFixed(0)}%`;

const tooltipStyle = {
  contentStyle: { background: '#0d1526', border: '1px solid rgba(124,58,237,0.2)', borderRadius: '12px', color: '#fff', fontSize: '12px', boxShadow: '0 8px 24px rgba(0,0,0,0.5)' },
  labelStyle: { color: '#94a3b8' },
  itemStyle: { color: '#fff' },
};

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="glass-card rounded-2xl p-4 sm:p-5">
      <h3 className="text-xs sm:text-sm font-semibold text-slate-300 mb-3 sm:mb-4">{title}</h3>
      {children}
    </div>
  );
}

function LeagueCard({ ls }: { ls: LeagueStat }) {
  return (
    <div className="glass-card rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold text-white">{ls.league}</span>
        <span className={`text-sm font-semibold ${ls.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
          {fmtDollar(ls.netProfit)}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[
          ['Bets', String(ls.bets)],
          ['Win Rate', fmtPct(ls.winRate)],
          ['ROI Staked', fmtPct(ls.roiOnStaked)],
          ['Staked', fmtDollar(ls.totalStaked)],
          ['Avg Stake', fmtDollar(ls.avgStake)],
          ['Avg Fee', fmtDollar(ls.avgKalshiFee)],
        ].map(([label, value]) => (
          <div key={label}>
            <p className="text-[10px] text-slate-500 uppercase tracking-wider">{label}</p>
            <p className="text-xs font-medium text-slate-300">{value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function FavDrawGapCard({ s }: { s: FavDrawGapStat }) {
  return (
    <div className="glass-card rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold text-white">{s.label}</span>
        <span className={`text-sm font-semibold ${s.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{fmtDollar(s.netProfit)}</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[
          ['Bets', String(s.bets)],
          ['W / L', `${s.wins} / ${s.losses}`],
          ['Win Rate', fmtPct(s.winRate)],
          ['ROI', fmtPct(s.roiOnStaked)],
          ['Mkt EV%', fmtPct(s.avgMarketEVPct)],
          ['Strat EV%', fmtPct(s.avgStrategyEVPct)],
        ].map(([l, v]) => (
          <div key={l}>
            <p className="text-[10px] text-slate-500 uppercase tracking-wider">{l}</p>
            <p className="text-xs font-medium text-slate-300">{v}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── helpers reused inside EdgeAnalysisSection ───────────────────────────────

function evColor(n: number) {
  return n > 0 ? 'text-emerald-400' : n < 0 ? 'text-red-400' : 'text-slate-300';
}

function StatCard({ label, value, colored, positive }: { label: string; value: string; colored?: boolean; positive?: boolean }) {
  return (
    <div className="glass-card rounded-xl px-3 py-2.5">
      <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-0.5 leading-tight">{label}</p>
      <p className={`text-sm font-bold leading-tight ${colored ? (positive ? 'text-emerald-400' : 'text-red-400') : 'text-white'}`}>{value}</p>
    </div>
  );
}

function PriceRangeCard({ s }: { s: PriceRangeStat }) {
  return (
    <div className="glass-card rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold text-white">{s.label}</span>
        <span className={`text-sm font-semibold ${s.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{fmtDollar(s.netProfit)}</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[
          ['Bets', String(s.bets)],
          ['W / L', `${s.wins} / ${s.losses}`],
          ['Win Rate', fmtPct(s.winRate)],
          ['ROI', fmtPct(s.roiOnStaked)],
          ['Mkt EV%', fmtPct(s.avgMarketEVPct)],
          ['Strat EV%', fmtPct(s.avgStrategyEVPct)],
        ].map(([l, v]) => (
          <div key={l}>
            <p className="text-[10px] text-slate-500 uppercase tracking-wider">{l}</p>
            <p className="text-xs font-medium text-slate-300">{v}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

interface EdgeAnalysisProps {
  evStats: ReturnType<typeof computeEVStats>;
  expectedVsActual: ReturnType<typeof computeExpectedVsActual>;
  evActualCurve: ReturnType<typeof buildExpectedVsActualCurve>;
  priceRangeStats: PriceRangeStat[];
  favDrawGapStats: FavDrawGapStat[];
  edgeScoreStats: EdgeScoreStat[];
  edgeTierCurve: ReturnType<typeof buildEdgeTierCurve>;
}

function EdgeAnalysisSection({ evStats, expectedVsActual, evActualCurve, priceRangeStats, favDrawGapStats, edgeScoreStats, edgeTierCurve }: EdgeAnalysisProps) {
  const [showPriceTable, setShowPriceTable] = useState(false);
  const [showFavDrawTable, setShowFavDrawTable] = useState(false);
  const [showEdgeTable, setShowEdgeTable] = useState(false);
  const chartHeight = 200;

  const mktDiff = evStats.actualVsMarketEVDiff;
  const stratDiff = evStats.actualVsStrategyEVDiff;
  const eva = expectedVsActual;

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Section header */}
      <div className="flex items-center gap-4 pt-1">
        <div className="flex-1 h-px" style={{ background: 'linear-gradient(to right, transparent, rgba(59,130,246,0.3), transparent)' }} />
        <div className="flex items-center gap-2 px-4 py-1.5 rounded-full" style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.2)' }}>
          <div className="w-1.5 h-1.5 rounded-full bg-blue-400" />
          <span className="text-xs font-semibold uppercase tracking-widest text-blue-300">Edge Analysis</span>
        </div>
        <div className="flex-1 h-px" style={{ background: 'linear-gradient(to left, transparent, rgba(59,130,246,0.3), transparent)' }} />
      </div>

      {/* EV Comparison panel */}
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/5" style={{ background: 'rgba(255,255,255,0.02)' }}>
          <h3 className="text-sm font-semibold text-white">Expected Value</h3>
          <p className="text-xs text-slate-500 mt-0.5">Market EV uses raw No Probability. Strategy EV applies the model edge adjustment.</p>
        </div>
        <div className="p-5 space-y-5">
          {/* Market vs Strategy side-by-side */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Market EV */}
            <div className="rounded-xl p-4 space-y-3" style={{ background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.15)' }}>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-blue-400" />
                <span className="text-xs font-semibold uppercase tracking-wider text-blue-300">Market EV</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-0.5">Total</p>
                  <p className={`text-base font-bold ${evStats.totalMarketEV >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{fmtDollar(evStats.totalMarketEV)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-0.5">ROI</p>
                  <p className={`text-base font-bold ${evStats.marketEVROI >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{fmtPct(evStats.marketEVROI)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-0.5">Avg / Bet</p>
                  <p className={`text-sm font-semibold ${evStats.avgMarketEVPerBet >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{fmtDollar(evStats.avgMarketEVPerBet)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-0.5">Profit vs EV</p>
                  <p className={`text-sm font-semibold ${mktDiff >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{mktDiff >= 0 ? '+' : ''}{fmtDollar(mktDiff)}</p>
                </div>
              </div>
            </div>
            {/* Strategy EV */}
            <div className="rounded-xl p-4 space-y-3" style={{ background: 'rgba(16,185,129,0.06)', border: '1px solid rgba(16,185,129,0.15)' }}>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-400" />
                <span className="text-xs font-semibold uppercase tracking-wider text-emerald-300">Strategy EV</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-0.5">Total</p>
                  <p className={`text-base font-bold ${evStats.totalStrategyEV >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{fmtDollar(evStats.totalStrategyEV)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-0.5">ROI</p>
                  <p className={`text-base font-bold ${evStats.strategyEVROI >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{fmtPct(evStats.strategyEVROI)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-0.5">Avg / Bet</p>
                  <p className={`text-sm font-semibold ${evStats.avgStrategyEVPerBet >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{fmtDollar(evStats.avgStrategyEVPerBet)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-0.5">Profit vs EV</p>
                  <p className={`text-sm font-semibold ${stratDiff >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{stratDiff >= 0 ? '+' : ''}{fmtDollar(stratDiff)}</p>
                </div>
              </div>
            </div>
          </div>
          {/* Actual profit row */}
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
            <div className="flex-1">
              <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-0.5">Actual Profit (Settled)</p>
              <p className={`text-lg font-bold ${evStats.totalActualProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{fmtDollar(evStats.totalActualProfit)}</p>
            </div>
            <div className="flex-1">
              <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-0.5">Settled Bets</p>
              <p className="text-lg font-bold text-white">{eva.settledCount}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Expected vs Actual Wins panel */}
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/5" style={{ background: 'rgba(255,255,255,0.02)' }}>
          <h3 className="text-sm font-semibold text-white">Expected vs Actual Wins</h3>
          <p className="text-xs text-slate-500 mt-0.5">How many wins the market and strategy models predicted vs what actually happened.</p>
        </div>
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Market Expected', value: eva.marketExpectedWins.toFixed(1), sub: fmtPct(eva.marketExpectedWinRate), accent: 'text-slate-300' },
              { label: 'Strategy Expected', value: eva.strategyExpectedWins.toFixed(1), sub: fmtPct(eva.strategyExpectedWinRate), accent: 'text-blue-300' },
              { label: 'Actual Wins', value: String(eva.actualWins), sub: fmtPct(eva.actualWinRate), accent: 'text-emerald-300' },
            ].map(({ label, value, sub, accent }) => (
              <div key={label} className="rounded-xl px-4 py-3 text-center" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">{label}</p>
                <p className={`text-2xl font-bold ${accent}`}>{value}</p>
                <p className="text-xs text-slate-500 mt-0.5">{sub} win rate</p>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl px-4 py-3" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
              <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Actual vs Market Expected</p>
              <p className={`text-lg font-bold ${eva.marketDifference >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {eva.marketDifference >= 0 ? '+' : ''}{eva.marketDifference.toFixed(1)} wins
              </p>
            </div>
            <div className="rounded-xl px-4 py-3" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
              <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Actual vs Strategy Expected</p>
              <p className={`text-lg font-bold ${eva.strategyDifference >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {eva.strategyDifference >= 0 ? '+' : ''}{eva.strategyDifference.toFixed(1)} wins
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Charts */}
      {evActualCurve.length > 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
          <ChartCard title="Expected vs Actual Wins Over Time">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <LineChart data={evActualCurve} margin={{ left: -8, right: 4, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="n" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} width={32} />
                <Tooltip {...tooltipStyle} formatter={(v: number, name: string) => [v.toFixed(2), name]} />
                <Legend wrapperStyle={{ fontSize: 11, color: '#94a3b8' }} />
                <Line type="monotone" dataKey="marketExpectedWins" stroke="#475569" strokeWidth={1.5} strokeDasharray="5 5" dot={false} name="Market Expected" />
                <Line type="monotone" dataKey="strategyExpectedWins" stroke="#3b82f6" strokeWidth={1.5} strokeDasharray="4 4" dot={false} name="Strategy Expected" />
                <Line type="monotone" dataKey="actualWins" stroke="#10b981" strokeWidth={2.5} dot={false} name="Actual Wins" />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Cumulative EV vs Actual Profit">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <LineChart data={evActualCurve} margin={{ left: -8, right: 4, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="n" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={v => `$${v.toFixed(0)}`} width={44} />
                <Tooltip {...tooltipStyle} formatter={(v: number, name: string) => [fmtDollar(v), name]} />
                <Legend wrapperStyle={{ fontSize: 11, color: '#94a3b8' }} />
                <Line type="monotone" dataKey="cumMarketEV" stroke="#475569" strokeWidth={1.5} strokeDasharray="5 5" dot={false} name="Market EV" />
                <Line type="monotone" dataKey="cumStrategyEV" stroke="#3b82f6" strokeWidth={1.5} strokeDasharray="4 4" dot={false} name="Strategy EV" />
                <Line type="monotone" dataKey="cumProfit" stroke="#10b981" strokeWidth={2.5} dot={false} name="Actual Profit" />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          {priceRangeStats.length > 0 && (
            <ChartCard title="Price Range — ROI & Win Rate">
              <ResponsiveContainer width="100%" height={chartHeight}>
                <BarChart data={priceRangeStats} margin={{ left: -4, right: 4, top: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="label" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                  <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={pctTick} width={36} />
                  <Tooltip {...tooltipStyle} formatter={(v: number, name: string) => [fmtPct(v), name]} />
                  <Legend wrapperStyle={{ fontSize: 11, color: '#94a3b8' }} />
                  <Bar dataKey="roiOnStaked" name="ROI on Staked" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="winRate" name="Win Rate" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          )}
        </div>
      )}

      {/* Price Range Performance Table */}
      {priceRangeStats.length > 0 && (
        <div className="glass-card rounded-2xl overflow-hidden">
          <button
            onClick={() => setShowPriceTable(v => !v)}
            className="w-full flex items-center justify-between px-5 py-4 border-b border-white/5 hover:bg-white/[0.02] transition"
          >
            <h3 className="text-sm font-semibold text-white">Price Range Performance</h3>
            {showPriceTable ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
          </button>

          {showPriceTable && (
            <>
              {/* Mobile cards */}
              <div className="sm:hidden p-3 space-y-3">
                {priceRangeStats.map(s => <PriceRangeCard key={s.label} s={s} />)}
              </div>

              {/* Desktop table */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/5">
                      {['Range','Bets','W','L','Win Rate','ROI Staked','Net Profit','Total Staked','Mkt EV%','Strat EV%','Avg Payout','Best Win','Worst Loss'].map(h => (
                        <th key={h} className="px-3 py-3 text-left text-xs font-semibold text-slate-400 whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {priceRangeStats.map(s => (
                      <tr key={s.label} className="border-b border-white/5 hover:bg-white/5">
                        <td className="px-3 py-3 text-white font-semibold whitespace-nowrap">{s.label}</td>
                        <td className="px-3 py-3 text-slate-300">{s.bets}</td>
                        <td className="px-3 py-3 text-emerald-400">{s.wins}</td>
                        <td className="px-3 py-3 text-red-400">{s.losses}</td>
                        <td className="px-3 py-3 text-slate-300">{fmtPct(s.winRate)}</td>
                        <td className={`px-3 py-3 font-medium ${evColor(s.roiOnStaked)}`}>{fmtPct(s.roiOnStaked)}</td>
                        <td className={`px-3 py-3 font-medium ${evColor(s.netProfit)}`}>{fmtDollar(s.netProfit)}</td>
                        <td className="px-3 py-3 text-slate-300">{fmtDollar(s.totalStaked)}</td>
                        <td className={`px-3 py-3 ${evColor(s.avgMarketEVPct)}`}>{fmtPct(s.avgMarketEVPct)}</td>
                        <td className={`px-3 py-3 ${evColor(s.avgStrategyEVPct)}`}>{fmtPct(s.avgStrategyEVPct)}</td>
                        <td className="px-3 py-3 text-slate-300">{s.avgPayout > 0 ? fmtDollar(s.avgPayout) : '—'}</td>
                        <td className="px-3 py-3 text-emerald-400">{s.biggestWin > 0 ? fmtDollar(s.biggestWin) : '—'}</td>
                        <td className="px-3 py-3 text-red-400">{s.biggestLoss < 0 ? fmtDollar(s.biggestLoss) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* Fav-Draw Gap Performance Table */}
      {favDrawGapStats.length > 0 && (
        <div className="glass-card rounded-2xl overflow-hidden">
          <button
            onClick={() => setShowFavDrawTable(v => !v)}
            className="w-full flex items-center justify-between px-5 py-4 border-b border-white/5 hover:bg-white/[0.02] transition"
          >
            <h3 className="text-sm font-semibold text-white">Fav-Draw Gap Performance</h3>
            {showFavDrawTable ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
          </button>

          {showFavDrawTable && (
            <>
              {/* Mobile cards */}
              <div className="sm:hidden p-3 space-y-3">
                {favDrawGapStats.map(s => <FavDrawGapCard key={s.label} s={s} />)}
              </div>

              {/* Desktop table */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/5">
                      {['Gap Range','Bets','W','L','Win Rate','ROI Staked','Net Profit','Total Staked','Mkt EV%','Strat EV%','Avg Payout','Best Win','Worst Loss'].map(h => (
                        <th key={h} className="px-3 py-3 text-left text-xs font-semibold text-slate-400 whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {favDrawGapStats.map(s => (
                      <tr key={s.label} className="border-b border-white/5 hover:bg-white/5">
                        <td className="px-3 py-3 text-white font-semibold whitespace-nowrap">{s.label}</td>
                        <td className="px-3 py-3 text-slate-300">{s.bets}</td>
                        <td className="px-3 py-3 text-emerald-400">{s.wins}</td>
                        <td className="px-3 py-3 text-red-400">{s.losses}</td>
                        <td className="px-3 py-3 text-slate-300">{fmtPct(s.winRate)}</td>
                        <td className={`px-3 py-3 font-medium ${evColor(s.roiOnStaked)}`}>{fmtPct(s.roiOnStaked)}</td>
                        <td className={`px-3 py-3 font-medium ${evColor(s.netProfit)}`}>{fmtDollar(s.netProfit)}</td>
                        <td className="px-3 py-3 text-slate-300">{fmtDollar(s.totalStaked)}</td>
                        <td className={`px-3 py-3 ${evColor(s.avgMarketEVPct)}`}>{fmtPct(s.avgMarketEVPct)}</td>
                        <td className={`px-3 py-3 ${evColor(s.avgStrategyEVPct)}`}>{fmtPct(s.avgStrategyEVPct)}</td>
                        <td className="px-3 py-3 text-slate-300">{s.avgPayout > 0 ? fmtDollar(s.avgPayout) : '—'}</td>
                        <td className="px-3 py-3 text-emerald-400">{s.biggestWin > 0 ? fmtDollar(s.biggestWin) : '—'}</td>
                        <td className="px-3 py-3 text-red-400">{s.biggestLoss < 0 ? fmtDollar(s.biggestLoss) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* EdgeScore Performance */}
      {edgeScoreStats.length > 0 && (
        <>
          {/* Divider */}
          <div className="flex items-center gap-4 pt-1">
            <div className="flex-1 h-px bg-white/5" />
            <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 px-2">EdgeScore Analysis</span>
            <div className="flex-1 h-px bg-white/5" />
          </div>

          {/* Charts row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
            <ChartCard title="EdgeScore — ROI & Win Rate">
              <ResponsiveContainer width="100%" height={chartHeight}>
                <BarChart data={edgeScoreStats} margin={{ left: -4, right: 4, top: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="label" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                  <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={pctTick} width={36} />
                  <Tooltip {...tooltipStyle} formatter={(v: number, name: string) => [fmtPct(v), name]} />
                  <Legend wrapperStyle={{ fontSize: 11, color: '#94a3b8' }} />
                  <Bar dataKey="roiOnStaked" name="ROI on Staked" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="winRate" name="Win Rate" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="EdgeScore vs EV">
              <ResponsiveContainer width="100%" height={chartHeight}>
                <LineChart data={edgeScoreStats} margin={{ left: -8, right: 4, top: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="label" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                  <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={pctTick} width={40} />
                  <Tooltip {...tooltipStyle} formatter={(v: number, name: string) => [fmtPct(v), name]} />
                  <Legend wrapperStyle={{ fontSize: 11, color: '#94a3b8' }} />
                  <Line type="monotone" dataKey="avgMarketEVPct" stroke="#475569" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 3, fill: '#475569' }} name="Avg Market EV%" />
                  <Line type="monotone" dataKey="avgStrategyEVPct" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3, fill: '#3b82f6' }} name="Avg Strategy EV%" />
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>

            {edgeTierCurve.length > 1 && (
              <ChartCard title="Cumulative Profit by Edge Tier">
                <ResponsiveContainer width="100%" height={chartHeight}>
                  <LineChart data={edgeTierCurve} margin={{ left: -8, right: 4, top: 4, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="n" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} label={{ value: 'Settled Bets', position: 'insideBottom', fill: '#64748b', fontSize: 10, offset: -2 }} />
                    <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={v => `$${v.toFixed(0)}`} width={44} />
                    <Tooltip {...tooltipStyle} formatter={(v: number, name: string) => [fmtDollar(v), name]} />
                    <Legend wrapperStyle={{ fontSize: 11, color: '#94a3b8' }} />
                    <Line type="monotone" dataKey="high" stroke="#10b981" strokeWidth={2} dot={false} name="High Edge (0.6+)" />
                    <Line type="monotone" dataKey="medium" stroke="#3b82f6" strokeWidth={2} dot={false} name="Medium Edge (0.3–0.6)" />
                    <Line type="monotone" dataKey="low" stroke="#64748b" strokeWidth={1.5} strokeDasharray="4 4" dot={false} name="Low Edge (<0.3)" />
                  </LineChart>
                </ResponsiveContainer>
              </ChartCard>
            )}
          </div>

          {/* EdgeScore Performance Table */}
          <div className="glass-card rounded-2xl overflow-hidden">
            <button
              onClick={() => setShowEdgeTable(v => !v)}
              className="w-full flex items-center justify-between px-5 py-4 border-b border-white/5 hover:bg-white/[0.02] transition"
            >
              <h3 className="text-sm font-semibold text-white">EdgeScore Performance</h3>
              {showEdgeTable ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
            </button>
            {showEdgeTable && (
              <>
                {/* Mobile cards */}
                <div className="sm:hidden p-3 space-y-3">
                  {edgeScoreStats.map(s => (
                    <div key={s.label} className="glass-card rounded-xl p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-white">{s.label}</span>
                        <span className={`text-sm font-semibold ${s.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{fmtDollar(s.netProfit)}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          ['Bets', String(s.bets)],
                          ['W / L', `${s.wins} / ${s.losses}`],
                          ['Win Rate', fmtPct(s.winRate)],
                          ['ROI', fmtPct(s.roiOnStaked)],
                          ['Mkt EV%', fmtPct(s.avgMarketEVPct)],
                          ['Strat EV%', fmtPct(s.avgStrategyEVPct)],
                        ].map(([l, v]) => (
                          <div key={l}>
                            <p className="text-[10px] text-slate-500 uppercase tracking-wider">{l}</p>
                            <p className="text-xs font-medium text-slate-300">{v}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                {/* Desktop table */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-white/5">
                        {['Edge Range','Bets','Wins','Losses','Win Rate','Net Profit','Total Staked','ROI on Staked','Avg Mkt EV%','Avg Strat EV%','Avg No Prob','Avg Payout','Biggest Win','Biggest Loss'].map(h => (
                          <th key={h} className="px-3 py-3 text-left text-xs font-semibold text-slate-400 whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {edgeScoreStats.map(s => (
                        <tr key={s.label} className="border-b border-white/5 hover:bg-white/5">
                          <td className="px-3 py-3 text-white font-semibold whitespace-nowrap">{s.label}</td>
                          <td className="px-3 py-3 text-slate-300">{s.bets}</td>
                          <td className="px-3 py-3 text-emerald-400">{s.wins}</td>
                          <td className="px-3 py-3 text-red-400">{s.losses}</td>
                          <td className="px-3 py-3 text-slate-300">{fmtPct(s.winRate)}</td>
                          <td className={`px-3 py-3 font-medium ${evColor(s.netProfit)}`}>{fmtDollar(s.netProfit)}</td>
                          <td className="px-3 py-3 text-slate-300">{fmtDollar(s.totalStaked)}</td>
                          <td className={`px-3 py-3 font-medium ${evColor(s.roiOnStaked)}`}>{fmtPct(s.roiOnStaked)}</td>
                          <td className={`px-3 py-3 ${evColor(s.avgMarketEVPct)}`}>{fmtPct(s.avgMarketEVPct)}</td>
                          <td className={`px-3 py-3 ${evColor(s.avgStrategyEVPct)}`}>{fmtPct(s.avgStrategyEVPct)}</td>
                          <td className="px-3 py-3 text-slate-300">{fmtPct(s.avgNoProb)}</td>
                          <td className="px-3 py-3 text-slate-300">{s.avgPayout > 0 ? fmtDollar(s.avgPayout) : '—'}</td>
                          <td className="px-3 py-3 text-emerald-400">{s.biggestWin > 0 ? fmtDollar(s.biggestWin) : '—'}</td>
                          <td className="px-3 py-3 text-red-400">{s.biggestLoss < 0 ? fmtDollar(s.biggestLoss) : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default function StatsDashboard() {
  const { bets: allBets, settings, selectedBetIds, selectionActive } = useApp();
  const bets = useMemo(
    () => selectionActive && selectedBetIds.size > 0 ? allBets.filter(b => selectedBetIds.has(b.id)) : allBets,
    [allBets, selectionActive, selectedBetIds],
  );
  const [showLeagueTable, setShowLeagueTable] = useState(false);
  const [leagueSortKey, setLeagueSortKey] = useState<LeagueSortKey>('bets');
  const [leagueSortDir, setLeagueSortDir] = useState<'asc' | 'desc'>('desc');

  function handleLeagueSort(key: LeagueSortKey) {
    if (key === leagueSortKey) {
      setLeagueSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setLeagueSortKey(key);
      setLeagueSortDir(key === 'league' ? 'asc' : 'desc');
    }
  }

  const stats = useMemo(() => computeStats(bets, settings.startingBankroll), [bets, settings.startingBankroll]);
  const leagueStats = useMemo(() => computeLeagueStats(bets, settings.startingBankroll), [bets, settings.startingBankroll]);

  const sortedLeagueStats = useMemo(() => {
    return [...leagueStats].sort((a, b) => {
      let cmp = 0;
      switch (leagueSortKey) {
        case 'league':      cmp = a.league.localeCompare(b.league); break;
        case 'bets':        cmp = a.bets - b.bets; break;
        case 'wins':        cmp = a.wins - b.wins; break;
        case 'losses':      cmp = a.losses - b.losses; break;
        case 'winRate':     cmp = a.winRate - b.winRate; break;
        case 'netProfit':   cmp = a.netProfit - b.netProfit; break;
        case 'totalStaked': cmp = a.totalStaked - b.totalStaked; break;
        case 'roiOnStaked': cmp = a.roiOnStaked - b.roiOnStaked; break;
        case 'avgRoiPerBet':cmp = a.avgRoiPerBet - b.avgRoiPerBet; break;
      }
      return leagueSortDir === 'desc' ? -cmp : cmp;
    });
  }, [leagueStats, leagueSortKey, leagueSortDir]);
  const bankrollCurve = useMemo(() => buildBankrollCurve(bets, settings.startingBankroll), [bets, settings.startingBankroll]);
  const drawdownCurve = useMemo(() => buildDrawdownCurve(bets, settings.startingBankroll), [bets, settings.startingBankroll]);
  const evStats = useMemo(() => computeEVStats(bets), [bets]);
  const expectedVsActual = useMemo(() => computeExpectedVsActual(bets), [bets]);
  const evActualCurve = useMemo(() => buildExpectedVsActualCurve(bets), [bets]);
  const priceRangeStats = useMemo(() => computePriceRangeStats(bets), [bets]);
  const favDrawGapStats = useMemo(() => computeFavDrawGapStats(bets), [bets]);
  const edgeScoreStats = useMemo(() => computeEdgeScoreStats(bets), [bets]);
  const edgeTierCurve = useMemo(() => buildEdgeTierCurve(bets), [bets]);

  const actualVsTheory = useMemo(() => {
    const theoryMap = new Map(THEORETICAL_CURVE.map(p => [p.bets, p.bankroll]));
    const points = THEORETICAL_CURVE.map(p => ({
      bets: p.bets,
      theoretical: p.bankroll,
      actual: bankrollCurve.find(a => a.n === p.bets)?.bankroll ?? null,
    }));
    const lastActual = bankrollCurve[bankrollCurve.length - 1];
    if (lastActual && !theoryMap.has(lastActual.n)) {
      points.push({ bets: lastActual.n, theoretical: null as unknown as number, actual: lastActual.bankroll });
    }
    points.sort((a, b) => a.bets - b.bets);
    return points;
  }, [bankrollCurve]);

  const pieData = useMemo(() => {
    const counts: Record<string, number> = { Won: 0, Lost: 0, Pending: 0, Skipped: 0 };
    bets.forEach(b => { counts[b.status] = (counts[b.status] || 0) + 1; });
    return Object.entries(counts).filter(([, v]) => v > 0).map(([name, value]) => ({ name, value }));
  }, [bets]);

  const feeCurve = useMemo(() => {
    const settled = bets.filter(b => b.status === 'Won' || b.status === 'Lost');
    let cum = 0;
    return [{ n: 0, fees: 0 }, ...settled.map((b, i) => ({ n: i + 1, fees: (cum += b.kalshiFee) }))];
  }, [bets]);

  const statCards = [
    { label: 'Starting BR', value: fmtDollar(settings.startingBankroll) },
    { label: 'Current BR', value: fmtDollar(stats.currentBankroll), colored: true, positive: stats.currentBankroll >= settings.startingBankroll },
    { label: 'Peak BR', value: fmtDollar(stats.peakBankroll) },
    { label: 'Net Profit', value: fmtDollar(stats.netProfit), colored: true, positive: stats.netProfit >= 0 },
    { label: 'Total ROI', value: fmtPct(stats.roiOnStarting), colored: true, positive: stats.roiOnStarting >= 0 },
    { label: 'Win Rate', value: fmtPct(stats.winRate) },
    { label: 'Total Bets', value: String(stats.totalBets) },
    { label: 'Pending', value: String(stats.pendingBets) },
    { label: 'Avg Stake', value: fmtDollar(stats.avgRealStake) },
    { label: 'Avg Price', value: stats.avgPrice.toFixed(3) },
    { label: 'Max Drawdown', value: fmtPct(stats.maxDrawdown), colored: true, positive: false },
    { label: 'Win Streak', value: String(stats.longestWinStreak) },
    { label: 'Lose Streak', value: String(stats.longestLoseStreak) },
  ];

  const chartHeight = 200;

  return (
    <div className="space-y-5 sm:space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-white">Stats Dashboard</h2>
        <p className="text-slate-400 text-sm mt-0.5">Performance analytics across all bets</p>
      </div>

      {selectionActive && (
        <div className={`flex items-center gap-3 px-4 py-2.5 rounded-xl border text-xs font-medium ${
          selectedBetIds.size > 0
            ? 'bg-blue-500/10 border-blue-500/30 text-blue-300'
            : 'bg-white/[0.03] border-white/10 text-slate-400'
        }`}>
          <BarChart2 className="w-3.5 h-3.5 shrink-0" />
          {selectedBetIds.size > 0
            ? `Showing stats for ${selectedBetIds.size} selected bet${selectedBetIds.size === 1 ? '' : 's'} — go to Bets tab to change selection`
            : 'Selection mode active but no bets selected — showing all bets'}
        </div>
      )}

      {/* Stat Cards — 2 col mobile, 3 col sm, 5 col lg */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-3">
        {statCards.map(c => (
          <div key={c.label} className="glass-card rounded-xl px-3 py-2.5">
            <p className="text-[10px] sm:text-xs text-slate-500 mb-0.5 uppercase tracking-wider leading-tight">{c.label}</p>
            <p className={`text-sm sm:text-base font-bold leading-tight ${c.colored ? (c.positive ? 'text-emerald-400' : 'text-red-400') : 'text-white'}`}>
              {c.value}
            </p>
          </div>
        ))}
      </div>

      {bets.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center">
          <p className="text-slate-400">No bets yet. Charts will appear once you start tracking.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
          {/* Bankroll Curve */}
          <ChartCard title="Actual Bankroll Curve">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <LineChart data={bankrollCurve} margin={{ left: -8, right: 4, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="n" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={dollarTick} width={44} />
                <Tooltip {...tooltipStyle} formatter={(v: number) => [fmtDollar(v), 'Bankroll']} />
                <Line type="monotone" dataKey="bankroll" stroke="#7c3aed" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Actual vs Theoretical */}
          <ChartCard title="Actual vs Theoretical Growth">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <LineChart data={actualVsTheory} margin={{ left: -8, right: 4, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="bets" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={dollarTick} width={44} />
                <Tooltip {...tooltipStyle} formatter={(v: number | null) => v !== null ? [fmtDollar(v), ''] : ['—', '']} />
                <Legend wrapperStyle={{ fontSize: 11, color: '#94a3b8' }} />
                <Line type="monotone" dataKey="theoretical" stroke="#475569" strokeWidth={1.5} strokeDasharray="5 5" dot={false} name="Theoretical" connectNulls />
                <Line type="monotone" dataKey="actual" stroke="#7c3aed" strokeWidth={2.5} dot={false} name="Actual" connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Net Profit Over Time */}
          <ChartCard title="Net Profit Over Time">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <LineChart data={bankrollCurve} margin={{ left: -8, right: 4, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="n" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={dollarTick} width={44} />
                <Tooltip {...tooltipStyle} formatter={(v: number) => [fmtDollar(v), 'Net Profit']} />
                <Line type="monotone" dataKey="profit" stroke="#10b981" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Staked Volume Over Time */}
          <ChartCard title="Staked Volume Over Time">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <LineChart data={bankrollCurve} margin={{ left: -8, right: 4, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="n" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={dollarTick} width={44} />
                <Tooltip {...tooltipStyle} formatter={(v: number) => [fmtDollar(v), 'Staked']} />
                <Line type="monotone" dataKey="staked" stroke="#3b82f6" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* ROI on Staked Over Time */}
          <ChartCard title="ROI on Staked Over Time">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <LineChart data={bankrollCurve} margin={{ left: -4, right: 4, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="n" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={pctTick} width={36} />
                <Tooltip {...tooltipStyle} formatter={(v: number) => [fmtPct(v), 'ROI on Staked']} />
                <Line type="monotone" dataKey="roiStaked" stroke="#a855f7" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* ROI on Starting BR Over Time */}
          <ChartCard title="ROI on Starting Bankroll Over Time">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <LineChart data={bankrollCurve} margin={{ left: -4, right: 4, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="n" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={pctTick} width={36} />
                <Tooltip {...tooltipStyle} formatter={(v: number) => [fmtPct(v), 'ROI on Starting']} />
                <Line type="monotone" dataKey="roiStarting" stroke="#7c3aed" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Fees Paid Over Time */}
          <ChartCard title="Fees Paid Over Time">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <LineChart data={feeCurve} margin={{ left: -8, right: 4, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="n" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={dollarTick} width={44} />
                <Tooltip {...tooltipStyle} formatter={(v: number) => [fmtDollar(v), 'Cumulative Fees']} />
                <Line type="monotone" dataKey="fees" stroke="#ef4444" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Drawdown Chart */}
          <ChartCard title="Drawdown %">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <LineChart data={drawdownCurve} margin={{ left: -4, right: 4, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="n" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={v => `${v.toFixed(0)}%`} width={36} />
                <Tooltip {...tooltipStyle} formatter={(v: number) => [`${v.toFixed(1)}%`, 'Drawdown']} />
                <Line type="monotone" dataKey="drawdown" stroke="#ef4444" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Bet Outcomes Pie */}
          <ChartCard title="Bet Outcomes">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  outerRadius={70}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  labelLine={false}
                >
                  {pieData.map(entry => (
                    <Cell key={entry.name} fill={PIE_COLORS[entry.name as keyof typeof PIE_COLORS] || '#6b7280'} />
                  ))}
                </Pie>
                <Tooltip {...tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Net Profit by League */}
          <ChartCard title="Net Profit by League">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <BarChart data={leagueStats} margin={{ left: -8, right: 4, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="league" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={dollarTick} width={44} />
                <Tooltip {...tooltipStyle} formatter={(v: number) => [fmtDollar(v), 'Net Profit']} />
                <Bar dataKey="netProfit" radius={[4, 4, 0, 0]}>
                  {leagueStats.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* ROI on Staked by League */}
          <ChartCard title="ROI on Staked by League">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <BarChart data={leagueStats} margin={{ left: -4, right: 4, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="league" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={pctTick} width={36} />
                <Tooltip {...tooltipStyle} formatter={(v: number) => [fmtPct(v), 'ROI on Staked']} />
                <Bar dataKey="roiOnStaked" radius={[4, 4, 0, 0]}>
                  {leagueStats.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Win Rate by League */}
          <ChartCard title="Win Rate by League">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <BarChart data={leagueStats} margin={{ left: -4, right: 4, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="league" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={pctTick} domain={[0, 1]} width={36} />
                <Tooltip {...tooltipStyle} formatter={(v: number) => [fmtPct(v), 'Win Rate']} />
                <Bar dataKey="winRate" radius={[4, 4, 0, 0]}>
                  {leagueStats.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
      )}

      {/* League Performance — mobile cards / desktop table */}
      {leagueStats.length > 0 && (
        <div className="glass-card rounded-2xl overflow-hidden">
          <button
            onClick={() => setShowLeagueTable(v => !v)}
            className="w-full flex items-center justify-between px-5 py-4 border-b border-white/5 hover:bg-white/[0.02] transition"
          >
            <h3 className="text-sm font-semibold text-white">League Performance</h3>
            {showLeagueTable ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
          </button>
          {showLeagueTable && (
            <>
              {/* Mobile cards */}
              <div className="sm:hidden p-3 space-y-3">
                {leagueStats.map(ls => <LeagueCard key={ls.league} ls={ls} />)}
              </div>
              {/* Desktop table */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/5">
                      {([
                        ['league',      'League'],
                        ['bets',        'Bets'],
                        ['wins',        'Wins'],
                        ['losses',      'Losses'],
                        ['winRate',     'Win Rate'],
                        ['totalStaked', 'Total Staked'],
                        ['netProfit',   'Net Profit'],
                        ['roiOnStaked', 'ROI Staked'],
                        ['avgRoiPerBet','Avg ROI/Bet'],
                      ] as [LeagueSortKey, string][]).map(([key, label]) => (
                        <th
                          key={key}
                          onClick={() => handleLeagueSort(key)}
                          className={`px-3 py-3 text-left text-xs font-semibold whitespace-nowrap cursor-pointer select-none transition-colors hover:text-slate-300 ${leagueSortKey === key ? 'text-slate-300' : 'text-slate-400'}`}
                        >
                          {label}
                          <LeagueSortIcon col={key} sortKey={leagueSortKey} dir={leagueSortDir} />
                        </th>
                      ))}
                      {/* Non-sortable columns */}
                      {['ROI Start','Avg Fee','Avg Stake','Avg Price'].map(h => (
                        <th key={h} className="px-3 py-3 text-left text-xs font-semibold text-slate-400 whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {sortedLeagueStats.map(ls => (
                      <tr key={ls.league} className="border-b border-white/5 hover:bg-white/5">
                        <td className="px-3 py-3 text-white font-medium">{ls.league}</td>
                        <td className="px-3 py-3 text-slate-300">{ls.bets}</td>
                        <td className="px-3 py-3 text-emerald-400">{ls.wins}</td>
                        <td className="px-3 py-3 text-red-400">{ls.losses}</td>
                        <td className="px-3 py-3 text-slate-300">{fmtPct(ls.winRate)}</td>
                        <td className="px-3 py-3 text-slate-300">{fmtDollar(ls.totalStaked)}</td>
                        <td className={`px-3 py-3 font-medium ${ls.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{fmtDollar(ls.netProfit)}</td>
                        <td className={`px-3 py-3 ${ls.roiOnStaked >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{fmtPct(ls.roiOnStaked)}</td>
                        <td className={`px-3 py-3 ${ls.avgRoiPerBet >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{fmtPct(ls.avgRoiPerBet)}</td>
                        <td className={`px-3 py-3 ${ls.roiOnStarting >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{fmtPct(ls.roiOnStarting)}</td>
                        <td className="px-3 py-3 text-slate-300">{fmtDollar(ls.avgKalshiFee)}</td>
                        <td className="px-3 py-3 text-slate-300">{fmtDollar(ls.avgStake)}</td>
                        <td className="px-3 py-3 text-slate-300">{ls.avgPrice.toFixed(3)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* Edge Analysis */}
      {bets.filter(b => b.status !== 'Skipped').length > 0 && (
        <EdgeAnalysisSection
          evStats={evStats}
          expectedVsActual={expectedVsActual}
          evActualCurve={evActualCurve}
          priceRangeStats={priceRangeStats}
          favDrawGapStats={favDrawGapStats}
          edgeScoreStats={edgeScoreStats}
          edgeTierCurve={edgeTierCurve}
        />
      )}

    </div>
  );
}
