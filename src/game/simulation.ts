import { BUILDINGS, GRID_SIZE, isResidential } from './catalog';
import {
  BuildingType,
  CityMetrics,
  NeedKey,
  PlacedBuilding,
  ResidentPetition,
  SaveState,
} from './types';

export function keyFor(x: number, z: number): string {
  return `${x},${z}`;
}

export function createStarterState(): SaveState {
  const now = Date.now();
  const buildings: PlacedBuilding[] = [];

  const add = (type: BuildingType, x: number, z: number, rotation = 0) => {
    const def = BUILDINGS[type];
    buildings.push({
      uid: `${type}_${x}_${z}_${buildings.length}`,
      type,
      x,
      z,
      rotation,
      level: 1,
      residents: isResidential(type) ? Math.round(def.housingCap * 0.75) : 0,
      workers: 0,
      needs: {
        road: true,
        power: false,
        water: false,
        jobs: 60,
        health: 40,
        joy: 50,
        pollutionPenalty: 0,
        happiness: 55,
        primaryMissingNeed: null,
      },
      createdAt: now + buildings.length,
    });
  };

  // Starter coastal boulevard & crossroads
  for (let z = 13; z < GRID_SIZE; z++) {
    add('road', 9, z);
  }
  for (let x = 7; x <= 12; x++) {
    if (x !== 9) add('road', x, 13);
  }

  // Starter town square & two occupied cottages waiting for infrastructure
  add('plaza', 10, 12);
  add('cottage', 7, 12, 0);
  add('cottage', 12, 12, 0);

  // Scenic natural trees around the perimeter corners of the buildable plateau
  const occupied = new Set(buildings.map((b) => keyFor(b.x, b.z)));
  const naturalTrees: Array<{ x: number; z: number; variant: number }> = [];
  const candidates = [
    [1, 1], [2, 1], [1, 2], [3, 2], [0, 4], [1, 5],
    [17, 1], [18, 2], [18, 1], [16, 2], [19, 3],
    [1, 17], [2, 18], [0, 16], [3, 18],
    [17, 17], [18, 16], [18, 18], [16, 18],
    [4, 6], [5, 5], [15, 6], [14, 5],
  ];
  candidates.forEach(([x, z], idx) => {
    if (!occupied.has(keyFor(x, z))) {
      naturalTrees.push({ x, z, variant: idx % 3 });
    }
  });

  return {
    version: 1,
    gridSize: GRID_SIZE,
    treasury: 1450,
    day: 1,
    buildings,
    naturalTrees,
  };
}

