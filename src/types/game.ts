export type CarClass = 'Supercar' | 'Muscle' | 'Racing';

export type EnvironmentId = 'metro' | 'canyon' | 'alpine';

export type TimeOfDayMode = 'dynamic' | 'day' | 'sunset' | 'night';

export type CameraMode = 'chase' | 'far' | 'hood';

export type GameScreen = 'menu' | 'garage' | 'playing' | 'paused' | 'gameover';

export type UpgradeKey = 'engine' | 'turbo' | 'tires' | 'brakes';

export interface CarUpgrades {
  engine: number; // 1..5
  turbo: number;  // 1..5
  tires: number;  // 1..5
  brakes: number; // 1..5
}

export interface CarBaseStats {
  topSpeed: number;     // km/h (e.g. 260..370)
  acceleration: number; // 1..100 rating
  handling: number;     // 1..100 rating
  braking: number;      // 1..100 rating
  nitroPower: number;   // 1..100 rating
}

export interface CarSpec {
  id: string;
  name: string;
  subtitle: string;
  carClass: CarClass;
  price: number; // 0 = unlocked by default
  defaultColor: string;
  accentColor: string;
  bodyStyle: 'supercar_wedge' | 'supercar_gt' | 'muscle_classic' | 'muscle_modern' | 'race_lmp' | 'race_gt3';
  engineTone: 'v12' | 'v8' | 'race';
  stats: CarBaseStats;
}

export interface EnvironmentSpec {
  id: EnvironmentId;
  name: string;
  description: string;
  accentHex: string;
}

export interface SaveData {
  highScore: number;
  bestDistance: number;
  coins: number;
  unlockedCars: string[];
  selectedCarId: string;
  selectedEnvironment: EnvironmentId;
  timeMode: TimeOfDayMode;
  carColors: Record<string, string>;
  upgrades: Record<string, CarUpgrades>;
  musicMuted: boolean;
  sfxMuted: boolean;
}

export interface HudTelemetry {
  speedKmh: number;
  maxSpeedKmh: number;
  rpmRatio: number; // 0..1
  gear: number;     // 1..6
  nitro: number;    // 0..100
  nitroActive: boolean;
  score: number;
  distanceMeters: number;
  runCoins: number;
  nearMisses: number;
  difficultyLevel: number;
  timeLabel: string;
  timeProgress: number; // 0..1 day/night cycle
  lastEvent: { id: number; text: string; tone: 'cyan' | 'amber' | 'rose' } | null;
}

export interface RunSummary {
  score: number;
  isNewHighScore: boolean;
  highScore: number;
  distanceMeters: number;
  topSpeedKmh: number;
  coinsEarned: number;
  nearMisses: number;
  crashReason: string;
}

export interface InputState {
  accelerate: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  nitro: boolean;
}
