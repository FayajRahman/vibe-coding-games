import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Coins,
  Flame,
  Gamepad2,
  Music,
  Pause,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CameraMode, HudTelemetry, InputState } from '../types/game';

interface GameHUDProps {
  telemetry: HudTelemetry;
  cameraMode: CameraMode;
  musicMuted: boolean;
  sfxMuted: boolean;
  showTouchControls: boolean;
  onToggleTouchControls: () => void;
  onCycleCamera: () => void;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
  onPause: () => void;
  onTouchInput: (key: keyof InputState, pressed: boolean) => void;
}

export function GameHUD({
  telemetry,
  cameraMode,
  musicMuted,
  sfxMuted,
  showTouchControls,
  onToggleTouchControls,
  onCycleCamera,
  onToggleMusic,
  onToggleSfx,
  onPause,
  onTouchInput,
}: GameHUDProps) {
  const [visibleEventId, setVisibleEventId] = useState<number | null>(null);

  useEffect(() => {
    if (!telemetry.lastEvent) return;
    setVisibleEventId(telemetry.lastEvent.id);
    const timer = window.setTimeout(() => {
      setVisibleEventId((curr) => (curr === telemetry.lastEvent?.id ? null : curr));
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [telemetry.lastEvent]);

  const speedPct = Math.min(1, telemetry.speedKmh / Math.max(200, telemetry.maxSpeedKmh * 1.25));
  const arcTotal = 210;
  const arcOffset = arcTotal * (1 - speedPct);

  const distDisplay =
    telemetry.distanceMeters >= 1000
      ? `${(telemetry.distanceMeters / 1000).toFixed(2)} km`
      : `${telemetry.distanceMeters} m`;

  const cameraLabel =
    cameraMode === 'chase' ? 'Chase' : cameraMode === 'far' ? 'Far Cam' : 'Hood';

  const makeTouchHandlers = (key: keyof InputState) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      onTouchInput(key, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      onTouchInput(key, false);
    },
    onPointerLeave: () => onTouchInput(key, false),
    onPointerCancel: () => onTouchInput(key, false),
  });

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Row: Telemetry & Action Controls */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left Telemetry */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-xl border border-white/12 bg-[#080c15]/85 px-3.5 py-2 sm:gap-5 sm:px-4 sm:py-2.5">
          <div>
            <div className="text-[11px] font-medium text-slate-400">Score</div>
            <div className="font-mono-tabular text-lg font-bold text-white sm:text-2xl">
              {telemetry.score.toLocaleString()}
            </div>
          </div>

          <div className="h-7 w-px bg-white/10" />

          <div>
            <div className="text-[11px] font-medium text-slate-400">Distance</div>
            <div className="font-mono-tabular text-sm font-bold text-cyan-300 sm:text-base">
              {distDisplay}
            </div>
          </div>

          <div className="h-7 w-px bg-white/10" />

          <div>
            <div className="text-[11px] font-medium text-slate-400">Coins</div>
            <div className="flex items-center gap-1 font-mono-tabular text-sm font-bold text-amber-300 sm:text-base">
              <Coins className="h-3.5 w-3.5 text-amber-400" />
              <span>{telemetry.runCoins}</span>
            </div>
          </div>

          <div className="hidden h-7 w-px bg-white/10 md:block" />

          <div className="hidden md:block">
            <div className="text-[11px] font-medium text-slate-400">Environment</div>
            <div className="text-xs font-semibold text-slate-200">
              {telemetry.timeLabel} · Tier {telemetry.difficultyLevel}
            </div>
          </div>
        </div>

        {/* Top-Right Action Controls + Compact Speed/Nitro when Touch is Active */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onCycleCamera}
              title="Switch Camera (C)"
              className="flex h-9 items-center gap-1.5 rounded-xl border border-white/12 bg-[#080c15]/85 px-2.5 text-xs font-semibold text-slate-200 hover:bg-white/12 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Camera className="h-4 w-4 text-cyan-400" />
              <span className="hidden sm:inline">{cameraLabel}</span>
            </button>

            <button
              type="button"
              onClick={onToggleTouchControls}
              title="Toggle On-Screen Controls"
              className={`flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                showTouchControls
                  ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                  : 'border-white/12 bg-[#080c15]/85 text-slate-300 hover:bg-white/12'
              }`}
            >
              <Gamepad2 className="h-4 w-4" />
              <span className="hidden md:inline">Touch</span>
            </button>

            <button
              type="button"
              onClick={onToggleMusic}
              title={musicMuted ? 'Unmute Music' : 'Mute Music'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/12 bg-[#080c15]/85 text-slate-200 hover:bg-white/12 cursor-pointer"
            >
              <Music className={`h-4 w-4 ${musicMuted ? 'text-slate-500' : 'text-cyan-400'}`} />
            </button>

            <button
              type="button"
              onClick={onToggleSfx}
              title={sfxMuted ? 'Unmute SFX' : 'Mute SFX'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/12 bg-[#080c15]/85 text-slate-200 hover:bg-white/12 cursor-pointer"
            >
              {sfxMuted ? (
                <VolumeX className="h-4 w-4 text-slate-500" />
              ) : (
                <Volume2 className="h-4 w-4 text-amber-400" />
              )}
            </button>

            <button
              type="button"
              onClick={onPause}
              title="Pause (P / Esc)"
              className="flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-[#080c15]/90 px-2.5 text-xs font-semibold text-white hover:bg-white/15 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Pause className="h-4 w-4" />
              <span className="hidden sm:inline">Pause</span>
            </button>
          </div>

          {showTouchControls && (
            <div className="flex items-center gap-3 rounded-xl border border-white/12 bg-[#080c15]/85 px-3 py-2">
              <div className="relative flex h-14 w-14 items-center justify-center shrink-0">
                <svg viewBox="0 0 120 120" className="h-full w-full -rotate-[215deg]">
                  <circle
                    cx="60"
                    cy="60"
                    r="48"
                    fill="none"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="10"
                    strokeDasharray={`${arcTotal} 360`}
                    strokeLinecap="round"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="48"
                    fill="none"
                    stroke={telemetry.nitroActive ? '#38bdf8' : '#f59e0b'}
                    strokeWidth="10"
                    strokeDasharray={`${arcTotal} 360`}
                    strokeDashoffset={arcOffset}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center pt-0.5">
                  <span className="font-mono-tabular text-base font-bold leading-none text-white">
                    {telemetry.speedKmh}
                  </span>
                  <span className="text-[8px] font-semibold text-slate-400">KM/H</span>
                </div>
              </div>

              <div className="flex w-28 flex-col gap-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-mono-tabular font-bold text-amber-400">
                    G{telemetry.gear}
                  </span>
                  <span className="flex items-center gap-0.5 font-mono-tabular font-bold text-cyan-300">
                    <Flame className="h-3 w-3" />
                    {telemetry.nitro}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full transition-all duration-75 ${
                      telemetry.nitroActive
                        ? 'bg-cyan-400'
                        : telemetry.nitro > 25
                          ? 'bg-amber-400'
                          : 'bg-rose-500'
                    }`}
                    style={{ width: `${telemetry.nitro}%` }}
                  />
                </div>
                <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full ${
                      telemetry.rpmRatio > 0.85 ? 'bg-rose-500' : 'bg-emerald-400'
                    }`}
                    style={{ width: `${Math.round(telemetry.rpmRatio * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Transient Near-Miss Toast */}
      {telemetry.lastEvent && visibleEventId === telemetry.lastEvent.id && (
        <div className="mx-auto mt-2 rounded-xl border border-cyan-400/40 bg-[#080c15]/90 px-4 py-1.5 font-display text-sm font-bold text-cyan-300">
          {telemetry.lastEvent.text}
        </div>
      )}

      <div className="flex-1" />

      {/* Bottom Row: Compact Corner Speedometer (Desktop) + Touch Controls (Mobile) */}
      <div className="flex flex-col gap-3">
        {!showTouchControls && (
          <div className="flex items-end justify-end">
            <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-white/12 bg-[#080c15]/85 px-3 py-2">
              <div className="relative flex h-16 w-16 items-center justify-center shrink-0">
                <svg viewBox="0 0 120 120" className="h-full w-full -rotate-[215deg]">
                  <circle
                    cx="60"
                    cy="60"
                    r="48"
                    fill="none"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="10"
                    strokeDasharray={`${arcTotal} 360`}
                    strokeLinecap="round"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="48"
                    fill="none"
                    stroke={telemetry.nitroActive ? '#38bdf8' : '#f59e0b'}
                    strokeWidth="10"
                    strokeDasharray={`${arcTotal} 360`}
                    strokeDashoffset={arcOffset}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center pt-0.5">
                  <span className="font-mono-tabular text-lg font-bold leading-none text-white">
                    {telemetry.speedKmh}
                  </span>
                  <span className="text-[9px] font-semibold text-slate-400">KM/H</span>
                </div>
              </div>

              <div className="flex w-32 flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono-tabular font-bold text-amber-400">
                    Gear {telemetry.gear}
                  </span>
                  <span className="flex items-center gap-1 font-mono-tabular font-bold text-cyan-300">
                    <Flame className="h-3 w-3" />
                    {telemetry.nitro}%
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10 p-0.5">
                  <div
                    className={`h-full rounded-full transition-all duration-75 ${
                      telemetry.nitroActive
                        ? 'bg-cyan-400'
                        : telemetry.nitro > 25
                          ? 'bg-amber-400'
                          : 'bg-rose-500'
                    }`}
                    style={{ width: `${telemetry.nitro}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span>RPM</span>
                  <span className="font-mono-tabular text-slate-200">
                    {Math.round(telemetry.rpmRatio * 8500)}
                  </span>
                </div>
                <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full ${
                      telemetry.rpmRatio > 0.85 ? 'bg-rose-500' : 'bg-emerald-400'
                    }`}
                    style={{ width: `${Math.round(telemetry.rpmRatio * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Mobile / Touch Controls */}
        {showTouchControls && (
          <div className="flex items-end justify-between gap-2 pb-1">
            {/* Left / Right Steering */}
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                aria-label="Steer Left"
                {...makeTouchHandlers('left')}
                className="flex h-14 w-14 sm:h-16 sm:w-18 items-center justify-center rounded-2xl border border-white/20 bg-[#080c15]/88 text-white active:scale-95 active:bg-cyan-500 active:text-slate-950 touch-none"
              >
                <ArrowLeft className="h-6 w-6 sm:h-7 sm:w-7" />
              </button>
              <button
                type="button"
                aria-label="Steer Right"
                {...makeTouchHandlers('right')}
                className="flex h-14 w-14 sm:h-16 sm:w-18 items-center justify-center rounded-2xl border border-white/20 bg-[#080c15]/88 text-white active:scale-95 active:bg-cyan-500 active:text-slate-950 touch-none"
              >
                <ArrowRight className="h-6 w-6 sm:h-7 sm:w-7" />
              </button>
            </div>

            {/* Brake / Nitro / Accelerate Pedals */}
            <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                {...makeTouchHandlers('brake')}
                className="flex h-14 w-14 sm:h-16 sm:w-16 flex-col items-center justify-center rounded-2xl border border-rose-500/45 bg-rose-500/20 font-display text-[11px] sm:text-xs font-bold text-rose-200 active:scale-95 active:bg-rose-500 active:text-white touch-none"
              >
                <span>BRAKE</span>
              </button>

              <button
                type="button"
                {...makeTouchHandlers('nitro')}
                className="flex h-14 w-14 sm:h-16 sm:w-16 flex-col items-center justify-center rounded-2xl border border-cyan-400/50 bg-cyan-500/20 font-display text-[11px] sm:text-xs font-bold text-cyan-200 active:scale-95 active:bg-cyan-400 active:text-slate-950 touch-none"
              >
                <Flame className="h-4 w-4 mb-0.5" />
                <span>NITRO</span>
              </button>

              <button
                type="button"
                {...makeTouchHandlers('accelerate')}
                className="flex h-16 w-16 sm:h-20 sm:w-18 flex-col items-center justify-center rounded-2xl border border-amber-400/60 bg-amber-500/25 font-display text-xs sm:text-sm font-bold text-amber-200 active:scale-95 active:bg-amber-500 active:text-slate-950 touch-none"
              >
                <span>GAS</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
