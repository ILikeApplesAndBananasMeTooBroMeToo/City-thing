import React from 'react';
import {
  Briefcase,
  CloudLightning,
  CloudRain,
  Coins,
  Droplets,
  FastForward,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Smile,
  Sun,
  Sunset,
  Users,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { CityMetrics, TimeOfDay, WeatherType } from '../game/types';

interface TopHudProps {
  metrics: CityMetrics;
  simSpeed: number;
  onChangeSpeed: (speed: number) => void;
  timeOfDay: TimeOfDay;
  onCycleTimeOfDay: () => void;
  weather: WeatherType;
  onCycleWeather: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onResetCity: () => void;
}

const WEATHER_INFO: Record<
  WeatherType,
  { label: string; hint: string; icon: React.ReactNode; tone: string }
> = {
  clear: {
    label: 'Clear',
    hint: 'Normal solar & wind output · Click to change weather',
    icon: <Sun className="w-3.5 h-3.5 text-amber-300" />,
    tone: 'text-slate-200',
  },
  breeze: {
    label: 'Breeze',
    hint: 'Brisk wind (+25% Wind power) · Click to change weather',
    icon: <Wind className="w-3.5 h-3.5 text-teal-300" />,
    tone: 'text-teal-200',
  },
  rain: {
    label: 'Rain',
    hint: 'Rain shower (+15% Water, +10% Wind, -35% Solar) · Click to change weather',
    icon: <CloudRain className="w-3.5 h-3.5 text-sky-300" />,
    tone: 'text-sky-200',
  },
  storm: {
    label: 'Storm',
    hint: 'Thunderstorm (+25% Wind, +15% Water, -55% Solar) · Click to change weather',
    icon: <CloudLightning className="w-3.5 h-3.5 text-indigo-300" />,
    tone: 'text-indigo-200',
  },
};

export const TopHud: React.FC<TopHudProps> = ({
  metrics,
  simSpeed,
  onChangeSpeed,
  timeOfDay,
  onCycleTimeOfDay,
  weather,
  onCycleWeather,
  muted,
  onToggleMute,
  onResetCity,
}) => {
  const powerOk = metrics.powerProduced >= metrics.powerConsumed;
  const waterOk = metrics.waterProduced >= metrics.waterConsumed;
  const wInfo = WEATHER_INFO[weather];

  return (
    <header className="pointer-events-auto w-full px-4 pt-3 flex items-center justify-between gap-4 z-20">
      {/* Left: Brand, Day/Weather & Speed Controls */}
      <div className="flex items-center gap-3 bg-slate-950/90 border border-white/10 rounded-xl px-4 py-2 shadow-lg">
        <span className="font-display font-bold text-base tracking-tight text-white whitespace-nowrap shrink-0">
          Terravale
        </span>

        <span className="text-slate-600" aria-hidden="true">·</span>

        <span className="font-mono-num text-xs text-slate-300 whitespace-nowrap shrink-0">
          Day {metrics.day}
        </span>

        <div className="h-4 w-px bg-white/10" aria-hidden="true" />

        {/* Simulation Speed Controls */}
        <div className="flex items-center gap-1" role="group" aria-label="Simulation speed">
          <button
            type="button"
            onClick={() => onChangeSpeed(0)}
            title="Pause simulation"
            className={`p-1.5 rounded-lg transition-colors ${
              simSpeed === 0
                ? 'bg-amber-500/20 text-amber-300'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Pause className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onChangeSpeed(1)}
            title="Normal speed (1x)"
            className={`px-2 py-1 rounded-lg text-xs font-mono-num transition-colors ${
              simSpeed === 1
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <span className="inline-flex items-center gap-1">
              <Play className="w-3 h-3" />
              1x
            </span>
          </button>
          <button
            type="button"
            onClick={() => onChangeSpeed(2)}
            title="Fast speed (2x)"
            className={`px-2 py-1 rounded-lg text-xs font-mono-num transition-colors ${
              simSpeed === 2
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            2x
          </button>
          <button
            type="button"
            onClick={() => onChangeSpeed(4)}
            title="Ultra speed (4x)"
            className={`px-2 py-1 rounded-lg text-xs font-mono-num transition-colors ${
              simSpeed === 4
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <span className="inline-flex items-center gap-1">
              <FastForward className="w-3 h-3" />
              4x
            </span>
          </button>
        </div>

        <div className="h-4 w-px bg-white/10" aria-hidden="true" />

        {/* Time of day & Weather */}
        <button
          type="button"
          onClick={onCycleTimeOfDay}
          title="Switch time of day"
          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs text-slate-300 hover:text-white hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
        >
          {timeOfDay === 'day' && <Sun className="w-3.5 h-3.5 text-amber-300" />}
          {timeOfDay === 'golden' && <Sunset className="w-3.5 h-3.5 text-orange-300" />}
          {timeOfDay === 'night' && <Moon className="w-3.5 h-3.5 text-sky-300" />}
          <span>{timeOfDay === 'day' ? 'Noon' : timeOfDay === 'golden' ? 'Dusk' : 'Night'}</span>
        </button>

        <button
          type="button"
          onClick={onCycleWeather}
          title={wInfo.hint}
          className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs hover:bg-white/5 transition-colors whitespace-nowrap shrink-0 ${wInfo.tone}`}
        >
          {wInfo.icon}
          <span>{wInfo.label}</span>
        </button>
      </div>

      {/* Right: City Resource & Needs Telemetry */}
      <div className="flex items-center gap-4 bg-slate-950/90 border border-white/10 rounded-xl px-4 py-2 shadow-lg overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0" title="City Treasury & Net Daily Income">
          <Coins className="w-4 h-4 text-amber-400" />
          <span className="font-mono-num text-sm font-semibold text-white">
            ${metrics.treasury.toLocaleString()}
          </span>
          <span
            className={`font-mono-num text-xs ${
              metrics.netIncomePerDay >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            ({metrics.netIncomePerDay >= 0 ? '+' : ''}
            {metrics.netIncomePerDay}/d)
          </span>
        </div>

        <span className="text-slate-700" aria-hidden="true">·</span>

        <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0" title="Residents / Housing Capacity">
          <Users className="w-4 h-4 text-sky-400" />
          <span className="font-mono-num text-sm font-semibold text-white">
            {metrics.population}
          </span>
          <span className="font-mono-num text-xs text-slate-400">
            /{metrics.housingCapacity}
          </span>
        </div>

        <span className="text-slate-700" aria-hidden="true">·</span>

        <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0" title="Resident Happiness">
          <Smile
            className={`w-4 h-4 ${
              metrics.happiness >= 75
                ? 'text-emerald-400'
                : metrics.happiness >= 50
                ? 'text-amber-300'
                : 'text-rose-400'
            }`}
          />
          <span className="font-mono-num text-sm font-semibold text-white">
            {metrics.happiness}%
          </span>
        </div>

        <span className="text-slate-700" aria-hidden="true">·</span>

        <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0" title="Power Used / Produced (kW)">
          <Zap className={`w-4 h-4 ${powerOk ? 'text-yellow-300' : 'text-rose-400'}`} />
          <span className={`font-mono-num text-xs font-medium ${powerOk ? 'text-slate-200' : 'text-rose-300'}`}>
            {metrics.powerConsumed}/{metrics.powerProduced} kW
          </span>
        </div>

        <span className="text-slate-700" aria-hidden="true">·</span>

        <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0" title="Water Used / Produced (kL)">
          <Droplets className={`w-4 h-4 ${waterOk ? 'text-sky-300' : 'text-rose-400'}`} />
          <span className={`font-mono-num text-xs font-medium ${waterOk ? 'text-slate-200' : 'text-rose-300'}`}>
            {metrics.waterConsumed}/{metrics.waterProduced} kL
          </span>
        </div>

        <span className="text-slate-700" aria-hidden="true">·</span>

        <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0" title="Jobs Filled / Capacity">
          <Briefcase className="w-4 h-4 text-orange-300" />
          <span className="font-mono-num text-xs font-medium text-slate-200">
            {metrics.jobsFilled}/{metrics.jobsCapacity}
          </span>
        </div>

        <div className="h-4 w-px bg-white/10" aria-hidden="true" />

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? 'Unmute sound' : 'Mute sound'}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onResetCity}
            title="Start a fresh valley"
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-white/5 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
