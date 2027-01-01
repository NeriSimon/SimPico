import { Barrio, GameState, Referente } from '../types/game';
import { INITIAL_BARRIOS } from '../data/generalPico';
import { clamp } from './format';

const SAVES_KEY = 'simpico_saves_v1';
const USD_KEY = 'simpico_usd_rate_v1';

const LEGACY_BARRIO_MAP: Record<string, string> = {
  'plan-federal': 'federal-bicentenario',
  bicentenario: 'federal-bicentenario',
  'zona-franca': 'parque-ind',
  'malvinas-argentinas': 'malvinas',
};

const REFERENTE_NAMES = [
  'Rosa Almirón', 'Jorge Pereyra', 'Mabel González', 'Héctor Giménez', 'Silvia Torres',
  'Osvaldo Méndez', 'Gladys Ramírez', 'César Quiroga', 'Mirta Domínguez', 'Rubén Navarro',
  'Norma Vega', 'Roberto Castro', 'Estela Rojas', 'Carlos Herrera', 'Teresa Morales',
  'Daniel Acosta', 'Marta Sosa', 'Luis Fernández', 'Beatriz Díaz', 'Mario Benítez',
];

function normName(s: string): string {
  return (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function stableHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function relocateIfFar(
  x: number,
  y: number,
  barrio: Barrio,
  seedKey: string
): { x: number; y: number } {
  const maxDist = barrio.radius * 1.35;
  if (Math.hypot(x - barrio.x, y - barrio.y) <= maxDist) {
    return { x, y };
  }
  const h = stableHash(seedKey);
  const angle = ((h % 360) * Math.PI) / 180;
  const dist = barrio.radius * (0.14 + ((h >>> 9) % 30) / 100);
  return {
    x: Math.round(barrio.x + Math.cos(angle) * dist),
    y: Math.round(barrio.y + Math.sin(angle) * dist),
  };
}

function mapBarrioId(oldId: string | undefined, canonicalById: Map<string, Barrio>): string {
  if (!oldId) return 'centro';
  if (canonicalById.has(oldId)) return oldId;
  const mapped = LEGACY_BARRIO_MAP[oldId];
  if (mapped && canonicalById.has(mapped)) return mapped;
  const n = normName(oldId);
  for (const b of INITIAL_BARRIOS) {
    if (normName(b.id) === n || normName(b.name) === n) return b.id;
  }
  return 'centro';
}

export function migrateGameState(raw: GameState): GameState {
  const canonicalById = new Map<string, Barrio>(INITIAL_BARRIOS.map((b) => [b.id, b]));
  const oldBarrios = Array.isArray(raw.barrios) ? raw.barrios : [];

  const migratedBarrios: Barrio[] = INITIAL_BARRIOS.map((canonical) => {
    const match = oldBarrios.find(
      (ob) =>
        ob.id === canonical.id ||
        LEGACY_BARRIO_MAP[ob.id] === canonical.id ||
        normName(ob.name) === normName(canonical.name)
    );
    if (!match) {
      return {
        ...canonical,
        approval: Math.round(clamp(raw.approval ?? canonical.approval, 35, 75)),
      };
    }
    return {
      ...canonical,
      approval: match.approval ?? canonical.approval,
      goodRoadPct: match.goodRoadPct ?? canonical.goodRoadPct,
      crackedRoadPct: match.crackedRoadPct ?? canonical.crackedRoadPct,
      brokenRoadPct: match.brokenRoadPct ?? canonical.brokenRoadPct,
      lightingPct: match.lightingPct ?? canonical.lightingPct,
      security: match.security ?? canonical.security,
      cameras: match.cameras ?? canonical.cameras,
      health: match.health ?? canonical.health,
      education: match.education ?? canonical.education,
      services: match.services ?? canonical.services,
      floodRisk: match.floodRisk ?? canonical.floodRisk,
      traffic: match.traffic ?? canonical.traffic,
      dumps: match.dumps ?? canonical.dumps,
    };
  });

  const barrioById = new Map<string, Barrio>(migratedBarrios.map((b) => [b.id, b]));

  const oldRefs = Array.isArray(raw.referentes) ? raw.referentes : [];
  const migratedRefs: Referente[] = migratedBarrios.map((b, idx) => {
    const existing = oldRefs.find(
      (r) =>
        r.barrioId === b.id ||
        LEGACY_BARRIO_MAP[r.barrioId] === b.id ||
        normName(r.barrioName) === normName(b.name)
    );
    if (existing) {
      return { ...existing, barrioId: b.id, barrioName: b.name };
    }
    return {
      id: `ref_${b.id}`,
      name: REFERENTE_NAMES[idx % REFERENTE_NAMES.length],
      avatarId: idx % 18,
      barrioId: b.id,
      barrioName: b.name,
      loyalty: 58,
      mobilizes: false,
    };
  });

  const migratedCouncil = (Array.isArray(raw.council) ? raw.council : []).map((cm) => {
    const bid = mapBarrioId(cm.barrioId, canonicalById);
    const b = barrioById.get(bid)!;
    return { ...cm, barrioId: bid, barrioName: b.name };
  });

  const migratedClaims = (Array.isArray(raw.claims) ? raw.claims : []).map((c) => {
    const bid = mapBarrioId(c.barrioId, canonicalById);
    const b = barrioById.get(bid)!;
    const pos = relocateIfFar(c.x, c.y, b, `claim_${c.id}`);
    return { ...c, barrioId: bid, barrioName: b.name, x: pos.x, y: pos.y };
  });

  const migratedWorks = (Array.isArray(raw.works) ? raw.works : []).map((w) => {
    const bid = mapBarrioId(w.barrioId, canonicalById);
    const b = barrioById.get(bid)!;
    const pos = relocateIfFar(w.x, w.y, b, `work_${w.id}`);
    return { ...w, barrioId: bid, barrioName: b.name, x: pos.x, y: pos.y };
  });

  const migratedRequests = (Array.isArray(raw.provinceRequests) ? raw.provinceRequests : []).map((pr) => {
    const bid = mapBarrioId(pr.barrioId, canonicalById);
    const b = barrioById.get(bid)!;
    const pos = relocateIfFar(pr.x, pr.y, b, `req_${pr.id}`);
    return { ...pr, barrioId: bid, barrioName: b.name, x: pos.x, y: pos.y };
  });

  const migratedInspections = (Array.isArray(raw.inspections) ? raw.inspections : []).map((ins) => {
    const bid = mapBarrioId(ins.barrioId, canonicalById);
    const b = barrioById.get(bid)!;
    const pos = relocateIfFar(ins.x, ins.y, b, `ins_${ins.id}`);
    return { ...ins, barrioId: bid, barrioName: b.name, x: pos.x, y: pos.y };
  });

  const activeBarrioFocusId = barrioById.has(raw.activeBarrioFocusId)
    ? raw.activeBarrioFocusId
    : mapBarrioId(raw.activeBarrioFocusId, canonicalById);

  return {
    ...raw,
    barrios: migratedBarrios,
    referentes: migratedRefs,
    council: migratedCouncil,
    claims: migratedClaims,
    works: migratedWorks,
    provinceRequests: migratedRequests,
    inspections: migratedInspections,
    activeBarrioFocusId,
    pavedBarrioIds: Array.isArray(raw.pavedBarrioIds) ? raw.pavedBarrioIds : [],
    fixedMonthlyExpense: raw.fixedMonthlyExpense ?? 0,
    scheduledEvents: Array.isArray(raw.scheduledEvents) ? raw.scheduledEvents : [],
    seenTips: Array.isArray(raw.seenTips) ? raw.seenTips : [],
    approvedOrdinanceIds: Array.isArray(raw.approvedOrdinanceIds) ? raw.approvedOrdinanceIds : [],
    resolvedClaimsTotal: raw.resolvedClaimsTotal ?? 0,
    expiredClaimsCount: raw.expiredClaimsCount ?? 0,
    scandalsCount: raw.scandalsCount ?? 0,
    goalsCompletedCount: raw.goalsCompletedCount ?? 0,
    skippedDebate: raw.skippedDebate ?? false,
    initialApproval: raw.initialApproval ?? raw.approval ?? 55,
    initialControl: raw.initialControl ?? raw.control ?? 60,
    mandate2Projects: Array.isArray(raw.mandate2Projects) ? raw.mandate2Projects : [],
    ordinances: Array.isArray(raw.ordinances) ? raw.ordinances : [],
    favors: Array.isArray(raw.favors) ? raw.favors : [],
  };
}

function needsMigration(raw: GameState): boolean {
  if (!Array.isArray(raw.barrios) || raw.barrios.length !== INITIAL_BARRIOS.length) return true;
  for (const canonical of INITIAL_BARRIOS) {
    const b = raw.barrios.find((x) => x.id === canonical.id);
    if (!b || b.name !== canonical.name || b.x !== canonical.x || b.y !== canonical.y) return true;
    if (!Array.isArray(b.osmPolyNames) || b.osmPolyNames.length !== (canonical.osmPolyNames?.length ?? 0)) return true;
  }
  return !Array.isArray(raw.pavedBarrioIds) || !Array.isArray(raw.scheduledEvents);
}

export function loadAllSaves(): GameState[] {
  try {
    const raw = localStorage.getItem(SAVES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    let dirty = false;
    const migrated = parsed.map((s) => {
      if (needsMigration(s)) dirty = true;
      return migrateGameState(s);
    });
    if (dirty) {
      try {
        localStorage.setItem(SAVES_KEY, JSON.stringify(migrated.slice(0, 8)));
      } catch {
        // ignore quota errors
      }
    }
    return migrated;
  } catch {
    return [];
  }
}

export function saveGame(state: GameState): void {
  try {
    const saves = loadAllSaves().filter((s) => s.id !== state.id);
    const updated: GameState = { ...state, updatedAt: new Date().toISOString() };
    saves.unshift(updated);
    localStorage.setItem(SAVES_KEY, JSON.stringify(saves.slice(0, 8)));
  } catch {
    // ignore storage quota errors
  }
}

export function deleteSave(id: string): GameState[] {
  const remaining = loadAllSaves().filter((s) => s.id !== id);
  try {
    localStorage.setItem(SAVES_KEY, JSON.stringify(remaining));
  } catch {
    // ignore
  }
  return remaining;
}

export async function fetchOfficialUsdRate(): Promise<number> {
  try {
    const cachedRaw = localStorage.getItem(USD_KEY);
    if (cachedRaw) {
      const cached = JSON.parse(cachedRaw) as { rate: number; ts: number };
      if (Date.now() - cached.ts < 1000 * 60 * 60 * 6 && cached.rate > 100) {
        return cached.rate;
      }
    }
    const res = await fetch('https://dolarapi.com/v1/dolares/oficial');
    if (!res.ok) throw new Error('bad status');
    const data = (await res.json()) as { venta?: number };
    if (typeof data.venta === 'number' && data.venta > 100) {
      localStorage.setItem(USD_KEY, JSON.stringify({ rate: data.venta, ts: Date.now() }));
      return data.venta;
    }
  } catch {
    // fallback seguro
  }
  return 1200;
}
