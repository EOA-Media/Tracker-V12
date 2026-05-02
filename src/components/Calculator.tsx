import { useState } from 'react';
import { CheckCircle, XCircle, Save, AlertTriangle, ChevronDown, ChevronUp, ShieldAlert } from 'lucide-react';
import { parseProb, calculateBet } from '../utils/calculations';
import { computeStats, calcMarketEV, calcStrategyEV } from '../utils/stats';
import { useApp } from '../context/AppContext';
import type { CalculatorResult } from '../types';

function fmt(n: number, dec = 2) {
  return n.toFixed(dec);
}
function fmtPct(n: number, dec = 1) {
  return (n * 100).toFixed(dec) + '%';
}
function fmtDollar(n: number) {
  return '$' + n.toFixed(2);
}

export default function Calculator() {
  const { addBet, settings, bets } = useApp();

  const [inputs, setInputs] = useState({
    league: '',
    match: '',
    matchDate: new Date().toISOString().split('T')[0],
    homeTeam: '',
    awayTeam: '',
    homeWinYes: '',
    homeWinNo: '',
    drawYes: '',
    drawNo: '',
    awayWinYes: '',
    awayWinNo: '',
  });

  const [result, setResult] = useState<CalculatorResult | null>(null);
  const [brakeEnabled, setBrakeEnabled] = useState(true);
  const [showActuals, setShowActuals] = useState(false);
  const [actuals, setActuals] = useState({ realStake: '', payoutIfWin: '' });
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState('');

  const { currentBankroll, peakBankroll } = computeStats(bets, settings.startingBankroll);

  function set(field: string, val: string) {
    setInputs(prev => ({ ...prev, [field]: val }));
    setResult(null);
    setShowActuals(false);
    setSaved(false);
    setSaveError('');
  }

  function handleCalculate(e: React.FormEvent) {
    e.preventDefault();
    const hp = parseProb(inputs.homeWinYes);
    const dp = parseProb(inputs.drawYes);
    const ap = parseProb(inputs.awayWinYes);
    if (isNaN(hp) || isNaN(dp) || isNaN(ap)) return;

    const hnp = inputs.homeWinNo.trim() ? parseProb(inputs.homeWinNo) : undefined;
    const anp = inputs.awayWinNo.trim() ? parseProb(inputs.awayWinNo) : undefined;

    const res = calculateBet(hp, dp, ap, currentBankroll, peakBankroll, hnp, anp, brakeEnabled);
    setResult(res);
    setActuals({
      realStake: fmt(res.idealStake),
      payoutIfWin: fmt(res.estimatedPayout),
    });
    setShowActuals(true);
    setSaved(false);
    setSaveError('');
  }

  function handleSave() {
    if (!result) return;
    if (settings.demoMode) { setSaveError('Cannot save bets in demo mode.'); return; }
    if (!inputs.league.trim() || !inputs.homeTeam.trim() || !inputs.awayTeam.trim()) {
      setSaveError('League, home team, and away team are required.');
      return;
    }
    const realStake = parseFloat(actuals.realStake) || 0;
    const payoutIfWin = parseFloat(actuals.payoutIfWin) || 0;
    const kalshiFee = Math.max(0, result.idealStake - realStake);
    const grossProfitIfWin = payoutIfWin - result.idealStake;
    const profitLoss = 0;
    const roiOnStake = 0;

    addBet({
      id: `bet-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      date: inputs.matchDate,
      league: inputs.league,
      match: inputs.match || `${inputs.homeTeam} vs ${inputs.awayTeam}`,
      homeTeam: inputs.homeTeam,
      awayTeam: inputs.awayTeam,
      weakestTeam: result.weakestTeam,
      betSide: result.betSide,
      status: result.qualifies ? 'Pending' : 'Skipped',
      homeYesProb: result.homeWinProb,
      drawYesProb: result.drawProb,
      awayYesProb: result.awayWinProb,
      noProb: result.noProb,
      favDrawGap: result.favDrawGap,
      noScore: result.noScore,
      gapScore: result.gapScore,
      edgeScore: result.edgeScore,
      baseBetPct: result.baseBetPct,
      finalBetPct: result.finalBetPct,
      brakActive: result.brakeActive,
      price: result.price,
      idealStake: result.idealStake,
      realStake: result.qualifies ? realStake : 0,
      payoutIfWin: result.qualifies ? payoutIfWin : 0,
      kalshiFee: result.qualifies ? kalshiFee : 0,
      grossProfitIfWin,
      profitLoss,
      roiOnStake,
      bankrollBefore: currentBankroll,
      notes: '',
      qualifies: result.qualifies,
      createdAt: new Date().toISOString(),
    });

    setSaved(true);
    setSaveError('');
    setInputs({
      league: '',
      match: '',
      matchDate: new Date().toISOString().split('T')[0],
      homeTeam: '',
      awayTeam: '',
      homeWinYes: '',
      homeWinNo: '',
      drawYes: '',
      drawNo: '',
      awayWinYes: '',
      awayWinNo: '',
    });
    setResult(null);
    setShowActuals(false);
  }

  const resultItems = result ? [
    ['Weakest Team', result.weakestTeam],
    ['Bet Side', result.betSide],
    ['No Probability', fmtPct(result.noProb)],
    ['Fav-Draw Gap', fmtPct(result.favDrawGap)],
    ['Price (Kalshi)', fmt(result.price)],
    ['NoScore', fmt(result.noScore, 3)],
    ['GapScore', fmt(result.gapScore, 3)],
    ['EdgeScore', fmt(result.edgeScore, 3)],
    ['Base Stake %', fmtPct(result.baseBetPct)],
    ['Final Stake %', fmtPct(result.finalBetPct)],
    ['Ideal Stake', fmtDollar(result.idealStake)],
    ['Est. Gross Profit', fmtDollar(result.grossProfitIfWin)],
  ] : [];

  return (
    <div className="max-w-3xl mx-auto space-y-4 sm:space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-white">Calculator</h2>
        <p className="text-slate-400 text-sm mt-0.5">Evaluate a match and size your bet</p>
      </div>

      <div className="glass-card rounded-2xl p-4 sm:p-6">
        {/* Bankroll display */}
        <div className="flex flex-wrap items-center gap-4 sm:gap-6 mb-5 pb-4 border-b border-white/5">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-slate-500 mb-0.5">Current</p>
            <span className="text-xl sm:text-2xl font-bold text-white">{fmtDollar(currentBankroll)}</span>
          </div>
          <div className="w-px h-8 bg-white/10" />
          <div>
            <p className="text-[10px] uppercase tracking-wider text-slate-500 mb-0.5">Peak</p>
            <span className="text-base sm:text-lg font-semibold text-slate-300">{fmtDollar(peakBankroll)}</span>
          </div>
          <div className="ml-auto">
            <button
              type="button"
              onClick={() => { setBrakeEnabled(v => !v); setResult(null); }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                brakeEnabled
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25'
                  : 'bg-white/5 border-white/10 text-slate-500 hover:bg-white/10 hover:text-slate-300'
              }`}
              title="When enabled, stake is reduced by 60% if bankroll drops more than 30% from peak"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Drawdown Brake {brakeEnabled ? 'On' : 'Off'}
            </button>
            {!brakeEnabled && (
              <p className="text-[10px] text-slate-500 mt-1 text-right">Brake disabled — full stake used</p>
            )}
          </div>
        </div>

        <form onSubmit={handleCalculate} className="space-y-5">
          {/* Match Info */}
          <div>
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Match Info</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">League</label>
                <input className="input-field w-full" value={inputs.league} onChange={e => set('league', e.target.value)} placeholder="e.g. SP1" required />
              </div>
              <div>
                <label className="label">Date</label>
                <input type="date" className="input-field w-full" value={inputs.matchDate} onChange={e => set('matchDate', e.target.value)} />
              </div>
              <div className="col-span-2">
                <label className="label">Match Name (optional)</label>
                <input className="input-field w-full" value={inputs.match} onChange={e => set('match', e.target.value)} placeholder="Auto-generated if blank" />
              </div>
              <div>
                <label className="label">Home Team</label>
                <input className="input-field w-full" value={inputs.homeTeam} onChange={e => set('homeTeam', e.target.value)} placeholder="Home team" required />
              </div>
              <div>
                <label className="label">Away Team</label>
                <input className="input-field w-full" value={inputs.awayTeam} onChange={e => set('awayTeam', e.target.value)} placeholder="Away team" required />
              </div>
            </div>
          </div>

          {/* Probabilities — 3-col on sm+, stacked on mobile */}
          <div>
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Probabilities</h3>
            <p className="text-xs text-slate-500 mb-3">Decimal (0.82), percent (82), or 82%. NO for weakest team = price.</p>

            {/* On mobile: each market is a row of YES/NO side by side */}
            <div className="space-y-4 sm:space-y-0 sm:grid sm:grid-cols-3 sm:gap-x-4 sm:gap-y-3">
              {[
                { label: 'Home Win', yesKey: 'homeWinYes', noKey: 'homeWinNo', yesPlaceholder: '0.55', noPlaceholder: '0.45' },
                { label: 'Draw', yesKey: 'drawYes', noKey: 'drawNo', yesPlaceholder: '0.25', noPlaceholder: '0.75' },
                { label: 'Away Win', yesKey: 'awayWinYes', noKey: 'awayWinNo', yesPlaceholder: '0.15', noPlaceholder: '0.85' },
              ].map(m => (
                <div key={m.label}>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">{m.label}</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="label">YES</label>
                      <input
                        className="input-field w-full"
                        value={inputs[m.yesKey as keyof typeof inputs]}
                        onChange={e => set(m.yesKey, e.target.value)}
                        placeholder={m.yesPlaceholder}
                        required
                      />
                    </div>
                    <div>
                      <label className="label">NO</label>
                      <input
                        className="input-field w-full"
                        value={inputs[m.noKey as keyof typeof inputs]}
                        onChange={e => set(m.noKey, e.target.value)}
                        placeholder={m.noPlaceholder}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button type="submit" className="w-full btn-primary py-3.5 text-base font-semibold">
            Calculate Bet
          </button>
        </form>
      </div>

      {/* Result */}
      {result && (
        <div className="glass-card rounded-2xl p-4 sm:p-6 space-y-4 sm:space-y-5">
          {/* Qualify banner */}
          <div className={`flex items-center gap-3 p-3.5 rounded-xl border ${
            result.qualifies
              ? 'bg-emerald-500/10 border-emerald-500/30'
              : 'bg-amber-500/10 border-amber-500/30'
          }`}>
            {result.qualifies
              ? <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
              : <XCircle className="w-5 h-5 text-amber-400 shrink-0" />}
            <div>
              <p className={`text-sm font-semibold ${result.qualifies ? 'text-emerald-400' : 'text-amber-400'}`}>
                {result.qualifies ? 'Bet Qualifies' : 'Skip — Does Not Qualify'}
              </p>
              {result.brakeActive && (
                <p className="text-xs text-red-400 mt-0.5">Bankroll brake active — stake reduced 60%</p>
              )}
            </div>
          </div>

          {/* Result cards — 2 col on mobile, 3 col on sm+ */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3">
            {resultItems.map(([k, v]) => (
              <div key={k} className="rounded-xl px-3 py-2.5" style={{ background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.12)' }}>
                <p className="text-[11px] text-slate-500 mb-0.5 leading-tight">{k}</p>
                <p className="text-sm font-semibold text-white">{v}</p>
              </div>
            ))}
          </div>

          {/* EV Box */}
          {(() => {
            const evInput = {
              status: 'Pending' as const,
              idealStake: result.idealStake,
              payoutIfWin: result.estimatedPayout,
              noProb: result.noProb,
              edgeScore: result.edgeScore,
            };
            const { marketEVPct } = calcMarketEV(evInput);
            const { strategyEVPct } = calcStrategyEV(evInput);
            const evPositive = (v: number) => v > 0 ? 'text-emerald-400' : v < 0 ? 'text-red-400' : 'text-slate-400';
            return (
              <div className="grid grid-cols-2 gap-2 sm:gap-3">
                <div className="rounded-xl px-3 py-3" style={{ background: 'rgba(16,185,129,0.06)', border: '1px solid rgba(16,185,129,0.15)' }}>
                  <p className="text-[11px] text-slate-500 mb-0.5 leading-tight">Market EV%</p>
                  <p className={`text-base font-bold ${evPositive(marketEVPct)}`}>{(marketEVPct * 100).toFixed(2)}%</p>
                  <p className="text-[10px] text-slate-600 mt-0.5">Based on market no-prob</p>
                </div>
                <div className="rounded-xl px-3 py-3" style={{ background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.15)' }}>
                  <p className="text-[11px] text-slate-500 mb-0.5 leading-tight">Strategy EV%</p>
                  <p className={`text-base font-bold ${evPositive(strategyEVPct)}`}>{(strategyEVPct * 100).toFixed(2)}%</p>
                  <p className="text-[10px] text-slate-600 mt-0.5">Edge-adjusted model prob</p>
                </div>
              </div>
            );
          })()}

          {/* Kalshi Actuals */}
          {showActuals && result.qualifies && (
            <div className="border-t border-white/5 pt-4">
              <button
                type="button"
                onClick={() => setShowActuals(!showActuals)}
                className="flex items-center gap-1.5 text-sm font-semibold text-white mb-3"
              >
                Kalshi Actuals
                {showActuals ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {/* Stack on mobile, row on sm+ */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="label">Real Stake ($)</label>
                  <input
                    className="input-field w-full text-base"
                    type="number"
                    step="0.01"
                    inputMode="decimal"
                    value={actuals.realStake}
                    onChange={e => {
                      const rs = e.target.value;
                      const rsNum = parseFloat(rs);
                      const autoPayoutIfWin = result && !isNaN(rsNum) && result.price > 0
                        ? fmt(rsNum / result.price)
                        : actuals.payoutIfWin;
                      setActuals(a => ({ ...a, realStake: rs, payoutIfWin: autoPayoutIfWin }));
                    }}
                  />
                </div>
                <div>
                  <label className="label">Payout if Win ($)</label>
                  <input
                    className="input-field w-full text-base"
                    type="number"
                    step="0.01"
                    inputMode="decimal"
                    value={actuals.payoutIfWin}
                    onChange={e => setActuals(a => ({ ...a, payoutIfWin: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="label">Kalshi Fee ($) <span className="text-slate-600 font-normal normal-case">auto</span></label>
                  <div className="input-field w-full text-base flex items-center text-slate-400 cursor-default select-none"
                    style={{ opacity: 0.7 }}>
                    {result && !isNaN(parseFloat(actuals.realStake))
                      ? fmtDollar(Math.max(0, result.idealStake - parseFloat(actuals.realStake)))
                      : '$0.00'}
                  </div>
                </div>
              </div>
              {actuals.payoutIfWin && actuals.realStake && result && (
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-3 py-3">
                    <p className="text-xs text-slate-500 mb-1">Net Profit if Win</p>
                    <p className="text-base font-semibold text-emerald-400">
                      {fmtDollar(parseFloat(actuals.payoutIfWin) - result.idealStake)}
                    </p>
                  </div>
                  <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-3">
                    <p className="text-xs text-slate-500 mb-1">Net Loss if Lost</p>
                    <p className="text-base font-semibold text-red-400">
                      {fmtDollar(-result.idealStake)}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {saveError && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {saveError}
            </div>
          )}

          {saved ? (
            <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm">
              <CheckCircle className="w-4 h-4 shrink-0" />
              Bet saved successfully.
            </div>
          ) : (
            <button onClick={handleSave} className="w-full btn-primary py-3.5 text-base font-semibold flex items-center justify-center gap-2">
              <Save className="w-5 h-5" />
              {result.qualifies ? 'Save Bet' : 'Save as Skipped'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
