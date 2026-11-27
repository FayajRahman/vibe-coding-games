import { Car, Coins, Gauge, MapPin, Play, SunMoon, Trophy, Volume2, VolumeX, Music } from 'lucide-react';
import { ENVIRONMENTS, getEffectiveCarStats } from '../data/cars';
import { CarSpec, EnvironmentId, SaveData, TimeOfDayMode } from '../types/game';

interface MainMenuProps {
  save: SaveData;
  selectedCar: CarSpec;
  onPlay: () => void;
  onOpenGarage: () => void;
  onSelectEnvironment: (envId: EnvironmentId) => void;
  onSelectTimeMode: (mode: TimeOfDayMode) => void;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
}

const TIME_MODES: { id: TimeOfDayMode; label: string }[] = [
  { id: 'dynamic', label: 'Dynamic Cycle' },
  { id: 'day', label: 'Day' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'night', label: 'Night' },
];

export function MainMenu({
  save,
  selectedCar,
  onPlay,
  onOpenGarage,
  onSelectEnvironment,
  onSelectTimeMode,
  onToggleMusic,
  onToggleSfx,
}: MainMenuProps) {
  const effectiveStats = getEffectiveCarStats(selectedCar, save.upgrades[selectedCar.id]);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6">
      {/* Top Bar */}
      <header className="pointer-events-auto flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/12 bg-[#080c15]/88 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500 text-slate-950">
            <Gauge className="h-5 w-5" />
          </div>
          <h1 className="font-display text-lg font-bold tracking-wide text-white sm:text-2xl whitespace-nowrap">
            Ultimate Street Racer 3D
          </h1>
        </div>

        <div className="flex items-center gap-4 sm:gap-6">
          <div className="flex items-center gap-2 text-sm text-slate-300">
            <Trophy className="h-4 w-4 text-amber-400" />
            <span className="text-slate-400">Best</span>
            <span className="font-mono-tabular font-bold text-white">
              {save.highScore.toLocaleString()}
            </span>
          </div>

          <div className="h-4 w-px bg-white/15" />

          <div className="flex items-center gap-2 text-sm text-slate-300">
            <Coins className="h-4 w-4 text-amber-400" />
            <span className="font-mono-tabular font-bold text-amber-300">
              {save.coins.toLocaleString()}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleMusic}
              title={save.musicMuted ? 'Unmute Music' : 'Mute Music'}
              className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                save.musicMuted
                  ? 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
                  : 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
              }`}
            >
              <Music className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{save.musicMuted ? 'Music Off' : 'Music On'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleSfx}
              title={save.sfxMuted ? 'Unmute SFX' : 'Mute SFX'}
              className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                save.sfxMuted
                  ? 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
                  : 'border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
              }`}
            >
              {save.sfxMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{save.sfxMuted ? 'SFX Off' : 'SFX On'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Bottom Dock keeping Center 3D Car 100% Unobstructed */}
      <div className="pointer-events-auto mx-auto w-full max-w-5xl rounded-2xl border border-white/12 bg-[#080c15]/90 p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center">
          {/* Selected Car & Primary Actions */}
          <div className="flex flex-col gap-3 lg:col-span-5">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <div className="text-xs font-medium text-amber-400">
                  {selectedCar.carClass} · {effectiveStats.topSpeed} km/h Top Speed
                </div>
                <div className="font-display text-xl font-bold text-white">
                  {selectedCar.name}
                </div>
              </div>
              <div className="text-xs text-slate-400">
                Best Run: <span className="font-mono-tabular text-slate-200">{save.bestDistance.toLocaleString()} m</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onPlay}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 font-display text-base font-bold text-slate-950 transition-transform hover:bg-amber-400 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-5 w-5 fill-current" />
                <span>Start Race</span>
              </button>

              <button
                type="button"
                onClick={onOpenGarage}
                className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/8 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/14 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Car className="h-4 w-4 text-cyan-400" />
                <span>Garage & Cars</span>
              </button>
            </div>
          </div>

          <div className="hidden h-20 w-px bg-white/10 lg:block lg:col-span-1 lg:mx-auto" />

          {/* Environment & Time Controls */}
          <div className="flex flex-col gap-3 lg:col-span-6">
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-400">
                <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                <span>Road Environment</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-white/5 p-1">
                {ENVIRONMENTS.map((env) => {
                  const active = save.selectedEnvironment === env.id;
                  return (
                    <button
                      key={env.id}
                      type="button"
                      onClick={() => onSelectEnvironment(env.id)}
                      className={`rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap truncate cursor-pointer ${
                        active
                          ? 'bg-cyan-500 text-slate-950'
                          : 'text-slate-300 hover:bg-white/8 hover:text-white'
                      }`}
                    >
                      {env.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-400">
                <SunMoon className="h-3.5 w-3.5 text-amber-400" />
                <span>Lighting & Time of Day</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-white/5 p-1">
                {TIME_MODES.map((tm) => {
                  const active = save.timeMode === tm.id;
                  return (
                    <button
                      key={tm.id}
                      type="button"
                      onClick={() => onSelectTimeMode(tm.id)}
                      className={`rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap truncate cursor-pointer ${
                        active
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:bg-white/8 hover:text-white'
                      }`}
                    >
                      {tm.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Concise Controls Reference */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-xs text-slate-400">
          <span>Controls: W / Up Accelerate · S / Down Brake · A / D or Left / Right Steer · Space Nitro</span>
          <span>C Camera View · P Pause</span>
        </div>
      </div>
    </div>
  );
}
