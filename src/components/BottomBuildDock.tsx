import React from 'react';
import {
  Building2,
  ChevronDown,
  ChevronUp,
  Droplets,
  Factory,
  GraduationCap,
  HeartPulse,
  Home,
  MousePointer,
  RotateCw,
  Route,
  ShoppingBag,
  Sparkles,
  Sun,
  Trash2,
  Trees,
  Wind,
} from 'lucide-react';
import { BUILDING_LIST, CATEGORY_LABELS } from '../game/catalog';
import { BuildingCategory, BuildingType, ToolMode } from '../game/types';

interface BottomBuildDockProps {
  activeCategory: BuildingCategory;
  onSelectCategory: (cat: BuildingCategory) => void;
  toolMode: ToolMode;
  onSelectTool: (mode: ToolMode) => void;
  rotation: number;
  onRotate: () => void;
  treasury: number;
  dockCollapsed: boolean;
  onToggleCollapse: () => void;
}

const BUILDING_ICONS: Record<BuildingType, React.ReactNode> = {
  road: <Route className="w-4 h-4 text-slate-300" />,
  plaza: <Sparkles className="w-4 h-4 text-slate-200" />,
  cottage: <Home className="w-4 h-4 text-orange-300" />,
  townhouse: <Building2 className="w-4 h-4 text-amber-300" />,
  apartment: <Building2 className="w-4 h-4 text-sky-300" />,
  wind_turbine: <Wind className="w-4 h-4 text-yellow-300" />,
  solar_station: <Sun className="w-4 h-4 text-amber-300" />,
  water_tower: <Droplets className="w-4 h-4 text-sky-300" />,
  water_plant: <Droplets className="w-4 h-4 text-cyan-300" />,
  market: <ShoppingBag className="w-4 h-4 text-orange-300" />,
  workshop: <Factory className="w-4 h-4 text-amber-400" />,
  park: <Trees className="w-4 h-4 text-emerald-300" />,
  clinic: <HeartPulse className="w-4 h-4 text-rose-400" />,
  school: <GraduationCap className="w-4 h-4 text-indigo-300" />,
};

export const BottomBuildDock: React.FC<BottomBuildDockProps> = ({
  activeCategory,
  onSelectCategory,
  toolMode,
  onSelectTool,
  rotation,
  onRotate,
  treasury,
  dockCollapsed,
  onToggleCollapse,
}) => {
  const items = BUILDING_LIST.filter((b) => b.category === activeCategory);

  return (
    <div className="pointer-events-none fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[min(940px,95vw)] w-full">
      {/* Collapse / Zen Mode Toggle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        title="Toggle Build Dock (H)"
        className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-950/90 border border-white/10 text-[11px] font-medium text-slate-300 hover:text-white transition-colors shadow-md whitespace-nowrap"
      >
        {dockCollapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" />
            <span>Show Build Tools (H)</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" />
            <span>Hide Controls (H)</span>
          </>
        )}
      </button>

      {!dockCollapsed && (
        <div className="pointer-events-auto w-full bg-slate-950/92 border border-white/10 rounded-2xl p-2.5 shadow-2xl">
          {/* Top Row: Categories + Utility Tools */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-1" role="tablist" aria-label="Building categories">
              {CATEGORY_LABELS.map((cat) => {
                const isActive = activeCategory === cat.id && toolMode.kind === 'build';
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      onSelectCategory(cat.id);
                      const first = BUILDING_LIST.find((b) => b.category === cat.id);
                      if (first) onSelectTool({ kind: 'build', buildingType: first.id });
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-white text-slate-950'
                        : 'text-slate-300 hover:text-white hover:bg-white/8'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onSelectTool({ kind: 'inspect' })}
                title="Inspect buildings"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  toolMode.kind === 'inspect'
                    ? 'bg-sky-500/25 text-sky-200 border border-sky-400/40'
                    : 'text-slate-300 hover:text-white hover:bg-white/8 border border-transparent'
                }`}
              >
                <MousePointer className="w-3.5 h-3.5" />
                <span>Inspect</span>
              </button>

              <button
                type="button"
                onClick={onRotate}
                title="Rotate building 90° (R)"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/8 transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Rotate ({rotation * 90}°)</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectTool({ kind: 'bulldoze' })}
                title="Demolish structure (X)"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  toolMode.kind === 'bulldoze'
                    ? 'bg-rose-500/25 text-rose-200 border border-rose-400/40'
                    : 'text-slate-300 hover:text-rose-200 hover:bg-rose-500/10 border border-transparent'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Bulldoze</span>
              </button>
            </div>
          </div>

          {/* Bottom Row: Building Cards */}
          <div className="pt-2 flex items-stretch gap-2 overflow-x-auto no-scrollbar">
            {items.map((b) => {
              const selected =
                toolMode.kind === 'build' && toolMode.buildingType === b.id;
              const affordable = treasury >= b.cost;

              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onSelectTool({ kind: 'build', buildingType: b.id })}
                  title={b.description}
                  className={`flex-1 min-w-[148px] text-left rounded-xl px-3 py-2 border transition-all ${
                    selected
                      ? 'bg-emerald-500/15 border-emerald-400/60 shadow-sm'
                      : 'bg-slate-900/80 border-white/8 hover:border-white/20 hover:bg-slate-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white whitespace-nowrap truncate">
                      {BUILDING_ICONS[b.id]}
                      <span>{b.name}</span>
                    </span>
                    <span
                      className={`font-mono-num text-xs font-semibold shrink-0 ${
                        affordable ? 'text-amber-300' : 'text-rose-400'
                      }`}
                    >
                      ${b.cost}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span className="truncate">{b.shortStat}</span>
                    {b.needsRoad && <span className="text-slate-500 shrink-0">Road</span>}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
