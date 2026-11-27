import { useCallback, useEffect, useRef, useState } from 'react';
import { SoundEngine } from './audio/SoundEngine';
import { GameHUD } from './components/GameHUD';
import { GameOverModal } from './components/GameOverModal';
import { GarageModal } from './components/GarageModal';
import { MainMenu } from './components/MainMenu';
import { PauseModal } from './components/PauseModal';
import { CARS, MAX_UPGRADE_LEVEL, getUpgradeCost } from './data/cars';
import { RacingEngine } from './game/RacingEngine';
import {
  CameraMode,
  CarSpec,
  EnvironmentId,
  GameScreen,
  HudTelemetry,
  InputState,
  RunSummary,
  SaveData,
  TimeOfDayMode,
  UpgradeKey,
} from './types/game';
import { loadSaveData, persistSaveData } from './utils/storage';

const INITIAL_TELEMETRY: HudTelemetry = {
  speedKmh: 0,
  maxSpeedKmh: 285,
  rpmRatio: 0.2,
  gear: 1,
  nitro: 100,
  nitroActive: false,
  score: 0,
  distanceMeters: 0,
  runCoins: 0,
  nearMisses: 0,
  difficultyLevel: 1,
  timeLabel: 'Daylight',
  timeProgress: 0.22,
  lastEvent: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RacingEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;

  const [screen, setScreen] = useState<GameScreen>('menu');
  const screenRef = useRef<GameScreen>(screen);
  screenRef.current = screen;

  const [previewCarId, setPreviewCarId] = useState<string>(() => save.selectedCarId);
  const [cameraMode, setCameraMode] = useState<CameraMode>('chase');
  const [telemetry, setTelemetry] = useState<HudTelemetry>(INITIAL_TELEMETRY);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);

  const [showTouchControls, setShowTouchControls] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 1024;
  });

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      persistSaveData(next);
      return next;
    });
  }, []);

  // Initialize SoundEngine & Three.js RacingEngine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const initialSave = saveRef.current;
    const sound = new SoundEngine();
    sound.setMuted(initialSave.musicMuted, initialSave.sfxMuted);
    soundRef.current = sound;

    const initialCar = CARS.find((c) => c.id === initialSave.selectedCarId) || CARS[0];
    const initialUpgrades = initialSave.upgrades[initialCar.id] || {
      engine: 1,
      turbo: 1,
      tires: 1,
      brakes: 1,
    };
    const initialPaint = initialSave.carColors[initialCar.id] || initialCar.defaultColor;

    const engine = new RacingEngine(
      mount,
      sound,
      {
        onTelemetry: (nextHud) => {
          setTelemetry(nextHud);
        },
        onGameOver: (summary) => {
          setRunSummary(summary);
          setScreen('gameover');
          updateSave((prev) => ({
            ...prev,
            highScore: Math.max(prev.highScore, summary.score),
            bestDistance: Math.max(prev.bestDistance, summary.distanceMeters),
            coins: prev.coins + summary.coinsEarned,
          }));
        },
      },
      initialCar,
      initialUpgrades,
      initialPaint,
      initialSave.selectedEnvironment,
      initialSave.timeMode,
      initialSave.highScore,
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      sound.dispose();
      engineRef.current = null;
      soundRef.current = null;
    };
  }, [updateSave]);

  // Sync audio mute state
  useEffect(() => {
    soundRef.current?.setMuted(save.musicMuted, save.sfxMuted);
  }, [save.musicMuted, save.sfxMuted]);

  // Sync highScore to engine
  useEffect(() => {
    engineRef.current?.setHighScore(save.highScore);
  }, [save.highScore]);

  // Sync displayed 3D car whenever garage preview, selected car, upgrades, or paint changes
  useEffect(() => {
    const targetCarId = screen === 'garage' ? previewCarId : save.selectedCarId;
    const car = CARS.find((c) => c.id === targetCarId) || CARS[0];
    const upgrades = save.upgrades[car.id] || { engine: 1, turbo: 1, tires: 1, brakes: 1 };
    const paint = save.carColors[car.id] || car.defaultColor;
    engineRef.current?.updateCarConfig(car, upgrades, paint);
  }, [screen, previewCarId, save.selectedCarId, save.upgrades, save.carColors]);

  // Keyboard Controls
  useEffect(() => {
    const mapKey = (code: string): keyof InputState | null => {
      switch (code) {
        case 'KeyW':
        case 'ArrowUp':
          return 'accelerate';
        case 'KeyS':
        case 'ArrowDown':
          return 'brake';
        case 'KeyA':
        case 'ArrowLeft':
          return 'left';
        case 'KeyD':
        case 'ArrowRight':
          return 'right';
        case 'Space':
          return 'nitro';
        default:
          return null;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const currScreen = screenRef.current;

      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (currScreen === 'playing') {
          e.preventDefault();
          setScreen('paused');
          engineRef.current?.setScreen('paused');
        } else if (currScreen === 'paused') {
          e.preventDefault();
          setScreen('playing');
          engineRef.current?.setScreen('playing');
        }
        return;
      }

      if (e.code === 'KeyC' && currScreen === 'playing') {
        const nextCam = engineRef.current?.cycleCameraMode();
        if (nextCam) setCameraMode(nextCam);
        return;
      }

      const inputKey = mapKey(e.code);
      if (inputKey && currScreen === 'playing') {
        e.preventDefault();
        soundRef.current?.unlock();
        engineRef.current?.setInputs({ [inputKey]: true });
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const inputKey = mapKey(e.code);
      if (inputKey) {
        engineRef.current?.setInputs({ [inputKey]: false });
      }
    };

    const onBlur = () => {
      engineRef.current?.setInputs({
        accelerate: false,
        brake: false,
        left: false,
        right: false,
        nitro: false,
      });
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const handleStartRace = useCallback(() => {
    soundRef.current?.unlock();
    soundRef.current?.startMusic();
    setRunSummary(null);
    engineRef.current?.setInputs({
      accelerate: false,
      brake: false,
      left: false,
      right: false,
      nitro: false,
    });
    setScreen('playing');
    engineRef.current?.startNewRace();
  }, []);

  const handleOpenGarage = useCallback(() => {
    soundRef.current?.unlock();
    setPreviewCarId(saveRef.current.selectedCarId);
    setScreen('garage');
    engineRef.current?.setScreen('garage');
  }, []);

  const handleBackToMenu = useCallback(() => {
    setScreen('menu');
    engineRef.current?.setScreen('menu');
  }, []);

  const handlePause = useCallback(() => {
    setScreen('paused');
    engineRef.current?.setScreen('paused');
  }, []);

  const handleResume = useCallback(() => {
    soundRef.current?.unlock();
    setScreen('playing');
    engineRef.current?.setScreen('playing');
  }, []);

  const handleSelectEnvironment = useCallback(
    (envId: EnvironmentId) => {
      soundRef.current?.unlock();
      engineRef.current?.setEnvironment(envId);
      updateSave((prev) => ({ ...prev, selectedEnvironment: envId }));
    },
    [updateSave],
  );

  const handleSelectTimeMode = useCallback(
    (mode: TimeOfDayMode) => {
      soundRef.current?.unlock();
      engineRef.current?.setTimeMode(mode);
      updateSave((prev) => ({ ...prev, timeMode: mode }));
    },
    [updateSave],
  );

  const handleToggleMusic = useCallback(() => {
    soundRef.current?.unlock();
    updateSave((prev) => {
      const nextMuted = !prev.musicMuted;
      if (!nextMuted) soundRef.current?.startMusic();
      return { ...prev, musicMuted: nextMuted };
    });
  }, [updateSave]);

  const handleToggleSfx = useCallback(() => {
    soundRef.current?.unlock();
    updateSave((prev) => ({ ...prev, sfxMuted: !prev.sfxMuted }));
  }, [updateSave]);

  const handleUnlockCar = useCallback(
    (car: CarSpec) => {
      soundRef.current?.unlock();
      updateSave((prev) => {
        if (prev.unlockedCars.includes(car.id) || prev.coins < car.price) {
          return prev;
        }
        soundRef.current?.playCoinPickup();
        return {
          ...prev,
          coins: prev.coins - car.price,
          unlockedCars: [...prev.unlockedCars, car.id],
          selectedCarId: car.id,
        };
      });
    },
    [updateSave],
  );

  const handleSelectCar = useCallback(
    (carId: string) => {
      soundRef.current?.unlock();
      updateSave((prev) => {
        if (!prev.unlockedCars.includes(carId)) return prev;
        return { ...prev, selectedCarId: carId };
      });
    },
    [updateSave],
  );

  const handleChangePaint = useCallback(
    (carId: string, hex: string) => {
      soundRef.current?.unlock();
      updateSave((prev) => ({
        ...prev,
        carColors: { ...prev.carColors, [carId]: hex },
      }));
    },
    [updateSave],
  );

  const handleUpgradeCar = useCallback(
    (carId: string, key: UpgradeKey) => {
      soundRef.current?.unlock();
      updateSave((prev) => {
        if (!prev.unlockedCars.includes(carId)) return prev;
        const curr = prev.upgrades[carId] || { engine: 1, turbo: 1, tires: 1, brakes: 1 };
        const lvl = curr[key];
        if (lvl >= MAX_UPGRADE_LEVEL) return prev;
        const cost = getUpgradeCost(key, lvl);
        if (prev.coins < cost) return prev;
        soundRef.current?.playCoinPickup();
        return {
          ...prev,
          coins: prev.coins - cost,
          upgrades: {
            ...prev.upgrades,
            [carId]: { ...curr, [key]: lvl + 1 },
          },
        };
      });
    },
    [updateSave],
  );

  const handleTouchInput = useCallback((key: keyof InputState, pressed: boolean) => {
    soundRef.current?.unlock();
    engineRef.current?.setInputs({ [key]: pressed });
  }, []);

  const handleCycleCamera = useCallback(() => {
    const next = engineRef.current?.cycleCameraMode();
    if (next) setCameraMode(next);
  }, []);

  const selectedCar = CARS.find((c) => c.id === save.selectedCarId) || CARS[0];

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#070a12]">
      {/* Dedicated Isolated WebGL Canvas Mount */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {screen === 'menu' && (
        <MainMenu
          save={save}
          selectedCar={selectedCar}
          onPlay={handleStartRace}
          onOpenGarage={handleOpenGarage}
          onSelectEnvironment={handleSelectEnvironment}
          onSelectTimeMode={handleSelectTimeMode}
          onToggleMusic={handleToggleMusic}
          onToggleSfx={handleToggleSfx}
        />
      )}

      {screen === 'garage' && (
        <GarageModal
          save={save}
          previewCarId={previewCarId}
          onPreviewCar={setPreviewCarId}
          onUnlockCar={handleUnlockCar}
          onSelectCar={handleSelectCar}
          onChangePaint={handleChangePaint}
          onUpgradeCar={handleUpgradeCar}
          onBack={handleBackToMenu}
          onRaceNow={handleStartRace}
        />
      )}

      {(screen === 'playing' || screen === 'paused') && (
        <GameHUD
          telemetry={telemetry}
          cameraMode={cameraMode}
          musicMuted={save.musicMuted}
          sfxMuted={save.sfxMuted}
          showTouchControls={showTouchControls}
          onToggleTouchControls={() => setShowTouchControls((v) => !v)}
          onCycleCamera={handleCycleCamera}
          onToggleMusic={handleToggleMusic}
          onToggleSfx={handleToggleSfx}
          onPause={handlePause}
          onTouchInput={handleTouchInput}
        />
      )}

      {screen === 'paused' && (
        <PauseModal
          musicMuted={save.musicMuted}
          sfxMuted={save.sfxMuted}
          onResume={handleResume}
          onRestart={handleStartRace}
          onOpenGarage={handleOpenGarage}
          onMainMenu={handleBackToMenu}
          onToggleMusic={handleToggleMusic}
          onToggleSfx={handleToggleSfx}
        />
      )}

      {screen === 'gameover' && runSummary && (
        <GameOverModal
          summary={runSummary}
          onRestart={handleStartRace}
          onOpenGarage={handleOpenGarage}
          onMainMenu={handleBackToMenu}
        />
      )}
    </div>
  );
}
