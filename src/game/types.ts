export type BuildingCategory = 'roads' | 'residential' | 'utilities' | 'civic';

export type BuildingType =
  | 'road'
  | 'plaza'
  | 'cottage'
  | 'townhouse'
  | 'apartment'
  | 'wind_turbine'
  | 'solar_station'
  | 'water_tower'
  | 'water_plant'
  | 'market'
  | 'workshop'
  | 'park'
  | 'clinic'
  | 'school';

export type ToolMode =
  | { kind: 'inspect' }
  | { kind: 'bulldoze' }
  | { kind: 'build'; buildingType: BuildingType };

export type NeedKey = 'road' | 'power' | 'water' | 'jobs' | 'health' | 'joy';

export type TimeOfDay = 'day' | 'golden' | 'night';

export type WeatherType = 'clear' | 'breeze' | 'rain' | 'storm';

export interface BuildingDef {
  id: BuildingType;
  name: string;
  category: BuildingCategory;
  cost: number;
  upkeep: number;
  taxPerDay: number;
  housingCap: number;
  jobsCap: number;
  powerOutput: number; // positive = produces, negative = consumes
  waterOutput: number; // positive = produces, negative = consumes
  serviceRadius: number; // in grid tiles (0 if none)
  serviceType?: 'commerce' | 'health' | 'joy' | 'education' | 'pollution';
  serviceStrength: number;
  needsRoad: boolean;
  rotatable: boolean;
  shortStat: string;
  description: string;
  accentColor: string;
}

export interface BuildingNeedsStatus {
  road: boolean;
  power: boolean;
  water: boolean;
  jobs: number; // 0..100
  health: number; // 0..100
  joy: number; // 0..100
  pollutionPenalty: number; // 0..35
  happiness: number; // 0..100
  primaryMissingNeed: NeedKey | null;
}

export interface PlacedBuilding {
  uid: string;
  type: BuildingType;
  x: number;
  z: number;
  rotation: number; // 0, 1, 2, 3 (90 deg steps)
  level: number; // 1 or 2 (thriving)
  residents: number;
  workers: number;
  needs: BuildingNeedsStatus;
  createdAt: number;
}

export interface ResidentPetition {
  id: string;
  need: NeedKey | 'housing';
  severity: 'critical' | 'warning' | 'opportunity';
  headline: string;
  detail: string;
  recommendedBuilding: BuildingType;
  targetX?: number;
  targetZ?: number;
  affectedCount: number;
}

export interface CityMetrics {
  treasury: number;
  netIncomePerDay: number;
  taxIncomePerDay: number;
  upkeepPerDay: number;
  population: number;
  housingCapacity: number;
  jobsFilled: number;
  jobsCapacity: number;
  powerProduced: number;
  powerConsumed: number;
  waterProduced: number;
  waterConsumed: number;
  happiness: number; // 0..100 overall
  needScores: Record<NeedKey, number>; // 0..100 citywide averages
  day: number;
  buildingCount: number;
}

export interface SaveState {
  version: number;
  gridSize: number;
  treasury: number;
  day: number;
  buildings: PlacedBuilding[];
  naturalTrees: Array<{ x: number; z: number; variant: number }>;
}