export function evaluateCity(
  buildings: PlacedBuilding[],
  treasury: number,
  day: number,
  advanceTick = false,
  weather: import('./types').WeatherType = 'clear'
): {
  buildings: PlacedBuilding[];
  metrics: CityMetrics;
  petitions: ResidentPetition[];
  nextTreasury: number;
  nextDay: number;
} {
  const tileMap = new Map<string, PlacedBuilding>();
  for (const b of buildings) {
    tileMap.set(keyFor(b.x, b.z), b);
  }

  const hasAdjacentRoad = (x: number, z: number): boolean => {
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const [dx, dz] of dirs) {
      const nb = tileMap.get(keyFor(x + dx, z + dz));
      if (nb && (nb.type === 'road' || nb.type === 'plaza')) return true;
    }
    return false;
  };

  // Weather multipliers for green infrastructure
  const windMultiplier = weather === 'breeze' || weather === 'storm' ? 1.25 : weather === 'rain' ? 1.1 : 1.0;
  const solarMultiplier = weather === 'rain' ? 0.65 : weather === 'storm' ? 0.45 : 1.0;
  const waterMultiplier = weather === 'rain' || weather === 'storm' ? 1.15 : 1.0;

  // First pass: calculate total power & water production vs consumption
  let powerProduced = 0;
  let powerConsumed = 0;
  let waterProduced = 0;
  let waterConsumed = 0;
  let jobsCapacity = 0;

  for (const b of buildings) {
    const def = BUILDINGS[b.type];
    const roadOk = !def.needsRoad || hasAdjacentRoad(b.x, b.z);
    if (def.powerOutput > 0 && roadOk) {
      const mult =
        b.type === 'wind_turbine'
          ? windMultiplier
          : b.type === 'solar_station'
          ? solarMultiplier
          : 1.0;
      powerProduced += Math.round(def.powerOutput * mult);
    }
    if (def.powerOutput < 0) powerConsumed += Math.abs(def.powerOutput);

    if (def.waterOutput > 0 && roadOk) {
      waterProduced += Math.round(def.waterOutput * waterMultiplier);
    }
    if (def.waterOutput < 0) waterConsumed += Math.abs(def.waterOutput);

    if (roadOk && def.jobsCap > 0) {
      jobsCapacity += def.jobsCap;
    }
  }

  // Allocate power & water deterministically by placement order
  let remainingPower = powerProduced;
  let remainingWater = waterProduced;

  // Sort copy by createdAt so older established buildings keep utilities first,
  // and newer buildings show shortage if grid is overloaded
  const sortedForUtilities = [...buildings].sort((a, b) => a.createdAt - b.createdAt);
  const powerGranted = new Set<string>();
  const waterGranted = new Set<string>();

  for (const b of sortedForUtilities) {
    const def = BUILDINGS[b.type];
    const pNeed = def.powerOutput < 0 ? Math.abs(def.powerOutput) : 0;
    const wNeed = def.waterOutput < 0 ? Math.abs(def.waterOutput) : 0;

    if (pNeed === 0 || remainingPower >= pNeed) {
      powerGranted.add(b.uid);
      remainingPower -= pNeed;
    }
    if (wNeed === 0 || remainingWater >= wNeed) {
      waterGranted.add(b.uid);
      remainingWater -= wNeed;
    }
  }

  // Gather active service providers
  const providers = buildings.filter((b) => {
    const def = BUILDINGS[b.type];
    if (!def.serviceType || def.serviceRadius <= 0) return false;
    const roadOk = !def.needsRoad || hasAdjacentRoad(b.x, b.z);
    return roadOk && powerGranted.has(b.uid) && waterGranted.has(b.uid);
  });

  // Total current population for jobs ratio
  let currentPopulation = 0;
  for (const b of buildings) {
    if (isResidential(b.type)) {
      currentPopulation += b.residents;
    }
  }
  const workforceNeeded = Math.max(1, Math.round(currentPopulation * 0.65));
  const globalJobsScore = Math.min(100, Math.round((jobsCapacity / workforceNeeded) * 100));

  // Second pass: evaluate each building's needs, happiness, growth, and tax/upkeep
  let totalTax = 0;
  let totalUpkeep = 0;
  let housingCapacity = 0;
  let totalResidents = 0;
  let happinessWeightedSum = 0;
  let residentialWeight = 0;

  const needSums: Record<NeedKey, number> = {
    road: 0,
    power: 0,
    water: 0,
    jobs: 0,
    health: 0,
    joy: 0,
  };
  let residentialCount = 0;

  const updatedBuildings: PlacedBuilding[] = buildings.map((b) => {
    const def = BUILDINGS[b.type];
    const roadOk = !def.needsRoad || hasAdjacentRoad(b.x, b.z);
    const powerOk = powerGranted.has(b.uid);
    const waterOk = waterGranted.has(b.uid);

    let localCommerce = 0;
    let localHealth = 0;
    let localJoy = 0;
    let localEducation = 0;
    let localPollution = 0;

    for (const p of providers) {
      const pDef = BUILDINGS[p.type];
      const dist = Math.hypot(p.x - b.x, p.z - b.z);
      if (dist <= pDef.serviceRadius) {
        const falloff = 1 - (dist / pDef.serviceRadius) * 0.45;
        const val = pDef.serviceStrength * falloff;
        if (pDef.serviceType === 'commerce') localCommerce += val;
        if (pDef.serviceType === 'health') localHealth += val;
        if (pDef.serviceType === 'joy') localJoy += val;
        if (pDef.serviceType === 'education') localEducation += val;
        if (pDef.serviceType === 'pollution') localPollution += val;
      }
    }

    // Parks mitigate nearby industrial pollution
    const netPollution = Math.max(0, Math.min(35, Math.round(localPollution - localJoy * 0.35)));
    const jobsScore = Math.min(100, Math.round(globalJobsScore * 0.72 + Math.min(45, localCommerce) * 0.65));
    const healthScore = Math.min(100, Math.round(28 + localHealth * 0.8 - netPollution * 0.7));
    const joyScore = Math.min(100, Math.round(25 + localJoy * 0.75 + localEducation * 0.45 + localCommerce * 0.2 - netPollution * 0.5));

    // Weighted happiness formula
    let happiness = 0;
    if (!roadOk) {
      happiness = 15;
    } else {
      const utilityFactor = (powerOk ? 30 : 4) + (waterOk ? 30 : 4);
      const lifeFactor = jobsScore * 0.14 + healthScore * 0.13 + joyScore * 0.13;
      happiness = Math.max(8, Math.min(100, Math.round(utilityFactor + lifeFactor - netPollution * 0.4)));
    }

    let primaryMissingNeed: NeedKey | null = null;
    if (!roadOk) primaryMissingNeed = 'road';
    else if (!powerOk) primaryMissingNeed = 'power';
    else if (!waterOk) primaryMissingNeed = 'water';
    else if (jobsScore < 48) primaryMissingNeed = 'jobs';
    else if (healthScore < 45) primaryMissingNeed = 'health';
    else if (joyScore < 45) primaryMissingNeed = 'joy';

    let nextLevel = b.level;
    let nextResidents = b.residents;
    const isRes = isResidential(b.type);

    if (isRes) {
      const maxCap = def.housingCap + (b.level >= 2 ? Math.round(def.housingCap * 0.45) : 0);
      if (advanceTick) {
        if (happiness >= 78 && roadOk && powerOk && waterOk) {
          nextLevel = 2;
        } else if (happiness < 50) {
          nextLevel = 1;
        }
        const targetResidents =
          happiness >= 65
            ? maxCap
            : happiness >= 40
            ? Math.round(maxCap * 0.65)
            : Math.max(2, Math.round(maxCap * 0.35));
        if (nextResidents < targetResidents) {
          nextResidents = Math.min(targetResidents, nextResidents + Math.max(1, Math.ceil((targetResidents - nextResidents) * 0.35)));
        } else if (nextResidents > targetResidents) {
          nextResidents = Math.max(targetResidents, nextResidents - 1);
        }
      }
      housingCapacity += maxCap;
      totalResidents += nextResidents;
      happinessWeightedSum += happiness * Math.max(1, nextResidents);
      residentialWeight += Math.max(1, nextResidents);

      needSums.road += roadOk ? 100 : 0;
      needSums.power += powerOk ? 100 : 0;
      needSums.water += waterOk ? 100 : 0;
      needSums.jobs += jobsScore;
      needSums.health += healthScore;
      needSums.joy += joyScore;
      residentialCount++;
    }

    // Taxes & upkeep
    const activeFactor = roadOk && powerOk && waterOk ? 0.55 + (happiness / 100) * 0.65 : roadOk ? 0.25 : 0;
    const buildingTax = isRes
      ? Math.round(def.taxPerDay * (nextResidents / Math.max(1, def.housingCap)) * activeFactor)
      : roadOk && powerOk && waterOk
      ? def.taxPerDay
      : 0;

    totalTax += buildingTax;
    totalUpkeep += def.upkeep;

    return {
      ...b,
      level: nextLevel,
      residents: nextResidents,
      needs: {
        road: roadOk,
        power: powerOk,
        water: waterOk,
        jobs: jobsScore,
        health: healthScore,
        joy: joyScore,
        pollutionPenalty: netPollution,
        happiness,
        primaryMissingNeed,
      },
    };
  });

  const overallHappiness =
    residentialWeight > 0 ? Math.round(happinessWeightedSum / residentialWeight) : 78;

  const needScores: Record<NeedKey, number> =
    residentialCount > 0
      ? {
          road: Math.round(needSums.road / residentialCount),
          power: Math.round(needSums.power / residentialCount),
          water: Math.round(needSums.water / residentialCount),
          jobs: Math.round(needSums.jobs / residentialCount),
          health: Math.round(needSums.health / residentialCount),
          joy: Math.round(needSums.joy / residentialCount),
        }
      : { road: 100, power: 100, water: 100, jobs: 100, health: 100, joy: 100 };

  const netIncomePerDay = totalTax - totalUpkeep;
  const nextTreasury = advanceTick ? Math.max(0, treasury + netIncomePerDay) : treasury;
  const nextDay = advanceTick ? day + 1 : day;

  const metrics: CityMetrics = {
    treasury: nextTreasury,
    netIncomePerDay,
    taxIncomePerDay: totalTax,
    upkeepPerDay: totalUpkeep,
    population: totalResidents,
    housingCapacity,
    jobsFilled: Math.min(jobsCapacity, Math.round(totalResidents * 0.65)),
    jobsCapacity,
    powerProduced,
    powerConsumed,
    waterProduced,
    waterConsumed,
    happiness: overallHappiness,
    needScores,
    day: nextDay,
    buildingCount: updatedBuildings.length,
  };

  const petitions = buildResidentPetitions(updatedBuildings, metrics);

  return {
    buildings: updatedBuildings,
    metrics,
    petitions,
    nextTreasury,
    nextDay,
  };
}

