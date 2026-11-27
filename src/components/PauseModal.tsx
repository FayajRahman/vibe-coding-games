import { Car, Home, Music, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';

interface PauseModalProps {
  musicMuted: boolean;
  sfxMuted: boolean;
  onResume: () => void;
  onRestart: () => void;
  onOpenGarage: () => void;
  onMainMenu: () => void;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
}

export function PauseModal({
  musicMuted,
  sfxMuted,
  onResume,
  onRestart,
  onOpenGarage,
  onMainMenu,
  onToggleMusic,
  onToggleSfx,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#0a0f1c]/95 p-6 text-white">
        <h2 className="font-display text-2xl font-bold text-white">Race Paused</h2>
        <p className="mt-1 text-sm text-slate-400">
          Catch your breath or adjust audio before hitting the highway again.
        </p>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 font-display text-base font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Resume Race</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/8 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/14 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4 text-cyan-400" />
            <span>Restart Run</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleMusic}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
            >
              <Music className="h-3.5 w-3.5 text-cyan-400" />
              <span>{musicMuted ? 'Music Off' : 'Music On'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleSfx}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
            >
              {sfxMuted ? (
                <VolumeX className="h-3.5 w-3.5 text-slate-400" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-amber-400" />
              )}
              <span>{sfxMuted ? 'SFX Off' : 'SFX On'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={onOpenGarage}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
            >
              <Car className="h-4 w-4 text-amber-400" />
              <span>Garage</span>
            </button>

            <button
              type="button"
              onClick={onMainMenu}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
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
