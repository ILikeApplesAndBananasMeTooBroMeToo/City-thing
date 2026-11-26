import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from 'lucide-react';
import { BUILDINGS } from '../game/catalog';
import { BuildingType, CityMetrics, NeedKey, ResidentPetition } from '../game/types';

interface ResidentNeedsPanelProps {
  metrics: CityMetrics;
  petitions: ResidentPetition[];
  onSelectRecommendedBuilding: (type: BuildingType, targetX?: number, targetZ?: number) => void;
}

const NEED_LABELS: Array<{ key: NeedKey; label: string }> = [
  { key: 'road', label: 'Roads' },
  { key: 'power', label: 'Power' },
  { key: 'water', label: 'Water' },
  { key: 'jobs', label: 'Jobs' },
  { key: 'health', label: 'Health' },
  { key: 'joy', label: 'Joy' },
];

export const ResidentNeedsPanel: React.FC<ResidentNeedsPanelProps> = ({
  metrics,
  petitions,
  onSelectRecommendedBuilding,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      aria-label="Resident Needs"
      className="pointer-events-auto w-[310px] bg-slate-950/90 border border-white/10 rounded-xl shadow-xl overflow-hidden text-slate-100"
    >
      <button
        type="button"
        onClick={() => setCollapsed((v) => !v)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-white/5 transition-colors"
      >
        <div>
          <h2 className="font-display text-sm font-semibold text-white">
            Resident Needs
          </h2>
          <p className="text-[11px] text-slate-400">
            {petitions.filter((p) => p.severity !== 'opportunity').length === 0
              ? 'All districts thriving'
              : `${petitions.filter((p) => p.severity !== 'opportunity').length} active requests`}
          </p>
        </div>
        {collapsed ? (
          <ChevronDown className="w-4 h-4 text-slate-400" />
        ) : (
          <ChevronUp className="w-4 h-4 text-slate-400" />
        )}
      </button>

      {!collapsed && (
        <div className="px-3.5 pb-3.5 pt-1 space-y-3 border-t border-white/10">
          {/* 6 Need Meters */}
          <div className="grid grid-cols-2 gap-x-3 gap-y-2 pt-2">
            {NEED_LABELS.map(({ key, label }) => {
              const val = metrics.needScores[key];
              const barColor =
                val >= 75
                  ? 'bg-emerald-400'
                  : val >= 48
                  ? 'bg-amber-400'
                  : 'bg-rose-400';
              return (
                <div key={key} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-300">{label}</span>
                    <span className="font-mono-num text-slate-400">{val}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${val}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Resident Petitions / Actionable Requests */}
          <div className="space-y-2 pt-1 border-t border-white/10">
            {petitions.map((p) => {
              const rec = BUILDINGS[p.recommendedBuilding];
              const isCritical = p.severity === 'critical';
              const isOpp = p.severity === 'opportunity';

              return (
                <div
                  key={p.id}
                  className="rounded-lg bg-slate-900/90 border border-white/8 p-2.5 space-y-1.5"
                >
                  <div className="flex items-start gap-2">
                    {isOpp ? (
                      <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle
                        className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                          isCritical ? 'text-rose-400' : 'text-amber-400'
                        }`}
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-white leading-snug">
                        {p.headline}
                      </p>
                      <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">
                        {p.detail}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onSelectRecommendedBuilding(
                        p.recommendedBuilding,
                        p.targetX,
                        p.targetZ
                      )
                    }
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md bg-white/8 hover:bg-white/15 text-xs font-medium text-slate-100 transition-colors"
                  >
                    <span className="truncate">
                      Build {rec.name} (${rec.cost})
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
};
