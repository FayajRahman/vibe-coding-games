import { Car, Coins, Home, RotateCcw, Trophy } from 'lucide-react';
import { RunSummary } from '../types/game';

interface GameOverModalProps {
  summary: RunSummary;
  onRestart: () => void;
  onOpenGarage: () => void;
  onMainMenu: () => void;
}

export function GameOverModal({
  summary,
  onRestart,
  onOpenGarage,
  onMainMenu,
}: GameOverModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0a0f1c]/95 p-6 text-white">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-rose-400">{summary.crashReason}</div>
            <h2 className="mt-0.5 font-display text-3xl font-bold text-white">Wrecked!</h2>
          </div>

          {summary.isNewHighScore && (
            <div className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1 text-xs font-bold text-slate-950">
              <Trophy className="h-3.5 w-3.5" />
              <span>New Record</span>
            </div>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
            <div className="text-xs text-slate-400">Final Score</div>
            <div className="mt-0.5 font-mono-tabular text-2xl font-bold text-white">
              {summary.score.toLocaleString()}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
            <div className="text-xs text-slate-400">Best Score</div>
            <div className="mt-0.5 font-mono-tabular text-2xl font-bold text-amber-400">
              {summary.highScore.toLocaleString()}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
            <div className="text-xs text-slate-400">Distance</div>
            <div className="mt-0.5 font-mono-tabular text-lg font-bold text-cyan-300">
              {summary.distanceMeters.toLocaleString()} m
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
            <div className="text-xs text-slate-400">Top Speed</div>
            <div className="mt-0.5 font-mono-tabular text-lg font-bold text-white">
              {summary.topSpeedKmh} km/h
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-2.5 text-sm">
          <div className="flex items-center gap-2 font-semibold text-amber-300">
            <Coins className="h-4 w-4" />
            <span>+{summary.coinsEarned} Coins Collected</span>
          </div>
          <span className="font-mono-tabular text-xs text-slate-300">
            {summary.nearMisses} Near Misses
          </span>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onRestart}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 font-display text-base font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Restart Race</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenGarage}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/8 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/14 cursor-pointer"
            >
              <Car className="h-4 w-4 text-cyan-400" />
              <span>Garage</span>
            </button>

            <button
              type="button"
              onClick={onMainMenu}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/8 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/14 cursor-pointer"
            >
              <Home className="h-4 w-4 text-slate-300" />
              <span>Main Menu</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
