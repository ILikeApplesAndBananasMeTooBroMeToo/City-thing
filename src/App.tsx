import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BottomBuildDock } from './components/BottomBuildDock';
import { BuildingInspector } from './components/BuildingInspector';
import { ResidentNeedsPanel } from './components/ResidentNeedsPanel';
import { TopHud } from './components/TopHud';
import { soundEngine } from './game/audio';
import { BUILDINGS } from './game/catalog';
import { CitySceneController } from './game/scene';
import { createStarterState, evaluateCity, keyFor } from './game/simulation';
import {
  BuildingCategory,
  BuildingType,
  PlacedBuilding,
  SaveState,
  TimeOfDay,
  ToolMode,
  WeatherType,
} from './game/types';

const SAVE_KEY = 'terravale_save_v1';

const WEATHER_ORDER: WeatherType[] = ['clear', 'breeze', 'rain', 'storm'];
const TIME_ORDER: TimeOfDay[] = ['day', 'golden', 'night'];

const WEATHER_BANNER: Record<WeatherType, string> = {
  clear: 'Clear skies over Terravale',
  breeze: 'Brisk coastal breeze — Wind Turbines +25% output',
  rain: 'Rain shower rolling in — Water +15%, Wind +10%, Solar -35%',
  storm: 'Thunderstorm passing — Wind +25%, Water +15%, Solar -55%',
};

