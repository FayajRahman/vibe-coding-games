import { CarBaseStats, CarSpec, CarUpgrades, EnvironmentSpec, UpgradeKey } from '../types/game';

export const PAINT_SWATCHES: { name: string; hex: string }[] = [
  { name: 'Rosso Corsa', hex: '#dc2626' },
  { name: 'Solar Amber', hex: '#f59e0b' },
  { name: 'Electric Cyan', hex: '#06b6d4' },
  { name: 'Cobalt Blue', hex: '#2563eb' },
  { name: 'Emerald Track', hex: '#10b981' },
  { name: 'Titanium Silver', hex: '#94a3b8' },
  { name: 'Pearl White', hex: '#f1f5f9' },
  { name: 'Obsidian Matte', hex: '#1e293b' },
];

export const ENVIRONMENTS: EnvironmentSpec[] = [
  {
    id: 'metro',
    name: 'Metro Highway',
    description: 'Elevated urban expressway flanked by illuminated towers and overhead gantries.',
    accentHex: '#06b6d4',
  },
  {
    id: 'canyon',
    name: 'Coastal Canyon',
    description: 'Sun-baked desert mesa corridor with red sandstone cliffs and palm avenues.',
    accentHex: '#f59e0b',
  },
  {
    id: 'alpine',
    name: 'Alpine Pass',
    description: 'High-altitude mountain highway lined with evergreens and snow-dusted peaks.',
    accentHex: '#10b981',
  },
];

export const CARS: CarSpec[] = [
  {
    id: 'apex_v12',
    name: 'Apex V12',
    subtitle: 'Mid-Engine Carbon Coupe',
    carClass: 'Supercar',
    price: 0,
    defaultColor: '#dc2626',
    accentColor: '#f59e0b',
    bodyStyle: 'supercar_wedge',
    engineTone: 'v12',
    stats: {
      topSpeed: 285,
      acceleration: 74,
      handling: 76,
      braking: 74,
      nitroPower: 72,
    },
  },
  {
    id: 'dominator_427',
    name: 'Dominator 427',
    subtitle: 'Supercharged V8 Fastback',
    carClass: 'Muscle',
    price: 350,
    defaultColor: '#f59e0b',
    accentColor: '#111827',
    bodyStyle: 'muscle_classic',
    engineTone: 'v8',
    stats: {
      topSpeed: 278,
      acceleration: 82,
      handling: 64,
      braking: 68,
      nitroPower: 84,
    },
  },
  {
    id: 'hellfire_gt',
    name: 'Hellfire Interceptor',
    subtitle: 'Widebody Twin-Turbo Muscle',
    carClass: 'Muscle',
    price: 750,
    defaultColor: '#2563eb',
    accentColor: '#e2e8f0',
    bodyStyle: 'muscle_modern',
    engineTone: 'v8',
    stats: {
      topSpeed: 302,
      acceleration: 88,
      handling: 72,
      braking: 75,
      nitroPower: 90,
    },
  },
  {
    id: 'valkyrie_gt',
    name: 'Valkyrie Hyper GT',
    subtitle: 'Active-Aero Twin-Turbo V12',
    carClass: 'Supercar',
    price: 1200,
    defaultColor: '#06b6d4',
    accentColor: '#0f172a',
    bodyStyle: 'supercar_gt',
    engineTone: 'v12',
    stats: {
      topSpeed: 332,
      acceleration: 89,
      handling: 88,
      braking: 86,
      nitroPower: 88,
    },
  },
  {
    id: 'gt3_monza',
    name: 'Monza GT3 Evo',
    subtitle: 'Endurance Homologation Racer',
    carClass: 'Racing',
    price: 1850,
    defaultColor: '#10b981',
    accentColor: '#f8fafc',
    bodyStyle: 'race_gt3',
    engineTone: 'race',
    stats: {
      topSpeed: 342,
      acceleration: 91,
      handling: 94,
      braking: 94,
      nitroPower: 86,
    },
  },
  {
    id: 'lemans_proto',
    name: 'Solstice LMP-1',
    subtitle: 'Carbon Prototype Track Weapon',
    carClass: 'Racing',
    price: 2800,
    defaultColor: '#f1f5f9',
    accentColor: '#ef4444',
    bodyStyle: 'race_lmp',
    engineTone: 'race',
    stats: {
      topSpeed: 368,
      acceleration: 96,
      handling: 97,
      braking: 96,
      nitroPower: 95,
    },
  },
];

export const MAX_UPGRADE_LEVEL = 5;

export const UPGRADE_METADATA: {
  key: UpgradeKey;
  label: string;
  effectLabel: string;
  baseCost: number;
}[] = [
  { key: 'engine', label: 'Engine Block', effectLabel: '+Top Speed & Torque', baseCost: 120 },
  { key: 'turbo', label: 'Nitro Twin-Turbo', effectLabel: '+Boost Power & Regen', baseCost: 110 },
  { key: 'tires', label: 'Slick Tires & Aero', effectLabel: '+Cornering Grip', baseCost: 100 },
  { key: 'brakes', label: 'Carbon-Ceramic Brakes', effectLabel: '+Stopping Power', baseCost: 90 },
];

export function getUpgradeCost(key: UpgradeKey, currentLevel: number): number {
  const meta = UPGRADE_METADATA.find((m) => m.key === key);
  const base = meta ? meta.baseCost : 100;
  return Math.round(base * Math.pow(1.65, currentLevel - 1));
}

export function getEffectiveCarStats(car: CarSpec, upgrades?: CarUpgrades): CarBaseStats {
  const u: CarUpgrades = upgrades || { engine: 1, turbo: 1, tires: 1, brakes: 1 };
  const engBonus = u.engine - 1;
  const turboBonus = u.turbo - 1;
  const tireBonus = u.tires - 1;
  const brakeBonus = u.brakes - 1;

  return {
    topSpeed: Math.round(car.stats.topSpeed + engBonus * 12 + turboBonus * 3),
    acceleration: Math.min(100, Math.round(car.stats.acceleration + engBonus * 4 + turboBonus * 2)),
    handling: Math.min(100, Math.round(car.stats.handling + tireBonus * 5)),
    braking: Math.min(100, Math.round(car.stats.braking + brakeBonus * 5)),
    nitroPower: Math.min(100, Math.round(car.stats.nitroPower + turboBonus * 5)),
  };
}
