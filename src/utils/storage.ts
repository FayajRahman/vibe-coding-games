import { CARS } from '../data/cars';
import { CarUpgrades, SaveData } from '../types/game';

const STORAGE_KEY = 'ultimate_street_racer_3d_save_v1';

const DEFAULT_UPGRADES: CarUpgrades = {
  engine: 1,
  turbo: 1,
  tires: 1,
  brakes: 1,
};

export function createDefaultSave(): SaveData {
  const carColors: Record<string, string> = {};
  const upgrades: Record<string, CarUpgrades> = {};
  for (const car of CARS) {
    carColors[car.id] = car.defaultColor;
    upgrades[car.id] = { ...DEFAULT_UPGRADES };
  }
  return {
    highScore: 0,
    bestDistance: 0,
    coins: 250,
    unlockedCars: [CARS[0].id],
    selectedCarId: CARS[0].id,
    selectedEnvironment: 'metro',
    timeMode: 'dynamic',
    carColors,
    upgrades,
    musicMuted: false,
    sfxMuted: false,
  };
}

export function loadSaveData(): SaveData {
  const defaults = createDefaultSave();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SaveData>;

    const unlockedCars = Array.isArray(parsed.unlockedCars) && parsed.unlockedCars.length > 0
      ? Array.from(new Set([CARS[0].id, ...parsed.unlockedCars]))
      : defaults.unlockedCars;

    const selectedCarId = parsed.selectedCarId && unlockedCars.includes(parsed.selectedCarId)
      ? parsed.selectedCarId
      : CARS[0].id;

    const carColors = { ...defaults.carColors, ...(parsed.carColors || {}) };
    const upgrades: Record<string, CarUpgrades> = { ...defaults.upgrades };
    if (parsed.upgrades) {
      for (const car of CARS) {
        if (parsed.upgrades[car.id]) {
          upgrades[car.id] = {
            engine: Math.min(5, Math.max(1, parsed.upgrades[car.id].engine || 1)),
            turbo: Math.min(5, Math.max(1, parsed.upgrades[car.id].turbo || 1)),
            tires: Math.min(5, Math.max(1, parsed.upgrades[car.id].tires || 1)),
            brakes: Math.min(5, Math.max(1, parsed.upgrades[car.id].brakes || 1)),
          };
        }
      }
    }

    return {
      highScore: typeof parsed.highScore === 'number' ? Math.max(0, parsed.highScore) : 0,
      bestDistance: typeof parsed.bestDistance === 'number' ? Math.max(0, parsed.bestDistance) : 0,
      coins: typeof parsed.coins === 'number' ? Math.max(0, parsed.coins) : defaults.coins,
      unlockedCars,
      selectedCarId,
      selectedEnvironment: parsed.selectedEnvironment === 'canyon' || parsed.selectedEnvironment === 'alpine'
        ? parsed.selectedEnvironment
        : 'metro',
      timeMode:
        parsed.timeMode === 'day' || parsed.timeMode === 'sunset' || parsed.timeMode === 'night'
          ? parsed.timeMode
          : 'dynamic',
      carColors,
      upgrades,
      musicMuted: Boolean(parsed.musicMuted),
      sfxMuted: Boolean(parsed.sfxMuted),
    };
  } catch {
    return defaults;
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in restricted sandboxes
  }
}