function loadInitialSave(): SaveState {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SaveState;
      if (parsed && Array.isArray(parsed.buildings) && parsed.buildings.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return createStarterState();
}

export default function App() {
  const initialSave = useMemo(() => loadInitialSave(), []);

  const [buildings, setBuildings] = useState<PlacedBuilding[]>(initialSave.buildings);
  const [naturalTrees, setNaturalTrees] = useState(initialSave.naturalTrees);
  const [treasury, setTreasury] = useState(initialSave.treasury);
  const [day, setDay] = useState(initialSave.day);

  const [simSpeed, setSimSpeed] = useState<number>(1);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('day');
  const [weather, setWeather] = useState<WeatherType>('clear');
  const [muted, setMuted] = useState<boolean>(false);

  const [activeCategory, setActiveCategory] = useState<BuildingCategory>('utilities');
  const [toolMode, setToolMode] = useState<ToolMode>({ kind: 'build', buildingType: 'wind_turbine' });
  const [rotation, setRotation] = useState<number>(0);
  const [selectedCoord, setSelectedCoord] = useState<{ x: number; z: number } | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState<boolean>(false);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<CitySceneController | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
    }, 3200);
  }, []);

  // Recompute needs & metrics whenever buildings, treasury, day, or weather updates
  const evaluation = useMemo(
    () => evaluateCity(buildings, treasury, day, false, weather),
    [buildings, treasury, day, weather]
  );

  // Sync buildings ref & state cleanly
  const stateRef = useRef({
    buildings: evaluation.buildings,
    naturalTrees,
    treasury,
    day,
    toolMode,
    rotation,
    weather,
  });

  useEffect(() => {
    stateRef.current = {
      buildings: evaluation.buildings,
      naturalTrees,
      treasury,
      day,
      toolMode,
      rotation,
      weather,
    };
  }, [evaluation.buildings, naturalTrees, treasury, day, toolMode, rotation, weather]);

  // Persist save state
  useEffect(() => {
    try {
      const payload: SaveState = {
        version: 1,
        gridSize: 20,
        treasury,
        day,
        buildings: evaluation.buildings,
        naturalTrees,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }, [evaluation.buildings, naturalTrees, treasury, day]);

  const handleBulldozeTile = useCallback(
    (x: number, z: number) => {
      const current = stateRef.current.buildings;
      const existing = current.find((b) => b.x === x && b.z === z);
      if (!existing) return;

      const refund = Math.round(BUILDINGS[existing.type].cost * 0.4);
      setBuildings((prev) => prev.filter((b) => !(b.x === x && b.z === z)));
      setTreasury((t) => t + refund);
      setSelectedCoord((sel) => (sel && sel.x === x && sel.z === z ? null : sel));
      soundEngine.playBulldoze();
    },
    []
  );

  const handleTileClick = useCallback(
    (x: number, z: number) => {
      const { toolMode: mode, buildings: curBuildings, treasury: curTreasury, rotation: rot } =
        stateRef.current;

      const existing = curBuildings.find((b) => b.x === x && b.z === z);

      if (mode.kind === 'inspect') {
        setSelectedCoord(existing ? { x, z } : null);
        return;
      }

      if (mode.kind === 'bulldoze') {
        if (existing) {
          handleBulldozeTile(x, z);
        }
        return;
      }

      // Build mode
      if (existing) {
        // Clicking an existing building while in build mode inspects it (unless dragging roads)
        if (mode.buildingType !== 'road') {
          setSelectedCoord({ x, z });
        }
        return;
      }

      const def = BUILDINGS[mode.buildingType];
      if (curTreasury < def.cost) {
        soundEngine.playError();
        showNotice(`Need $${def.cost} to build ${def.name}`);
        return;
      }

      const newBuilding: PlacedBuilding = {
        uid: `${mode.buildingType}_${x}_${z}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: mode.buildingType,
        x,
        z,
        rotation: def.rotatable ? rot : 0,
        level: 1,
        residents: 0,
        workers: 0,
        needs: {
          road: true,
          power: true,
          water: true,
          jobs: 70,
          health: 50,
          joy: 50,
          pollutionPenalty: 0,
          happiness: 70,
          primaryMissingNeed: null,
        },
        createdAt: Date.now(),
      };

      setTreasury((t) => t - def.cost);
      setBuildings((prev) => [...prev, newBuilding]);
      setNaturalTrees((prev) => prev.filter((t) => keyFor(t.x, t.z) !== keyFor(x, z)));
      setSelectedCoord(null);
      soundEngine.playPlace(mode.buildingType === 'road');
    },
    [handleBulldozeTile, showNotice]
  );

  // Initialize Three.js Scene once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const controller = new CitySceneController(mount, {
      onTileClick: (x, z) => handleTileClick(x, z),
      onTileHover: () => {},
      onContextLost: (lost) => setContextLost(lost),
    });

    sceneRef.current = controller;

    return () => {
      controller.dispose();
      sceneRef.current = null;
    };
  }, [handleTileClick]);

  // Sync Three.js world whenever simulation or tool state changes
  useEffect(() => {
    sceneRef.current?.syncWorld(evaluation.buildings, naturalTrees, treasury);
  }, [evaluation.buildings, naturalTrees, treasury]);

  useEffect(() => {
    sceneRef.current?.setToolMode(toolMode, rotation, treasury);
  }, [toolMode, rotation, treasury]);

  useEffect(() => {
    sceneRef.current?.setSelectedTile(selectedCoord);
  }, [selectedCoord]);

  useEffect(() => {
    sceneRef.current?.setEnvironmentState(timeOfDay, weather);
  }, [timeOfDay, weather]);

  // Simulation day tick loop
  useEffect(() => {
    if (simSpeed <= 0) return;
    const ms = Math.max(650, Math.round(3200 / simSpeed));
    const timer = window.setInterval(() => {
      const cur = stateRef.current;
      const stepped = evaluateCity(cur.buildings, cur.treasury, cur.day, true, cur.weather);
      setBuildings(stepped.buildings);
      setTreasury(stepped.nextTreasury);
      setDay(stepped.nextDay);
    }, ms);
    return () => window.clearInterval(timer);
  }, [simSpeed]);

  // Random weather progression timer
  useEffect(() => {
    if (simSpeed <= 0) return;
    let timeoutId = 0;

    const scheduleNextWeather = () => {
      const delayMs = 24000 + Math.random() * 18000;
      timeoutId = window.setTimeout(() => {
        setWeather((prev) => {
          const roll = Math.random();
          let next: WeatherType = 'clear';
          if (roll < 0.42) next = 'clear';
          else if (roll < 0.62) next = 'breeze';
          else if (roll < 0.88) next = 'rain';
          else next = 'storm';

          if (next === prev) {
            next = prev === 'rain' ? 'clear' : 'rain';
          }
          showNotice(WEATHER_BANNER[next]);
          return next;
        });
        scheduleNextWeather();
      }, delayMs);
    };

    scheduleNextWeather();
    return () => window.clearTimeout(timeoutId);
  }, [simSpeed, showNotice]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'KeyR') {
        setRotation((r) => (r + 1) % 4);
        soundEngine.playRotate();
      } else if (e.code === 'KeyX') {
        setToolMode({ kind: 'bulldoze' });
      } else if (e.code === 'Escape') {
        setSelectedCoord(null);
        setToolMode({ kind: 'inspect' });
      } else if (e.code === 'KeyH') {
        setDockCollapsed((v) => !v);
      } else if (e.code === 'Space') {
        e.preventDefault();
        setSimSpeed((s) => (s === 0 ? 1 : 0));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const selectedBuilding = useMemo(() => {
    if (!selectedCoord) return null;
    return (
      evaluation.buildings.find(
        (b) => b.x === selectedCoord.x && b.z === selectedCoord.z
      ) ?? null
    );
  }, [evaluation.buildings, selectedCoord]);

  const handleSelectPetitionBuilding = useCallback(
    (type: BuildingType, targetX?: number, targetZ?: number) => {
      const def = BUILDINGS[type];
      setActiveCategory(def.category);
      setToolMode({ kind: 'build', buildingType: type });
      setDockCollapsed(false);
      if (targetX !== undefined && targetZ !== undefined) {
        sceneRef.current?.focusTile(targetX, targetZ);
      }
    },
    []
  );

  const handleCycleWeather = useCallback(() => {
    setWeather((prev) => {
      const next = WEATHER_ORDER[(WEATHER_ORDER.indexOf(prev) + 1) % WEATHER_ORDER.length];
      showNotice(WEATHER_BANNER[next]);
      return next;
    });
  }, [showNotice]);

  const handleCycleTimeOfDay = useCallback(() => {
    setTimeOfDay((prev) => TIME_ORDER[(TIME_ORDER.indexOf(prev) + 1) % TIME_ORDER.length]);
  }, []);

  const handleToggleMute = useCallback(() => {
    soundEngine.muted = !soundEngine.muted;
    setMuted(soundEngine.muted);
  }, []);

  const handleResetCity = useCallback(() => {
    const fresh = createStarterState();
    setBuildings(fresh.buildings);
    setNaturalTrees(fresh.naturalTrees);
    setTreasury(fresh.treasury);
    setDay(fresh.day);
    setWeather('clear');
    setSelectedCoord(null);
    sceneRef.current?.resetCamera();
    soundEngine.playChime();
    showNotice('Started a fresh coastal valley');
  }, [showNotice]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950">
      {/* Isolated WebGL Viewport Container */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full cursor-crosshair"
        aria-label="Terravale 3D City Viewport"
      />

      {contextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/95 p-6">
          <div className="max-w-sm rounded-xl bg-slate-900 border border-white/10 p-6 text-center space-y-3">
            <h2 className="font-display text-lg font-semibold text-white">
              3D Graphics Context Interrupted
            </h2>
            <p className="text-sm text-slate-300">
              Your browser temporarily suspended WebGL rendering. Reload to restore your saved valley.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400 transition-colors"
            >
              Restore Viewport
            </button>
          </div>
        </div>
      )}

      {/* Semantic Non-Blocking HUD Overlay */}
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
        <div>
          <TopHud
            metrics={evaluation.metrics}
            simSpeed={simSpeed}
            onChangeSpeed={setSimSpeed}
            timeOfDay={timeOfDay}
            onCycleTimeOfDay={handleCycleTimeOfDay}
            weather={weather}
            onCycleWeather={handleCycleWeather}
            muted={muted}
            onToggleMute={handleToggleMute}
            onResetCity={handleResetCity}
          />

          <div className="px-4 pt-3 flex items-start justify-between gap-4">
            <ResidentNeedsPanel
              metrics={evaluation.metrics}
              petitions={evaluation.petitions}
              onSelectRecommendedBuilding={handleSelectPetitionBuilding}
            />

            <div className="flex flex-col items-end gap-2">
              {notice && (
                <div
                  role="status"
                  className="pointer-events-auto bg-slate-950/92 border border-white/15 rounded-xl px-3.5 py-2 text-xs font-medium text-slate-100 shadow-lg"
                >
                  {notice}
                </div>
              )}

              {selectedBuilding && (
                <BuildingInspector
                  building={selectedBuilding}
                  onClose={() => setSelectedCoord(null)}
                  onBulldoze={handleBulldozeTile}
                />
              )}
            </div>
          </div>
        </div>

        {/* Subtle bottom-left camera hint when dock is open */}
        {!dockCollapsed && (
          <div className="pointer-events-none fixed bottom-4 left-4 hidden xl:block text-[11px] text-white/75 bg-slate-950/70 border border-white/10 rounded-lg px-2.5 py-1.5">
            Drag to orbit · Scroll to zoom · WASD to pan · R to rotate
          </div>
        )}

        <BottomBuildDock
          activeCategory={activeCategory}
          onSelectCategory={setActiveCategory}
          toolMode={toolMode}
          onSelectTool={(mode) => {
            setToolMode(mode);
            if (mode.kind === 'build') {
              setSelectedCoord(null);
            }
          }}
          rotation={rotation}
          onRotate={() => {
            setRotation((r) => (r + 1) % 4);
            soundEngine.playRotate();
          }}
          treasury={treasury}
          dockCollapsed={dockCollapsed}
          onToggleCollapse={() => setDockCollapsed((v) => !v)}
        />
      </div>
    </div>
  );
}