function buildResidentPetitions(
  buildings: PlacedBuilding[],
  metrics: CityMetrics
): ResidentPetition[] {
  const petitions: ResidentPetition[] = [];

  const noRoad = buildings.filter((b) => BUILDINGS[b.type].needsRoad && !b.needs.road);
  if (noRoad.length > 0) {
    petitions.push({
      id: 'need-road',
      need: 'road',
      severity: 'critical',
      headline: `${noRoad.length} ${noRoad.length === 1 ? 'lot lacks' : 'lots lack'} road access`,
      detail: 'Connect buildings to a Paved Road so residents and services can reach them.',
      recommendedBuilding: 'road',
      targetX: noRoad[0].x,
      targetZ: noRoad[0].z,
      affectedCount: noRoad.length,
    });
  }

  const noPower = buildings.filter((b) => BUILDINGS[b.type].powerOutput < 0 && !b.needs.power);
  if (noPower.length > 0) {
    const deficit = Math.max(1, metrics.powerConsumed - metrics.powerProduced);
    petitions.push({
      id: 'need-power',
      need: 'power',
      severity: 'critical',
      headline: `Grid short ${deficit} kW of power`,
      detail: `${noPower.length} ${noPower.length === 1 ? 'building is' : 'buildings are'} dark. Build a Wind Turbine or Solar Array.`,
      recommendedBuilding: deficit > 40 ? 'solar_station' : 'wind_turbine',
      targetX: noPower[0].x,
      targetZ: noPower[0].z,
      affectedCount: noPower.length,
    });
  }

  const noWater = buildings.filter((b) => BUILDINGS[b.type].waterOutput < 0 && !b.needs.water);
  if (noWater.length > 0) {
    const deficit = Math.max(1, metrics.waterConsumed - metrics.waterProduced);
    petitions.push({
      id: 'need-water',
      need: 'water',
      severity: 'critical',
      headline: `Low water pressure (${deficit} kL short)`,
      detail: `${noWater.length} ${noWater.length === 1 ? 'household needs' : 'households need'} clean water. Place a Water Tower.`,
      recommendedBuilding: deficit > 55 ? 'water_plant' : 'water_tower',
      targetX: noWater[0].x,
      targetZ: noWater[0].z,
      affectedCount: noWater.length,
    });
  }

  const resBuildings = buildings.filter((b) => isResidential(b.type));
  const lowJobs = resBuildings.filter((b) => b.needs.jobs < 60);
  if (lowJobs.length > 0 || metrics.jobsCapacity < Math.round(metrics.population * 0.55)) {
    petitions.push({
      id: 'need-jobs',
      need: 'jobs',
      severity: 'warning',
      headline: 'Residents are looking for local jobs',
      detail: 'Add a Corner Market or Artisan Works to employ citizens and grow tax income.',
      recommendedBuilding: metrics.population > 35 ? 'workshop' : 'market',
      targetX: lowJobs[0]?.x,
      targetZ: lowJobs[0]?.z,
      affectedCount: Math.max(1, lowJobs.length),
    });
  }

  const lowHealth = resBuildings.filter((b) => b.needs.health < 55);
  if (lowHealth.length > 0) {
    petitions.push({
      id: 'need-health',
      need: 'health',
      severity: 'warning',
      headline: `${lowHealth.length} ${lowHealth.length === 1 ? 'home wants' : 'homes want'} clinic access`,
      detail: 'Build a Health Clinic nearby to raise life expectancy and prevent illness.',
      recommendedBuilding: 'clinic',
      targetX: lowHealth[0].x,
      targetZ: lowHealth[0].z,
      affectedCount: lowHealth.length,
    });
  }

  const lowJoy = resBuildings.filter((b) => b.needs.joy < 58);
  if (lowJoy.length > 0) {
    petitions.push({
      id: 'need-joy',
      need: 'joy',
      severity: 'warning',
      headline: 'Neighborhoods ask for green spaces',
      detail: 'Pocket Parks and Civic Schools boost happiness and help cottages thrive.',
      recommendedBuilding: lowJoy.length >= 3 && metrics.treasury >= 440 ? 'school' : 'park',
      targetX: lowJoy[0].x,
      targetZ: lowJoy[0].z,
      affectedCount: lowJoy.length,
    });
  }

  if (petitions.length === 0 || (metrics.happiness >= 70 && metrics.population >= metrics.housingCapacity - 4)) {
    petitions.push({
      id: 'grow-housing',
      need: 'housing',
      severity: 'opportunity',
      headline: 'New families want to move to Terravale',
      detail: 'Needs are balanced! Zone Cozy Cottages or Townhouses along paved roads to grow.',
      recommendedBuilding: metrics.treasury >= 240 && metrics.population >= 18 ? 'townhouse' : 'cottage',
      affectedCount: 1,
    });
  }

  return petitions.slice(0, 4);
}
