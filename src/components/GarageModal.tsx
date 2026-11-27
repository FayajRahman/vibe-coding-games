import { useMemo, useState } from 'react';
import { ArrowLeft, Check, Coins, Lock, Play, Wrench } from 'lucide-react';
import {
  CARS,
  MAX_UPGRADE_LEVEL,
  PAINT_SWATCHES,
  UPGRADE_METADATA,
  getEffectiveCarStats,
  getUpgradeCost,
} from '../data/cars';
import { CarClass, CarSpec, SaveData, UpgradeKey } from '../types/game';

interface GarageModalProps {
  save: SaveData;
  previewCarId: string;
  onPreviewCar: (carId: string) => void;
  onUnlockCar: (car: CarSpec) => void;
  onSelectCar: (carId: string) => void;
  onChangePaint: (carId: string, hex: string) => void;
  onUpgradeCar: (carId: string, key: UpgradeKey) => void;
  onBack: () => void;
  onRaceNow: () => void;
}

const CLASS_FILTERS: ('All' | CarClass)[] = ['All', 'Supercar', 'Muscle', 'Racing'];

export function GarageModal({
  save,
  previewCarId,
  onPreviewCar,
  onUnlockCar,
  onSelectCar,
  onChangePaint,
  onUpgradeCar,
  onBack,
  onRaceNow,
}: GarageModalProps) {
  const [classFilter, setClassFilter] = useState<'All' | CarClass>('All');

  const filteredCars = useMemo(() => {
    if (classFilter === 'All') return CARS;
    return CARS.filter((c) => c.carClass === classFilter);
  }, [classFilter]);

  const previewCar = CARS.find((c) => c.id === previewCarId) || CARS[0];
  const isUnlocked = save.unlockedCars.includes(previewCar.id);
  const isEquipped = save.selectedCarId === previewCar.id;
  const upgrades = save.upgrades[previewCar.id] || { engine: 1, turbo: 1, tires: 1, brakes: 1 };
  const effectiveStats = getEffectiveCarStats(previewCar, upgrades);
  const activePaint = save.carColors[previewCar.id] || previewCar.defaultColor;

  const statRows: { label: string; value: number; max: number; suffix?: string }[] = [
    { label: 'Top Speed', value: effectiveStats.topSpeed, max: 430, suffix: ' km/h' },
    { label: 'Acceleration', value: effectiveStats.acceleration, max: 100 },
    { label: 'Handling', value: effectiveStats.handling, max: 100 },
    { label: 'Braking', value: effectiveStats.braking, max: 100 },
    { label: 'Nitro Power', value: effectiveStats.nitroPower, max: 100 },
  ];

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Header Bar */}
      <div className="pointer-events-auto flex items-center justify-between gap-3 rounded-xl border border-white/12 bg-[#080c15]/90 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-3 text-xs font-semibold text-white hover:bg-white/15 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
          <div>
            <h2 className="font-display text-lg font-bold text-white sm:text-xl">
              Showroom & Performance Garage
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <span className="hidden text-xs text-slate-400 md:inline">
            Drag anywhere on the 3D car to rotate view
          </span>
          <div className="flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-sm">
            <Coins className="h-4 w-4 text-amber-400" />
            <span className="font-mono-tabular font-bold text-amber-300">
              {save.coins.toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Docked Garage Workbench (keeps center 3D car clear) */}
      <div className="pointer-events-auto mx-auto flex w-full max-w-6xl flex-col gap-3 rounded-2xl border border-white/12 bg-[#080c15]/92 p-3.5 sm:p-4 max-h-[54vh] overflow-y-auto custom-scroll">
        {/* Class Filter & Car Selector Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-white/5 p-1">
            {CLASS_FILTERS.map((cf) => (
              <button
                key={cf}
                type="button"
                onClick={() => setClassFilter(cf)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  classFilter === cf
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-300 hover:bg-white/8 hover:text-white'
                }`}
              >
                {cf}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {!isUnlocked ? (
              <button
                type="button"
                disabled={save.coins < previewCar.price}
                onClick={() => onUnlockCar(previewCar)}
                className={`flex items-center gap-2 rounded-xl px-4 py-2 font-display text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
                  save.coins >= previewCar.price
                    ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                    : 'bg-white/10 text-slate-400 cursor-not-allowed'
                }`}
              >
                <Lock className="h-4 w-4" />
                <span>Unlock ({previewCar.price.toLocaleString()} Coins)</span>
              </button>
            ) : (
              <>
                {!isEquipped && (
                  <button
                    type="button"
                    onClick={() => onSelectCar(previewCar.id)}
                    className="flex items-center gap-1.5 rounded-xl border border-cyan-400/50 bg-cyan-500/20 px-4 py-2 text-sm font-semibold text-cyan-200 hover:bg-cyan-500/30 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Check className="h-4 w-4" />
                    <span>Select Car</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onSelectCar(previewCar.id);
                    onRaceNow();
                  }}
                  className="flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2 font-display text-sm font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>{isEquipped ? 'Race Now' : 'Select & Race'}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Horizontal Car Cards */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {filteredCars.map((car) => {
            const owned = save.unlockedCars.includes(car.id);
            const active = car.id === previewCar.id;
            const equipped = car.id === save.selectedCarId;
            return (
              <button
                key={car.id}
                type="button"
                onClick={() => onPreviewCar(car.id)}
                className={`flex flex-col items-start justify-between rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-amber-400 bg-amber-500/15'
                    : 'border-white/10 bg-white/5 hover:border-white/25 hover:bg-white/8'
                }`}
              >
                <div className="w-full">
                  <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-slate-400">
                    <span>{car.carClass}</span>
                    {equipped ? (
                      <span className="text-cyan-400 font-semibold">Active</span>
                    ) : owned ? (
                      <span className="text-emerald-400">Owned</span>
                    ) : (
                      <span className="font-mono-tabular text-amber-300">{car.price}</span>
                    )}
                  </div>
                  <div className="mt-0.5 font-display text-sm font-bold text-white truncate">
                    {car.name}
                  </div>
                </div>
                <div className="mt-1.5 flex w-full items-center justify-between text-[11px] text-slate-400">
                  <span className="font-mono-tabular">{car.stats.topSpeed} km/h</span>
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-white/30"
                    style={{ backgroundColor: save.carColors[car.id] || car.defaultColor }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* Lower Details: Stats + Paint + Upgrades */}
        <div className="grid grid-cols-1 gap-4 border-t border-white/10 pt-3 lg:grid-cols-12">
          {/* Performance Stats & Paint */}
          <div className="flex flex-col justify-between gap-3 lg:col-span-5">
            <div>
              <div className="flex items-baseline justify-between">
                <h3 className="font-display text-base font-bold text-white">
                  {previewCar.name}
                </h3>
                <span className="text-xs text-slate-400">{previewCar.subtitle}</span>
              </div>

              <div className="mt-2.5 space-y-1.5">
                {statRows.map((row) => {
                  const pct = Math.min(100, Math.round((row.value / row.max) * 100));
                  return (
                    <div key={row.label} className="grid grid-cols-12 items-center gap-2 text-xs">
                      <span className="col-span-4 text-slate-300">{row.label}</span>
                      <div className="col-span-6 h-2 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-cyan-400 transition-all duration-200"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="col-span-2 text-right font-mono-tabular font-semibold text-white">
                        {row.value}
                        {row.suffix ? '' : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-medium text-slate-400">Body Paint Finish</div>
              <div className="flex flex-wrap items-center gap-2">
                {PAINT_SWATCHES.map((swatch) => {
                  const selected = activePaint.toLowerCase() === swatch.hex.toLowerCase();
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      title={swatch.name}
                      onClick={() => onChangePaint(previewCar.id, swatch.hex)}
                      className={`h-7 w-7 rounded-lg border-2 transition-transform cursor-pointer ${
                        selected ? 'scale-110 border-white' : 'border-white/25 hover:scale-105'
                      }`}
                      style={{ backgroundColor: swatch.hex }}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {/* Upgrade Workshop */}
          <div className="lg:col-span-7">
            <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-300">
              <div className="flex items-center gap-1.5">
                <Wrench className="h-3.5 w-3.5 text-amber-400" />
                <span>Performance Upgrades</span>
              </div>
              {!isUnlocked && (
                <span className="text-amber-300">Unlock car to install upgrades</span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {UPGRADE_METADATA.map((meta) => {
                const level = upgrades[meta.key];
                const maxed = level >= MAX_UPGRADE_LEVEL;
                const cost = getUpgradeCost(meta.key, level);
                const canAfford = save.coins >= cost;

                return (
                  <div
                    key={meta.key}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">{meta.label}</div>
                      <div className="text-[11px] text-slate-400 truncate">{meta.effectLabel}</div>
                      <div className="mt-1.5 flex items-center gap-1">
                        {Array.from({ length: MAX_UPGRADE_LEVEL }).map((_, idx) => (
                          <span
                            key={idx}
                            className={`h-1.5 w-4 rounded-sm ${
                              idx < level ? 'bg-amber-400' : 'bg-white/15'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!isUnlocked || maxed || !canAfford}
                      onClick={() => onUpgradeCar(previewCar.id, meta.key)}
                      className={`rounded-lg px-2.5 py-1.5 font-mono-tabular text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                        maxed
                          ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                          : !isUnlocked || !canAfford
                            ? 'bg-white/8 text-slate-500 cursor-not-allowed'
                            : 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                      }`}
                    >
                      {maxed ? 'MAX' : `${cost} C`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
