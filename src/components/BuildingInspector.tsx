import React from 'react';
import { Trash2, X } from 'lucide-react';
import { BUILDINGS, isResidential } from '../game/catalog';
import { PlacedBuilding } from '../game/types';

interface BuildingInspectorProps {
  building: PlacedBuilding;
  onClose: () => void;
  onBulldoze: (x: number, z: number) => void;
}

export const BuildingInspector: React.FC<BuildingInspectorProps> = ({
  building,
  onClose,
  onBulldoze,
}) => {
  const def = BUILDINGS[building.type];
  const isRes = isResidential(building.type);

  return (
    <div className="pointer-events-auto w-[340px] bg-slate-950/92 border border-white/10 rounded-xl p-3.5 shadow-xl text-slate-100">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-display text-sm font-semibold text-white">
              {def.name}
            </h3>
            {isRes && building.level >= 2 && (
              <span className="text-[11px] font-medium text-emerald-300">
                · Thriving
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Lot ({building.x}, {building.z}) · {def.shortStat}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          title="Close inspector"
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {isRes ? (
        <div className="mt-3 space-y-2 border-t border-white/10 pt-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300">
              Households: <strong className="font-mono-num text-white">{building.residents}</strong> residents
            </span>
            <span className="font-mono-num text-emerald-300 font-medium">
              {building.needs.happiness}% happy
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-[11px]">
            <div className="rounded-md bg-slate-900 px-2 py-1.5 border border-white/5">
              <div className="text-slate-400">Road</div>
              <div className={building.needs.road ? 'text-emerald-300 font-medium' : 'text-rose-400 font-medium'}>
                {building.needs.road ? 'Connected' : 'Missing'}
              </div>
            </div>
            <div className="rounded-md bg-slate-900 px-2 py-1.5 border border-white/5">
              <div className="text-slate-400">Power</div>
              <div className={building.needs.power ? 'text-emerald-300 font-medium' : 'text-rose-400 font-medium'}>
                {building.needs.power ? 'Powered' : 'Outage'}
              </div>
            </div>
            <div className="rounded-md bg-slate-900 px-2 py-1.5 border border-white/5">
              <div className="text-slate-400">Water</div>
              <div className={building.needs.water ? 'text-emerald-300 font-medium' : 'text-rose-400 font-medium'}>
                {building.needs.water ? 'Supplied' : 'Dry'}
              </div>
            </div>
            <div className="rounded-md bg-slate-900 px-2 py-1.5 border border-white/5">
              <div className="text-slate-400">Jobs</div>
              <div className="font-mono-num text-slate-200">{building.needs.jobs}%</div>
            </div>
            <div className="rounded-md bg-slate-900 px-2 py-1.5 border border-white/5">
              <div className="text-slate-400">Health</div>
              <div className="font-mono-num text-slate-200">{building.needs.health}%</div>
            </div>
            <div className="rounded-md bg-slate-900 px-2 py-1.5 border border-white/5">
              <div className="text-slate-400">Joy</div>
              <div className="font-mono-num text-slate-200">{building.needs.joy}%</div>
            </div>
          </div>

          {building.needs.pollutionPenalty > 0 && (
            <p className="text-[11px] text-amber-300">
              Nearby workshop noise/smoke (-{building.needs.pollutionPenalty}% comfort). Add a Pocket Park to buffer.
            </p>
          )}
        </div>
      ) : (
        <p className="mt-2.5 text-xs text-slate-300 leading-relaxed border-t border-white/10 pt-2">
          {def.description}
        </p>
      )}

      <div className="mt-3 flex items-center justify-between pt-2 border-t border-white/10">
        <span className="font-mono-num text-[11px] text-slate-400">
          {def.taxPerDay > 0 ? `+$${def.taxPerDay}/day base tax` : def.upkeep > 0 ? `-$${def.upkeep}/day upkeep` : 'No daily upkeep'}
        </span>
        <button
          type="button"
          onClick={() => onBulldoze(building.x, building.z)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-medium transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Demolish (+${Math.round(def.cost * 0.4)})</span>
        </button>
      </div>
    </div>
  );
};
