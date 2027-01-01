import {
  ActiveInspection,
  ActiveOrdinance,
  Barrio,
  CabinetArea,
  Claim,
  ClaimOption,
  CouncilMember,
  ElectionResult,
  EnvironmentActor,
  GameOverState,
  GameState,
  GovernmentMode,
  LedgerEntry,
  MandateLengthYears,
  NewspaperEdition,
  PoliticalOriginId,
  ProvinceRequest,
  Referente,
  Secretary,
  SecretaryTraits,
  WorkOrder,
} from '../types/game';
import { CITY_INFO, INITIAL_BARRIOS } from '../data/generalPico';
import { INITIAL_ACHIEVEMENTS, ORIGIN_MAP } from '../data/originsAndPromises';
import {
  INSPECTION_OPS,
  ORDINANCES,
  PROVINCE_REQUESTS,
  PUBLIC_WORKS,
  QUARTERLY_GOALS,
} from '../data/catalogs';
import {
  buildDebateInterview,
  buildRadioInterview,
  CLAIM_TEMPLATES,
  EMERGENCY_TEMPLATES,
  POSITIVE_EVENTS,
} from '../data/claimsAndEvents';
import { clamp, formatDateShort, MONTH_NAMES } from './format';

const FIRST_NAMES = [
  'Martín', 'Lucía', 'Diego', 'Valentina', 'Gustavo', 'Romina', 'Sergio', 'Carolina',
  'Federico', 'Paula', 'Javier', 'Sofía', 'Mariano', 'Florencia', 'Hernán', 'Camila',
  'Daniel', 'Natalia', 'Pablo', 'Silvina', 'Leandro', 'Andrea', 'Rubén', 'Lorena',
  'Nicolás', 'Graciela', 'Eduardo', 'Verónica', 'Ramiro', 'Agustina', 'Claudio', 'Julieta',
];

const LAST_NAMES = [
  'Gómez', 'Fernández', 'Rodríguez', 'Sosa', 'Díaz', 'Peralta', 'Ríos', 'Álvarez',
  'Godoy', 'Silva', 'Luna', 'Herrera', 'Benítez', 'Acosta', 'Morales', 'Castro',
  'Navarro', 'Bustos', 'Quiroga', 'Vega', 'Medina', 'Romero', 'Ledesma', 'Cabrera',
];

export const CABINET_AREA_LABELS: Record<CabinetArea, string> = {
  obras: 'Obras y Servicios',
  hacienda: 'Hacienda',
  seguridad: 'Seguridad',
  social: 'Desarrollo Social',
  salud: 'Salud y Educación',
};

export const CABINET_AREAS: CabinetArea[] = ['obras', 'hacienda', 'seguridad', 'social', 'salud'];

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomName(): string {
  return `${randomFrom(FIRST_NAMES)} ${randomFrom(LAST_NAMES)}`;
}

function buildTraits(bonus: Partial<Record<keyof SecretaryTraits, number>> = {}): SecretaryTraits {
  const base = () => clamp(Math.round(42 + Math.random() * 34), 20, 92);
  return {
    carisma: clamp(base() + (bonus.carisma || 0), 15, 98),
    visibilidad: clamp(base() + (bonus.visibilidad || 0), 15, 98),
    honestidad: clamp(base() + (bonus.honestidad || 0), 15, 98),
    ambicion: clamp(base() + (bonus.ambicion || 0), 15, 98),
    lealtad: clamp(base() + (bonus.lealtad || 0), 15, 98),
    conexiones: clamp(base() + (bonus.conexiones || 0), 15, 98),
    capacidad: clamp(base() + (bonus.capacidad || 0), 15, 98),
    resiliencia: clamp(base() + (bonus.resiliencia || 0), 15, 98),
    velocidad: clamp(base() + (bonus.velocidad || 0), 15, 98),
  };
}

function obscureTraits(real: SecretaryTraits): SecretaryTraits {
  const jitter = () => Math.round((Math.random() - 0.5) * 26);
  return {
    carisma: clamp(real.carisma + jitter(), 15, 95),
    visibilidad: clamp(real.visibilidad + jitter(), 15, 95),
    honestidad: clamp(real.honestidad + jitter(), 15, 95),
    ambicion: clamp(real.ambicion + jitter(), 15, 95),
    lealtad: clamp(real.lealtad + jitter(), 15, 95),
    conexiones: clamp(real.conexiones + jitter(), 15, 95),
    capacidad: clamp(real.capacidad + jitter(), 15, 95),
    resiliencia: clamp(real.resiliencia + jitter(), 15, 95),
    velocidad: clamp(real.velocidad + jitter(), 15, 95),
  };
}

export function computeTraitTags(t: SecretaryTraits): { label: string; kind: 'pos' | 'neg' | 'ideo' }[] {
  const tags: { label: string; kind: 'pos' | 'neg' | 'ideo' }[] = [];
  if (t.capacidad >= 70) tags.push({ label: 'Mucha capacidad', kind: 'pos' });
  else if (t.capacidad <= 42) tags.push({ label: 'Poca preparación', kind: 'neg' });
  if (t.honestidad >= 72) tags.push({ label: 'Intachable', kind: 'pos' });
  else if (t.honestidad <= 40) tags.push({ label: 'Riesgo de sobrecostos', kind: 'neg' });
  if (t.conexiones >= 68) tags.push({ label: 'Buenos contactos', kind: 'pos' });
  else if (t.conexiones <= 42) tags.push({ label: 'Sin territorio', kind: 'neg' });
  if (t.carisma >= 68) tags.push({ label: 'Peso mediático', kind: 'pos' });
  else if (t.carisma <= 40) tags.push({ label: 'Sin carisma', kind: 'neg' });
  if (t.ambicion >= 75) tags.push({ label: 'Juega para sí', kind: 'neg' });
  if (t.velocidad >= 70) tags.push({ label: 'Eficiente', kind: 'pos' });
  else if (t.velocidad <= 42) tags.push({ label: 'Lentitud', kind: 'neg' });
  if (t.resiliencia >= 70) tags.push({ label: 'Aguanta la presión', kind: 'pos' });
  else if (t.resiliencia <= 42) tags.push({ label: 'Se quiebra fácil', kind: 'neg' });
  if (tags.length === 0) tags.push({ label: 'Perfil moderado', kind: 'ideo' });
  return tags.slice(0, 4);
}

export function createSecretaryCandidate(area: CabinetArea, originId: PoliticalOriginId, avatarOffset = 0): Secretary {
  const origin = ORIGIN_MAP[originId];
  const traits = buildTraits(origin.cabinetBonus);
  return {
    id: uid('sec'),
    area,
    name: randomName(),
    avatarId: (Math.floor(Math.random() * 18) + avatarOffset) % 18,
    monthsInRole: 0,
    openClaims: 0,
    realBudgetPct: 100,
    traits,
    perceivedTraits: obscureTraits(traits),
    audited: false,
    tags: computeTraitTags(traits),
  };
}

export function getSecretaryManagementScore(sec: Secretary): number {
  const base =
    sec.traits.capacidad * 0.4 +
    sec.traits.velocidad * 0.25 +
    sec.traits.conexiones * 0.2 +
    sec.traits.resiliencia * 0.15;
  return Math.round(clamp((base * sec.realBudgetPct) / 100, 15, 99));
}

export function generateMonthClaims(
  barrios: Barrio[],
  count: number,
  existingTemplates: string[] = [],
  monthIndex = 0
): Claim[] {
  const isWinter = monthIndex >= 4 && monthIndex <= 7; // may-ago
  const isSummer = monthIndex === 11 || monthIndex <= 2; // dic-mar
  const eligible = CLAIM_TEMPLATES.filter((t) => {
    if (t.followUpOnly || t.isQuarterlyDecision) return false;
    if (t.season === 'invierno' && !isWinter) return false;
    if (t.season === 'verano' && !isSummer) return false;
    return true;
  });
  const pool = [...eligible].sort(() => Math.random() - 0.5);
  const picked = pool.filter((t) => !existingTemplates.includes(t.id)).slice(0, count);
  while (picked.length < count) {
    picked.push(randomFrom(eligible));
  }
  return picked.map((tpl) => {
    const barrio = randomFrom(barrios);
    const jitterX = (Math.random() - 0.5) * barrio.radius * 0.65;
    const jitterY = (Math.random() - 0.5) * barrio.radius * 0.65;
    return {
      id: uid('clm'),
      templateId: tpl.id,
      title: tpl.title,
      barrioId: barrio.id,
      barrioName: barrio.name,
      area: tpl.area,
      urgency: 'reciente',
      isEmergency: false,
      isQuarterlyDecision: tpl.isQuarterlyDecision,
      isStoryArc: tpl.isStoryArc,
      debate: tpl.debate,
      daysOpen: 0,
      x: Math.round(barrio.x + jitterX),
      y: Math.round(barrio.y + jitterY),
      summary: tpl.summary,
      detail: tpl.detail,
      streetHint: `${tpl.streetHint} · ${barrio.name}`,
      icon: tpl.icon,
      options: tpl.buildOptions(barrio.name),
    };
  });
}

function buildCouncil(originId: PoliticalOriginId, barrios: Barrio[]): CouncilMember[] {
  const seats = ORIGIN_MAP[originId].councilSeats;
  const members: CouncilMember[] = [];
  const pushBlock = (
    block: CouncilMember['block'],
    n: number,
    loyaltyBase: number
  ) => {
    for (let i = 0; i < n; i++) {
      const b = barrios[(members.length) % barrios.length];
      members.push({
        id: uid('con'),
        name: randomName(),
        avatarId: (members.length * 3 + i) % 18,
        block,
        loyalty: clamp(Math.round(loyaltyBase + (Math.random() - 0.5) * 16), 8, 95),
        barrioId: b.id,
        barrioName: b.name,
      });
    }
  };
  pushBlock('oficialismo', seats.oficialismo, 80);
  pushBlock('aliados', seats.aliados, 60);
  pushBlock('vecinalistas', seats.vecinalistas, 46);
  pushBlock('oposicion', seats.oposicion, 20);
  return members;
}

export function calcCouncilVotes(
  state: GameState,
  difficulty = 0
): { yes: number; no: number; votingYesIds: string[] } {
  const votingYesIds: string[] = [];
  const threshold = 52 + difficulty * 7 - (state.control - 50) * 0.28;
  for (const c of state.council) {
    const blockBonus =
      c.block === 'oficialismo'
        ? 16
        : c.block === 'aliados'
          ? 5
          : c.block === 'vecinalistas'
            ? 0
            : -12;
    if (c.loyalty + blockBonus >= threshold) {
      votingYesIds.push(c.id);
    }
  }
  return {
    yes: votingYesIds.length,
    no: state.council.length - votingYesIds.length,
    votingYesIds,
  };
}

export function calcOverallRoadStats(barrios: Barrio[]) {
  const n = barrios.length || 1;
  const good = Math.round(barrios.reduce((s, b) => s + b.goodRoadPct, 0) / n);
  const cracked = Math.round(barrios.reduce((s, b) => s + b.crackedRoadPct, 0) / n);
  const broken = Math.max(0, 100 - good - cracked);
  return { good, cracked, broken };
}

export function calcCityAverageApproval(barrios: Barrio[]): number {
  const totalPop = barrios.reduce((s, b) => s + b.population, 0) || 1;
  return barrios.reduce((s, b) => s + b.approval * b.population, 0) / totalPop;
}

export function calcCabinetPoliticalWeight(cabinet: Secretary[]): number {
  if (!cabinet.length) return 50;
  const avg =
    cabinet.reduce(
      (s, sec) => s + sec.traits.conexiones * 0.5 + sec.traits.lealtad * 0.35 + sec.traits.carisma * 0.15,
      0
    ) / cabinet.length;
  return Math.round(clamp(avg, 15, 95));
}

export function createNewGame(params: {
  playerName: string;
  playerAvatarId: number;
  originId: PoliticalOriginId;
  mode: GovernmentMode;
  delegatedZone?: 'Centro' | 'Norte' | 'Sur' | 'Oeste';
  mandateYears: MandateLengthYears;
  selectedPromises: string[];
}): GameState {
  const origin = ORIGIN_MAP[params.originId];
  const barrios = INITIAL_BARRIOS.map((b) => ({
    ...b,
    approval: clamp(b.approval + origin.approvalMod, 20, 85),
  }));
  const initialCash = Math.round(2800 * origin.cashMult);
  const council = buildCouncil(params.originId, barrios);
  const cabinet: Secretary[] = CABINET_AREAS.map((area, idx) =>
    createSecretaryCandidate(area, params.originId, idx * 2)
  );
  const referentes: Referente[] = barrios.map((b, i) => ({
    id: uid('ref'),
    name: randomName(),
    avatarId: (i * 5 + 2) % 18,
    barrioId: b.id,
    barrioName: b.name,
    loyalty: clamp(46 + (params.originId === 'peronista' ? 8 : params.originId === 'izquierda' ? 10 : 0) + (i % 4) * 4, 25, 80),
    mobilizes: false,
  }));
  referentes.forEach((r) => {
    r.mobilizes = r.loyalty >= 70;
  });

  const env: EnvironmentActor[] = [
    { id: 'gabinete', role: 'Jefatura de Gabinete', name: 'Martín Ríos', avatarId: 2, relation: 55, lastMemory: 'Arrancando juntos la gestión en General Pico.' },
    { id: 'vecinales', role: 'Comisiones Vecinales de Pico', name: 'Natalia Peralta', avatarId: 7, relation: 5, lastMemory: 'Expectantes por las primeras cuadrillas en los barrios.' },
    { id: 'sindicato', role: `Sindicato Municipal (${CITY_INFO.unionName})`, name: 'Lorena Álvarez', avatarId: 11, relation: params.originId === 'libertario' ? -20 : 5, lastMemory: 'Pidieron mesa de diálogo por paritarias e indumentaria.' },
    { id: 'camara', role: 'CICAR y Corpico', name: 'Martín Godoy', avatarId: 4, relation: params.originId === 'republicano' ? 25 : 5, lastMemory: 'Atentos a la carga impositiva y al Parque Industrial.' },
    { id: 'periodista', role: 'Periodista de El Farol de Pico', name: 'Rubén Luna', avatarId: 9, relation: 0, lastMemory: 'Siguiendo de cerca el arranque del mandato.' },
    { id: 'oposicion', role: 'Líder de la Oposición', name: 'Rubén Silva', avatarId: 14, relation: -45, lastMemory: 'Prometió un control férreo desde el Concejo Deliberante.' },
  ];

  const initialClaims = generateMonthClaims(barrios, 4);
  initialClaims.forEach((c) => {
    const sec = cabinet.find((s) => s.area === c.area);
    if (sec) sec.openClaims += 1;
  });

  const control = clamp(50 + origin.controlMod, 22, 85);
  const approval = clamp(Math.round(calcCityAverageApproval(barrios) * 10) / 10, 30, 80);

  return {
    id: uid('save'),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    playerName: params.playerName.trim() || 'Intendente',
    playerAvatarId: params.playerAvatarId,
    originId: params.originId,
    mode: params.mode,
    delegatedZone: params.delegatedZone,
    mandateYears: params.mandateYears,
    mandateNumber: 1,
    selectedPromises: params.selectedPromises,
    brokenCleanPromise: false,
    promisesCompletedOnce: {},

    year: 2027,
    monthIndex: 0,
    day: 1,
    totalMonthsElapsed: 0,
    maxMonths: params.mandateYears * 12,

    approval,
    cash: initialCash,
    initialCash,
    control,

    lowApprovalStreak: 0,
    redCashStreak: 0,

    inflationMonthly: 0.02,
    tsgRatePct: 100,
    tsgDelayPct: 0,
    collectionRate: 0.67,
    baseTsgMonthly: 1220,
    coparticipacionMonthly: 2540,
    transferenciasMonthly: 420,
    extraOrdinanceRevenue: 0,
    fixedMonthlyExpense: 0,
    approvedOrdinanceIds: [],
    pavedBarrioIds: [],
    scheduledEvents: [],
    seenTips: [],
    secretariatBudgets: {
      obras: 1060,
      hacienda: 640,
      seguridad: 710,
      social: 820,
      salud: 940,
    },
    debtBalance: 0,
    debtQuotaMonthly: 0,
    debtMonthsLeft: 0,
    monthDecisionsCash: 0,
    monthDecidedCount: 0,
    monthTeamResolvedCount: 0,
    monthDecidedTitles: [],
    monthTeamTitles: [],
    monthInauguratedCount: 0,
    totalInauguratedWorks: 0,
    emergenciesSurvived: 0,
    resolvedClaimsTotal: 0,
    expiredClaimsCount: 0,
    scandalsCount: 0,
    goalsCompletedCount: 0,
    skippedDebate: false,
    initialApproval: approval,
    initialControl: control,
    mandate2Projects: [],

    threat: {
      name: 'El relleno sanitario se llena',
      shortLabel: 'Relleno',
      level: 25,
      deadlineMonth: Math.min(34, params.mandateYears * 12 - 4),
    },

    barrios,
    claims: initialClaims,
    works: [],
    provinceRequests: [],
    inspections: [],
    ordinances: [],
    council,
    referentes,
    favors: [],
    oppositionStrength: origin.oppositionStrengthStart,
    unionMood: params.originId === 'libertario' ? 42 : 62,
    cabinet,
    cabinetMeetingCooldown: 0,
    cabinetTraitsAdjusted: false,
    environment: env,
    ledger: [
      {
        id: uid('led'),
        dateLabel: '1 ene 2027',
        month: 0,
        category: 'ingreso',
        concept: 'Saldo inicial al asumir la intendencia',
        amount: initialCash,
      },
    ],
    achievements: INITIAL_ACHIEVEMENTS.map((a) => ({ ...a })),
    goals: QUARTERLY_GOALS.map((g) => ({ ...g })),
    currentGoalIndex: 0,

    lastNewspaper: null,
    pendingRadio: null,
    pendingElection: null,
    gameOver: null,
    radioTriggeredMonths: [],
    midtermDone: false,
    hadEmergencyThisMonth: false,
    activeBarrioFocusId: 'centro',

    currency: 'ARS',
    tutorialCompleted: false,
    score: 0,
  };
}

function addLedger(
  state: GameState,
  category: LedgerEntry['category'],
  concept: string,
  amount: number,
  actor?: string
): LedgerEntry[] {
  const entry: LedgerEntry = {
    id: uid('led'),
    dateLabel: formatDateShort(state.day, state.monthIndex, state.year),
    month: state.totalMonthsElapsed,
    category,
    concept,
    amount: Math.round(amount),
    actor,
  };
  return [entry, ...state.ledger].slice(0, 120);
}

function updateActorRelation(
  env: EnvironmentActor[],
  id: EnvironmentActor['id'],
  delta: number,
  memory?: string
): EnvironmentActor[] {
  return env.map((a) =>
    a.id === id
      ? {
          ...a,
          relation: clamp(a.relation + delta, -100, 100),
          lastMemory: memory || a.lastMemory,
        }
      : a
  );
}

function applyBarrioMetricEffects(b: Barrio, fx?: NonNullable<ClaimOption['metricEffects']> | Partial<Barrio>): Barrio {
  const next = { ...b };
  if (!fx) return next;
  if ('goodRoadPct' in fx && fx.goodRoadPct) {
    next.goodRoadPct = clamp(next.goodRoadPct + fx.goodRoadPct, 10, 98);
  }
  if ('brokenRoadPct' in fx && fx.brokenRoadPct) {
    next.brokenRoadPct = clamp(next.brokenRoadPct + fx.brokenRoadPct, 0, 60);
  }
  if ('crackedRoadPct' in fx && fx.crackedRoadPct) {
    next.crackedRoadPct = clamp(next.crackedRoadPct + fx.crackedRoadPct, 0, 60);
  }
  // Normalizar suma de calles
  const sum = next.goodRoadPct + next.brokenRoadPct;
  if (sum > 100) next.goodRoadPct = 100 - next.brokenRoadPct;
  next.crackedRoadPct = Math.max(0, 100 - next.goodRoadPct - next.brokenRoadPct);

  if ('lightingPct' in fx && fx.lightingPct) next.lightingPct = clamp(next.lightingPct + fx.lightingPct, 10, 100);
  if ('security' in fx && fx.security) next.security = clamp(next.security + fx.security, 10, 100);
  if ('cameras' in fx && fx.cameras) next.cameras = clamp(next.cameras + fx.cameras, 0, 100);
  if ('health' in fx && fx.health) next.health = clamp(next.health + fx.health, 10, 100);
  if ('education' in fx && fx.education) next.education = clamp(next.education + fx.education, 10, 100);
  if ('services' in fx && fx.services) next.services = clamp(next.services + fx.services, 10, 100);
  if ('floodRisk' in fx && fx.floodRisk) next.floodRisk = clamp(next.floodRisk + fx.floodRisk, 5, 95);
  if ('traffic' in fx && fx.traffic) next.traffic = clamp(next.traffic + fx.traffic, 5, 95);
  if ('dumps' in fx && fx.dumps) next.dumps = Math.max(0, next.dumps + fx.dumps);
  if ('approval' in fx && fx.approval) next.approval = clamp(next.approval + fx.approval, 5, 98);
  return next;
}

export function advanceDaysInMonth(state: GameState, daysToAdvance: number): GameState {
  const newDay = Math.min(30, state.day + daysToAdvance);
  let next: GameState = {
    ...state,
    day: newDay,
    cabinetMeetingCooldown: Math.max(0, state.cabinetMeetingCooldown - daysToAdvance),
  };

  // Avanzar obras en curso
  next.works = next.works.map((w) => {
    if (w.status !== 'en_curso') return w;
    const left = Math.max(0, w.daysLeft - daysToAdvance);
    return left === 0 ? { ...w, daysLeft: 0, status: 'lista_inaugurar' } : { ...w, daysLeft: left };
  });

  // Avanzar operativos de inspección
  const completedInspections: ActiveInspection[] = [];
  next.inspections = next.inspections.filter((op) => {
    const left = op.daysLeft - daysToAdvance;
    if (left <= 0) {
      completedInspections.push(op);
      return false;
    }
    op.daysLeft = left;
    return true;
  });
  for (const op of completedInspections) {
    next.cash += op.revenue;
    next.ledger = addLedger(next, 'ingreso', `Multas operativo: ${op.name} (${op.barrioName})`, op.revenue);
  }

  // Avanzar pedidos a Provincia/Nación
  const origin = ORIGIN_MAP[next.originId];
  const baseProb = origin.provinceAffinity === 'aliado' ? 0.68 : origin.provinceAffinity === 'neutral' ? 0.45 : 0.28;
  next.provinceRequests = next.provinceRequests.map((req) => {
    if (req.status === 'en_tramite') {
      const left = req.daysLeft - daysToAdvance;
      if (left <= 0) {
        const def = PROVINCE_REQUESTS.find((d) => d.id === req.defId);
        const approved = Math.random() < baseProb + next.control * 0.002;
        if (approved && def) {
          return { ...req, status: 'en_obra', daysLeft: def.buildDays };
        }
        return { ...req, status: 'rechazado', daysLeft: 0 };
      }
      return { ...req, daysLeft: left };
    }
    if (req.status === 'en_obra') {
      const left = req.daysLeft - daysToAdvance;
      if (left <= 0) {
        return { ...req, status: 'aprobado_inaugurar', daysLeft: 0 };
      }
      return { ...req, daysLeft: left };
    }
    return req;
  });

  // Avanzar ordenanzas en el Concejo
  next.ordinances = next.ordinances.map((ord) => {
    if (ord.status !== 'en_tramite') return ord;
    const left = ord.daysLeft - daysToAdvance;
    if (left <= 0) {
      const def = ORDINANCES.find((d) => d.id === ord.defId);
      const vote = calcCouncilVotes(next, def?.baseVoteDifficulty || 0);
      const approved = vote.yes >= CITY_INFO.councilMajority;
      if (approved && def) {
        next.approvedOrdinanceIds = Array.from(new Set([...next.approvedOrdinanceIds, def.id]));
        next.extraOrdinanceRevenue += def.monthlyRevenue;
        next.approval = clamp(next.approval + def.approvalDelta, 5, 98);
        if (def.controlDelta) next.control = clamp(next.control + def.controlDelta, 5, 98);
        if (def.oneTimeCash) {
          next.cash += def.oneTimeCash;
          next.ledger = addLedger(next, def.oneTimeCash >= 0 ? 'ingreso' : 'egreso', `Ordenanza: ${def.name}`, def.oneTimeCash);
        }
        if (def.loanAmount && def.loanMonthlyQuota && def.loanMonths) {
          next.cash += def.loanAmount;
          next.debtBalance += def.loanMonthlyQuota * def.loanMonths;
          next.debtQuotaMonthly = def.loanMonthlyQuota;
          next.debtMonthsLeft = def.loanMonths;
          next.ledger = addLedger(next, 'ingreso', 'Desembolso de endeudamiento aprobado', def.loanAmount);
        }
      }
      return {
        ...ord,
        daysLeft: 0,
        status: approved ? 'aprobada' : 'rechazada',
        votesFor: vote.yes,
        votesAgainst: vote.no,
      };
    }
    return { ...ord, daysLeft: left };
  });

  // Penalización diaria si hay reclamos críticos abiertos
  const criticalCount = next.claims.filter((c) => !c.resolved && (c.urgency === 'critico' || c.isEmergency)).length;
  if (criticalCount > 0) {
    next.approval = clamp(next.approval - criticalCount * 0.08 * daysToAdvance, 5, 98);
  }

  return next;
}

export function resolveClaimOption(
  state: GameState,
  claimId: string,
  optionId: string
): { next: GameState; outcome: string; sound?: ClaimOption['sound'] } {
  const claim = state.claims.find((c) => c.id === claimId);
  if (!claim) return { next: state, outcome: '' };
  const option = claim.options.find((o) => o.id === optionId);
  if (!option) return { next: state, outcome: '' };

  const isElectionYear = state.maxMonths - state.totalMonthsElapsed <= 12;
  const weight = isElectionYear ? 1.5 : 1;
  let next: GameState = {
    ...state,
    cash: state.cash - option.cost,
    monthDecisionsCash: state.monthDecisionsCash - option.cost,
    approval: clamp(state.approval + option.approvalDelta * weight, 5, 98),
    control: clamp(state.control + (option.controlDelta || 0) * weight, 5, 98),
    monthDecidedCount: state.monthDecidedCount + 1,
    resolvedClaimsTotal: (state.resolvedClaimsTotal || 0) + 1,
    monthDecidedTitles: [...state.monthDecidedTitles, `${claim.title} (${claim.barrioName})`],
    claims: state.claims.filter((c) => c.id !== claimId),
  };
  if (claim.templateId === 'escandalo_coima' || claim.templateId === 'denuncia_sobreprecios') {
    next.scandalsCount = (next.scandalsCount || 0) + 1;
  }

  if (option.cost !== 0) {
    next.ledger = addLedger(
      next,
      option.cost > 0 ? 'egreso' : 'ingreso',
      `Decreto: ${claim.title} — ${option.label}`,
      -option.cost
    );
  }

  if (claim.isEmergency && option.approvalDelta > 0) {
    next.emergenciesSurvived += 1;
  }

  // Efectos por barrio
  next.barrios = next.barrios.map((b) => {
    if (b.id !== claim.barrioId) return b;
    let updated = option.metricEffects ? applyBarrioMetricEffects(b, option.metricEffects) : { ...b };
    if (option.barrioApprovalDelta) {
      updated.approval = clamp(updated.approval + option.barrioApprovalDelta, 5, 98);
    }
    return updated;
  });

  if (option.metricEffects?.threatDelta) {
    next.threat = {
      ...next.threat,
      level: clamp(next.threat.level + option.metricEffects.threatDelta, 0, 100),
    };
  }
  if (option.metricEffects?.unionDelta) {
    next.unionMood = clamp(next.unionMood + option.metricEffects.unionDelta, 0, 100);
    next.environment = updateActorRelation(
      next.environment,
      'sindicato',
      option.metricEffects.unionDelta,
      option.metricEffects.unionDelta > 0 ? 'Buen gesto del intendente con el gremio.' : 'Malestar tras rechazo al pedido gremial.'
    );
  }
  if (option.metricEffects?.cleanBreak) {
    next.brokenCleanPromise = true;
  }

  // Gasto fijo mensual permanente
  if (option.fixedMonthlyCost) {
    next.fixedMonthlyExpense = (next.fixedMonthlyExpense || 0) + option.fixedMonthlyCost;
  }

  // Consecuencias diferidas (coimas / arcos narrativos)
  if (option.scheduleFollowUp) {
    next.scheduledEvents = [
      ...(next.scheduledEvents || []),
      {
        triggerMonth: next.totalMonthsElapsed + option.scheduleFollowUp.delayMonths,
        templateId: option.scheduleFollowUp.templateId,
        barrioId: claim.barrioId,
        note: option.scheduleFollowUp.note,
      },
    ];
  }

  // Reacción de Tu entorno según a quién escuchaste en el debate
  if (option.sidedWith) {
    next.environment = updateActorRelation(
      next.environment,
      option.sidedWith,
      14,
      `Seguiste su consejo en "${claim.title}".`
    );
    if (claim.debate) {
      const other = claim.debate.find((d) => d.actorId !== option.sidedWith);
      if (other) {
        next.environment = updateActorRelation(
          next.environment,
          other.actorId,
          -10,
          `No seguiste su consejo en "${claim.title}".`
        );
      }
    }
  }

  next = advanceDaysInMonth(next, 3);
  next = refreshOpenClaimsCounts(next);
  return { next, outcome: option.outcomeText, sound: option.sound };
}

export function delegateClaim(state: GameState, claimId: string): { next: GameState; outcome: string } {
  const claim = state.claims.find((c) => c.id === claimId);
  if (!claim) return { next: state, outcome: '' };
  const sec = state.cabinet.find((s) => s.area === claim.area) || state.cabinet[0];
  const mgmt = getSecretaryManagementScore(sec);
  const costBase = Math.max(8, Math.round((claim.options[0]?.cost || 20) * (1.2 - mgmt / 220)));
  const good = mgmt >= 52;
  const approvalDelta = good ? 1.1 : -0.4;
  const extraLeak = sec.traits.honestidad < 42 ? Math.round(costBase * 0.35) : 0;
  const totalCost = costBase + extraLeak;

  let next: GameState = {
    ...state,
    cash: state.cash - totalCost,
    monthDecisionsCash: state.monthDecisionsCash - totalCost,
    approval: clamp(state.approval + approvalDelta, 5, 98),
    monthTeamResolvedCount: state.monthTeamResolvedCount + 1,
    monthTeamTitles: [...state.monthTeamTitles, `${claim.title} (por ${sec.name})`],
    claims: state.claims.filter((c) => c.id !== claimId),
    cabinet: state.cabinet.map((s) =>
      s.id === sec.id
        ? {
            ...s,
            perceivedTraits: {
              ...s.perceivedTraits,
              capacidad: Math.round((s.perceivedTraits.capacidad + s.traits.capacidad) / 2),
              honestidad: extraLeak > 0 ? Math.max(20, s.traits.honestidad) : s.perceivedTraits.honestidad,
            },
          }
        : s
    ),
  };
  next.ledger = addLedger(
    next,
    'secretario',
    `Delegado: ${claim.title} (${claim.barrioName})`,
    -totalCost,
    sec.name
  );
  if (good) {
    next.barrios = next.barrios.map((b) =>
      b.id === claim.barrioId ? { ...b, approval: clamp(b.approval + 2.5, 5, 98) } : b
    );
  }
  next = advanceDaysInMonth(next, 4);
  next = refreshOpenClaimsCounts(next);
  const outcome = good
    ? `${sec.name} resolvió el reclamo en ${claim.barrioName} con eficacia ($${totalCost} M).`
    : `${sec.name} tardó más de la cuenta y dejó quejas en ${claim.barrioName} ($${totalCost} M).`;
  return { next, outcome };
}

export function snoozeClaim(state: GameState, claimId: string): GameState {
  const claim = state.claims.find((c) => c.id === claimId);
  if (!claim || claim.snoozed) return state;
  const isElectionYear = state.maxMonths - state.totalMonthsElapsed <= 12;
  const w = isElectionYear ? 1.5 : 1;
  const apHit = claim.area === 'social' ? 0 : claim.isEmergency ? 2.5 * w : 0.9 * w;
  const coHit = claim.area === 'social' || claim.area === 'hacienda' ? 2 * w : 0;
  let next: GameState = {
    ...state,
    approval: clamp(state.approval - apHit, 5, 98),
    control: clamp(state.control - coHit, 5, 98),
    monthDecidedCount: state.monthDecidedCount + 1,
    claims: state.claims.map((c) =>
      c.id === claimId
        ? {
            ...c,
            snoozed: true,
            urgency: c.isEmergency ? 'emergencia' : 'amarillo',
            daysOpen: Math.max(c.daysOpen, 3),
          }
        : c
    ),
  };
  next = advanceDaysInMonth(next, 3);
  return next;
}

function refreshOpenClaimsCounts(state: GameState): GameState {
  const counts: Record<CabinetArea, number> = { obras: 0, hacienda: 0, seguridad: 0, social: 0, salud: 0 };
  for (const c of state.claims) {
    if (!c.resolved) counts[c.area] = (counts[c.area] || 0) + 1;
  }
  return {
    ...state,
    cabinet: state.cabinet.map((s) => ({ ...s, openClaims: counts[s.area] || 0 })),
  };
}

export function launchPublicWork(
  state: GameState,
  defId: string,
  barrioId: string,
  schoolName?: string,
  customCoords?: { x: number; y: number }
): { next: GameState; error?: string; blockedByCouncil?: boolean } {
  const def = PUBLIC_WORKS.find((w) => w.id === defId);
  const barrio = state.barrios.find((b) => b.id === barrioId);
  if (!def || !barrio) return { next: state, error: 'Obra o barrio inválido' };

  if (def.availableAfterMonth && state.totalMonthsElapsed < def.availableAfterMonth) {
    return { next: state, error: `Disponible a partir del mes ${def.availableAfterMonth + 1}.` };
  }
  // Traba del Concejo Deliberante para obras grandes sin mayoría (7/12)
  if (def.cost >= 160) {
    const votes = calcCouncilVotes(state, 0);
    if (votes.yes < CITY_INFO.councilMajority) {
      return {
        next: state,
        blockedByCouncil: true,
        error: `Sin mayoría en el Concejo (${votes.yes}/12, necesitás ${CITY_INFO.councilMajority}) no podés licitar obras grandes. Negociá votos en La Rosca.`,
      };
    }
  }
  if (!def.isFlagship && !def.instant) {
    const activeNormal = state.works.filter((w) => w.status === 'en_curso' && !w.isFlagship).length;
    if (activeNormal >= 4) return { next: state, error: 'Ya tenés 4 obras en curso (máximo permitido).' };
  }
  if (def.isFlagship && state.works.some((w) => w.isFlagship && w.status === 'en_curso')) {
    return { next: state, error: 'Solo podés tener 1 obra insignia en ejecución a la vez.' };
  }

  let next: GameState = {
    ...state,
    cash: state.cash - def.cost,
    monthDecisionsCash: state.monthDecisionsCash - def.cost,
  };
  next.ledger = addLedger(next, 'egreso', `Obra iniciada: ${def.name} (${barrio.name})`, -def.cost);

  if (def.instant) {
    next.barrios = next.barrios.map((b) => (b.id === barrio.id ? applyBarrioMetricEffects(b, def.barrioEffects) : b));
    next.approval = clamp(next.approval + (def.barrioEffects.approval || 0) * 0.35, 5, 98);
    next.totalInauguratedWorks += 1;
    next.monthInauguratedCount += 1;
    next.works = [
      {
        id: uid('wrk'),
        defId: def.id,
        name: def.name,
        emoji: def.emoji,
        barrioId: barrio.id,
        barrioName: barrio.name,
        schoolName,
        x: barrio.x + (Math.random() - 0.5) * 260,
        y: barrio.y + (Math.random() - 0.5) * 260,
        daysTotal: 1,
        daysLeft: 0,
        maintenanceMonthly: def.maintenanceMonthly,
        cost: def.cost,
        status: 'inaugurada',
        isFlagship: def.isFlagship,
        promiseTag: def.promiseTag,
      },
      ...next.works,
    ];
    return { next };
  }

  const order: WorkOrder = {
    id: uid('wrk'),
    defId: def.id,
    name: def.name,
    emoji: def.emoji,
    barrioId: barrio.id,
    barrioName: barrio.name,
    schoolName,
    x: customCoords ? Math.round(customCoords.x) : barrio.x + (Math.random() - 0.5) * 280,
    y: customCoords ? Math.round(customCoords.y) : barrio.y + (Math.random() - 0.5) * 280,
    daysTotal: def.days,
    daysLeft: def.days,
    maintenanceMonthly: def.maintenanceMonthly,
    cost: def.cost,
    status: 'en_curso',
    isFlagship: def.isFlagship,
    promiseTag: def.promiseTag,
  };
  next.works = [order, ...next.works];
  return { next };
}

export function inaugurateWork(state: GameState, workId: string): GameState {
  const work = state.works.find((w) => w.id === workId);
  if (!work || work.status !== 'lista_inaugurar') return state;
  const def = PUBLIC_WORKS.find((d) => d.id === work.defId);
  if (!def) return state;

  let next: GameState = {
    ...state,
    works: state.works.map((w) => (w.id === workId ? { ...w, status: 'inaugurada' } : w)),
    totalInauguratedWorks: state.totalInauguratedWorks + 1,
    monthInauguratedCount: state.monthInauguratedCount + 1,
    barrios: state.barrios.map((b) =>
      b.id === work.barrioId ? applyBarrioMetricEffects(b, def.barrioEffects) : b
    ),
    approval: clamp(state.approval + (def.barrioEffects.approval || 3) * (def.isFlagship ? 0.9 : 0.45), 5, 98),
    control: clamp(state.control + (def.isFlagship ? 6 : 1.5), 5, 98),
  };

  if (def.threatDelta) {
    next.threat = {
      ...next.threat,
      level: clamp(next.threat.level + def.threatDelta, 0, 100),
    };
  }
  if (def.id === 'parque_industrial_amp') {
    next.extraOrdinanceRevenue += 95;
  }
  if (def.id === 'asfalto' || def.id === 'repavimentacion') {
    next.pavedBarrioIds = Array.from(new Set([...(next.pavedBarrioIds || []), work.barrioId]));
  }
  if (work.promiseTag === 'insignia') next.promisesCompletedOnce['obra_insignia'] = true;
  if (work.promiseTag === 'salita') next.promisesCompletedOnce['salita_nueva'] = true;
  return next;
}

export function sendProvinceRequest(state: GameState, defId: string, barrioId: string): { next: GameState; error?: string } {
  const active = state.provinceRequests.filter((r) => r.status === 'en_tramite').length;
  if (active >= 2) return { next: state, error: 'Máximo 2 pedidos en trámite simultáneos.' };
  const def = PROVINCE_REQUESTS.find((d) => d.id === defId);
  const barrio = state.barrios.find((b) => b.id === barrioId);
  if (!def || !barrio) return { next: state, error: 'Pedido inválido' };

  const req: ProvinceRequest = {
    id: uid('req'),
    defId: def.id,
    name: def.name,
    emoji: def.emoji,
    agency: def.agency,
    barrioId: barrio.id,
    barrioName: barrio.name,
    daysLeft: def.responseDays,
    status: 'en_tramite',
    x: barrio.x + (Math.random() - 0.5) * 260,
    y: barrio.y + (Math.random() - 0.5) * 260,
    cost: def.counterpartCost,
  };
  let next: GameState = {
    ...state,
    cash: state.cash - def.counterpartCost,
    monthDecisionsCash: state.monthDecisionsCash - def.counterpartCost,
    provinceRequests: [req, ...state.provinceRequests],
  };
  next.ledger = addLedger(next, 'egreso', `Contraparte pedido a Provincia: ${def.name} (${barrio.name})`, -def.counterpartCost);
  return { next };
}

export function inaugurateProvinceRequest(state: GameState, reqId: string): GameState {
  const req = state.provinceRequests.find((r) => r.id === reqId);
  if (!req || req.status !== 'aprobado_inaugurar') return state;
  const def = PROVINCE_REQUESTS.find((d) => d.id === req.defId);
  if (!def) return state;
  return {
    ...state,
    provinceRequests: state.provinceRequests.map((r) => (r.id === reqId ? { ...r, status: 'inaugurada' } : r)),
    totalInauguratedWorks: state.totalInauguratedWorks + 1,
    monthInauguratedCount: state.monthInauguratedCount + 1,
    barrios: state.barrios.map((b) => (b.id === req.barrioId ? applyBarrioMetricEffects(b, def.barrioEffects) : b)),
    approval: clamp(state.approval + 2.2, 5, 98),
  };
}

export function launchInspection(state: GameState, defId: string, barrioId: string): { next: GameState; error?: string } {
  if (state.inspections.length >= 4) return { next: state, error: 'Los 4 inspectores están ocupados.' };
  const def = INSPECTION_OPS.find((i) => i.id === defId);
  const barrio = state.barrios.find((b) => b.id === barrioId);
  if (!def || !barrio) return { next: state, error: 'Operativo inválido' };

  const op: ActiveInspection = {
    id: uid('ins'),
    defId: def.id,
    name: def.name,
    emoji: def.emoji,
    barrioId: barrio.id,
    barrioName: barrio.name,
    daysLeft: def.days,
    revenue: def.revenue,
    x: barrio.x + (Math.random() - 0.5) * 240,
    y: barrio.y + (Math.random() - 0.5) * 240,
  };
  return {
    next: {
      ...state,
      approval: clamp(state.approval + def.approvalHit, 5, 98),
      barrios: state.barrios.map((b) => (b.id === barrio.id ? { ...b, approval: clamp(b.approval + def.approvalHit * 1.4, 5, 98) } : b)),
      inspections: [op, ...state.inspections],
    },
  };
}

export function submitOrdinance(state: GameState, defId: string): { next: GameState; error?: string } {
  const active = state.ordinances.filter((o) => o.status === 'en_tramite').length;
  if (active >= 2) return { next: state, error: 'Ya hay 2 proyectos en trámite en el Concejo.' };
  const def = ORDINANCES.find((o) => o.id === defId);
  if (!def) return { next: state, error: 'Proyecto inválido' };
  if (state.approvedOrdinanceIds.includes(def.id) && def.isRevenue) {
    return { next: state, error: 'Esta ordenanza ya está aprobada y vigente.' };
  }
  const ord: ActiveOrdinance = {
    id: uid('ord'),
    defId: def.id,
    name: def.name,
    emoji: def.emoji,
    daysLeft: def.days,
    daysTotal: def.days,
    status: 'en_tramite',
  };
  return { next: { ...state, ordinances: [ord, ...state.ordinances] } };
}

export function calcBudgetProjection(state: GameState) {
  const effectiveTsgRate = (state.tsgRatePct / 100) * (1 - state.tsgDelayPct / 100);
  const tsg = Math.round(state.baseTsgMonthly * effectiveTsgRate * (state.collectionRate / 0.67));
  const copart = Math.round(state.coparticipacionMonthly);
  const transf = Math.round(state.transferenciasMonthly * (0.65 + (state.control / 100) * 0.7));
  const extra = Math.round(state.extraOrdinanceRevenue);
  const revenues = tsg + copart + transf + extra;

  const salaries = CABINET_AREAS.reduce((s, a) => s + state.secretariatBudgets[a], 0);
  const maintenance = state.works
    .filter((w) => w.status === 'inaugurada')
    .reduce((s, w) => s + w.maintenanceMonthly, 0);
  const debtQuota = state.debtMonthsLeft > 0 ? state.debtQuotaMonthly : 0;
  const fixedExtra = Math.round(state.fixedMonthlyExpense || 0);
  const expenses = Math.round(salaries + maintenance + debtQuota + fixedExtra);
  const net = revenues - expenses;
  return { tsg, copart, transf, extra, revenues, salaries, maintenance, debtQuota, fixedExtra, expenses, net };
}

function checkAchievements(state: GameState): GameState {
  const greenBarrios = state.barrios.filter((b) => b.approval >= 60).length;
  const proj = calcBudgetProjection(state);
  let bonusPoints = 0;

  const achievements = state.achievements.map((a) => {
    if (a.unlocked) return a;
    let ok = false;
    if (a.id === 'primer_barrio' && greenBarrios >= 1) ok = true;
    if (a.id === 'medio_distrito' && greenBarrios >= 5) ok = true;
    if (a.id === 'todo_verde' && greenBarrios >= state.barrios.length) ok = true;
    if (a.id === 'mesa_limpia' && state.claims.length === 0) ok = true;
    if (a.id === 'mes_cintas' && state.monthInauguratedCount >= 2) ok = true;
    if (a.id === 'hacedor' && state.totalInauguratedWorks >= 5) ok = true;
    if (a.id === 'capitan_tormenta' && state.emergenciesSurvived >= 1 && state.approval >= 45) ok = true;
    if (a.id === 'cuentas_orden' && proj.net > 0 && state.cash >= 4000) ok = true;
    if (a.id === 'manos_limpias' && state.totalMonthsElapsed >= 12 && !state.brokenCleanPromise) ok = true;
    if (a.id === 'muy_querido' && state.approval >= 75) ok = true;
    if (a.id === 'todo_control' && state.control >= 75) ok = true;

    if (ok) {
      bonusPoints += a.points;
      return { ...a, unlocked: true, monthUnlocked: state.totalMonthsElapsed };
    }
    return a;
  });

  return { ...state, achievements, score: state.score + bonusPoints };
}

export function evaluatePromiseStatus(state: GameState, promiseId: string): boolean {
  const roads = calcOverallRoadStats(state.barrios);
  switch (promiseId) {
    case 'calles_sin_pozos':
      return roads.broken < 4;
    case 'ni_un_basural':
      return state.barrios.reduce((s, b) => s + b.dumps, 0) === 0;
    case 'luz_cuadras': {
      const avgLight = state.barrios.reduce((s, b) => s + b.lightingPct, 0) / state.barrios.length;
      return avgLight >= 95;
    }
    case 'salita_nueva':
      return state.works.some((w) => w.status === 'inaugurada' && w.promiseTag === 'salita');
    case 'plazas_barrios':
      return state.works.filter((w) => w.status === 'inaugurada' && w.promiseTag === 'plaza').length >= 2;
    case 'camaras_barrios':
      return state.works.filter((w) => w.status === 'inaugurada' && w.promiseTag === 'camaras').length >= 2;
    case 'obra_insignia':
      return state.works.some((w) => w.status === 'inaugurada' && w.promiseTag === 'insignia');
    case 'cuentas_ordenadas':
      return state.cash > state.initialCash;
    case 'gestion_limpia':
      return !state.brokenCleanPromise;
    default:
      return false;
  }
}

export function closeMonth(state: GameState): GameState {
  const prevMonthName = MONTH_NAMES[state.monthIndex];
  const prevYear = state.year;
  const prevApproval = state.approval;
  const prevControl = state.control;
  const prevCash = state.cash;

  let next: GameState = { ...state };
  const notes: string[] = [];

  // Avanzar obras/pedidos/ordenanzas los días restantes del mes
  const remainingDays = Math.max(1, 30 - next.day + 1);
  next = advanceDaysInMonth(next, remainingDays);

  // Cerrar reclamos rutinarios, escalar pendientes y VENCER reclamos >= 60 días (fiel a MuniSim)
  const remainingClaims = [...next.claims];
  const carriedClaims: Claim[] = [];
  let expiredThisMonth = 0;
  for (const c of remainingClaims) {
    const sec = next.cabinet.find((s) => s.area === c.area);
    const mgmt = sec ? getSecretaryManagementScore(sec) : 50;
    const nextDays = c.daysOpen + 30;
    if (nextDays >= 60 && !c.isEmergency) {
      expiredThisMonth += 1;
      next.expiredClaimsCount = (next.expiredClaimsCount || 0) + 1;
      next.approval = clamp(next.approval - 0.9, 5, 98);
      continue;
    }
    if (!c.isEmergency && !c.snoozed && c.urgency === 'reciente' && Math.random() < mgmt / 150) {
      const fee = 12;
      next.cash -= fee;
      next.monthTeamResolvedCount += 1;
      next.resolvedClaimsTotal = (next.resolvedClaimsTotal || 0) + 1;
      next.monthTeamTitles.push(`${c.title} (rutina)`);
      next.ledger = addLedger(next, 'secretario', `Resolución automática: ${c.title}`, -fee, sec?.name);
    } else {
      const nextUrgency = c.isEmergency
        ? 'emergencia'
        : c.urgency === 'reciente' && !c.snoozed
          ? 'amarillo'
          : 'critico';
      if (nextUrgency === 'critico') {
        next.approval = clamp(next.approval - 1.1, 5, 98);
      }
      carriedClaims.push({ ...c, urgency: nextUrgency, daysOpen: nextDays });
    }
  }
  if (expiredThisMonth > 0) {
    notes.push(`⌛ Se venció ${expiredThisMonth} reclamo(s) sin atender: −${(expiredThisMonth * 0.9).toFixed(1).replace('.', ',')} de aprobación.`);
  }
  next.claims = carriedClaims;

  // Finanzas mensuales
  const proj = calcBudgetProjection(next);
  next.cash += proj.net;
  next.ledger = addLedger(next, 'ingreso', `Recaudación mensual ${prevMonthName}`, proj.revenues);
  next.ledger = addLedger(next, 'egreso', `Sueldos y mantenimiento ${prevMonthName}`, -proj.expenses);
  if (next.debtMonthsLeft > 0) {
    next.debtMonthsLeft -= 1;
    next.debtBalance = Math.max(0, next.debtBalance - next.debtQuotaMonthly);
  }

  // Inflación mensual (~2%)
  const inf = next.inflationMonthly;
  next.coparticipacionMonthly = Math.round(next.coparticipacionMonthly * (1 + inf));
  next.baseTsgMonthly = Math.round(next.baseTsgMonthly * (1 + inf));
  next.tsgDelayPct = clamp(Math.round((next.tsgDelayPct + inf * 100) * 10) / 10, 0, 45);
  CABINET_AREAS.forEach((a) => {
    next.secretariatBudgets[a] = Math.round(next.secretariatBudgets[a] * (1 + inf));
  });

  // Amenaza estructural del mandato (Relleno sanitario / Dengue en Mandato 2)
  const hasRecyclingPlant = next.works.some((w) => w.defId === 'planta_reciclaje' && w.status === 'inaugurada');
  if (!hasRecyclingPlant && !next.threat.resolved) {
    next.threat = {
      ...next.threat,
      level: clamp(next.threat.level + 2, 0, 100),
    };
  }
  if (!next.threat.resolved && next.totalMonthsElapsed + 1 >= next.threat.deadlineMonth && next.threat.level < 40) {
    next.threat = { ...next.threat, resolved: true };
    notes.push(`🗑️ ¡Lo lograste! La amenaza "${next.threat.name}" quedó superada.`);
  }
  if (next.threat.level >= 70 && !next.threat.disastered) {
    next.threat.disastered = true;
    next.approval = clamp(next.approval - 6, 5, 98);
    notes.push(`¡Crisis crítica! ${next.threat.name} superó el nivel 70.`);
  }

  // Control político tiende al peso del gabinete
  const weight = calcCabinetPoliticalWeight(next.cabinet);
  next.control = clamp(Math.round((next.control + (weight - next.control) * 0.14) * 10) / 10, 5, 98);

  // Tendencia suave de aprobación según barrios
  const avgBarrio = calcCityAverageApproval(next.barrios);
  next.approval = clamp(Math.round((next.approval + (avgBarrio - next.approval) * 0.18) * 10) / 10, 5, 98);

  // Envejecer gabinete y decaer referentes ligeramente
  const origin = ORIGIN_MAP[next.originId];
  next.cabinet = next.cabinet.map((s) => ({ ...s, monthsInRole: s.monthsInRole + 1 }));
  next.referentes = next.referentes.map((r) => {
    const loy = clamp(Math.round(r.loyalty - 1.2 * origin.referenteDecayMult), 5, 100);
    return { ...r, loyalty: loy, mobilizes: loy >= 70 };
  });

  // Evaluar meta trimestral
  const curGoal = next.goals[next.currentGoalIndex];
  if (curGoal && !curGoal.completed && !curGoal.failed && (next.totalMonthsElapsed + 1) % 3 === 0) {
    const criticals = next.claims.filter((c) => c.urgency === 'critico').length;
    let met = false;
    if (curGoal.checkType === 'ordenar') met = next.cash >= 0 && criticals <= curGoal.targetValue;
    if (curGoal.checkType === 'obras') met = next.totalInauguratedWorks >= curGoal.targetValue;
    if (curGoal.checkType === 'aprobacion') met = next.approval >= curGoal.targetValue;
    if (curGoal.checkType === 'caja') met = next.cash >= curGoal.targetValue;
    if (curGoal.checkType === 'relleno') met = next.threat.level <= curGoal.targetValue;
    if (curGoal.checkType === 'control') met = next.control >= curGoal.targetValue;

    if (met) {
      next.goals = next.goals.map((g, i) => (i === next.currentGoalIndex ? { ...g, completed: true } : g));
      next.goalsCompletedCount = (next.goalsCompletedCount || 0) + 1;
      next.cash += curGoal.rewardAmount;
      next.ledger = addLedger(next, 'ingreso', `Fondo de Fortalecimiento: ${curGoal.title}`, curGoal.rewardAmount);
      next.score += 400;
      notes.push(`Meta trimestral cumplida: "${curGoal.title}". +$${curGoal.rewardAmount} M.`);
    } else {
      next.goals = next.goals.map((g, i) => (i === next.currentGoalIndex ? { ...g, failed: true } : g));
      notes.push(`No se alcanzó la meta trimestral "${curGoal.title}".`);
    }
    next.currentGoalIndex = Math.min(next.goals.length - 1, next.currentGoalIndex + 1);
  }

  // Avanzar calendario
  next.totalMonthsElapsed += 1;
  next.monthIndex = (next.monthIndex + 1) % 12;
  if (next.monthIndex === 0) next.year += 1;
  next.day = 1;

  // Logros
  next = checkAchievements(next);

  // Cobrabilidad dinámica según aprobación popular (55% a 78%)
  next.collectionRate = clamp(0.55 + (next.approval / 100) * 0.24, 0.52, 0.8);

  // Riesgo de sobreprecio si algún secretario tiene honestidad < 44
  const shadySec = next.cabinet.find((s) => s.traits.honestidad < 44);
  if (shadySec && Math.random() < 0.28) {
    const leak = Math.round(18 + Math.random() * 24);
    next.cash -= leak;
    next.ledger = addLedger(next, 'secretario', `Sobreprecio detectado (${shadySec.area})`, -leak, shadySec.name);
    notes.push(`⚠️ Sobreprecio de $${leak} M detectado en el área de ${shadySec.name}.`);
    if (!(next.scheduledEvents || []).some((e) => e.templateId === 'denuncia_sobreprecios')) {
      next.scheduledEvents = [
        ...(next.scheduledEvents || []),
        { triggerMonth: next.totalMonthsElapsed + 1, templateId: 'denuncia_sobreprecios', barrioId: 'centro' },
      ];
    }
  }

  // Evento positivo sorpresivo ocasional
  if (Math.random() < 0.22) {
    const pos = randomFrom(POSITIVE_EVENTS);
    next.cash += pos.cashGain;
    next.approval = clamp(next.approval + pos.approvalGain, 5, 98);
    next.ledger = addLedger(next, 'ingreso', pos.title, pos.cashGain);
    notes.push(`${pos.title}: +$${pos.cashGain} M, +${pos.approvalGain}% aprob.`);
  }

  // Generar reclamos nuevos para el nuevo mes (respetando estación del año)
  const newClaimsCount = 3 + Math.floor(Math.random() * 3);
  const newClaims = generateMonthClaims(
    next.barrios,
    newClaimsCount,
    next.claims.map((c) => c.templateId),
    next.monthIndex
  );

  // Disparar eventos diferidos programados (coimas, escalamientos, denuncias)
  const dueEvents = (next.scheduledEvents || []).filter((e) => e.triggerMonth <= next.totalMonthsElapsed);
  next.scheduledEvents = (next.scheduledEvents || []).filter((e) => e.triggerMonth > next.totalMonthsElapsed);
  const forcedClaims: Claim[] = [];
  for (const ev of dueEvents) {
    const tpl = CLAIM_TEMPLATES.find((t) => t.id === ev.templateId);
    const b = next.barrios.find((x) => x.id === ev.barrioId) || next.barrios[0];
    if (!tpl) continue;
    forcedClaims.push({
      id: uid('arc'),
      templateId: tpl.id,
      title: tpl.title,
      barrioId: b.id,
      barrioName: b.name,
      area: tpl.area,
      urgency: 'critico',
      isStoryArc: tpl.isStoryArc,
      debate: tpl.debate,
      daysOpen: 0,
      x: b.x + (Math.random() - 0.5) * 180,
      y: b.y + (Math.random() - 0.5) * 180,
      summary: tpl.summary,
      detail: tpl.detail,
      streetHint: `${tpl.streetHint} · ${b.name}`,
      icon: tpl.icon,
      options: tpl.buildOptions(b.name),
    });
    notes.push(`⚠️ Escaló: ${tpl.title} (${b.name}).`);
    if (tpl.id === 'escandalo_coima' || tpl.id === 'denuncia_sobreprecios') {
      const ref = next.referentes.find((r) => r.barrioId === b.id) || next.referentes[0];
      const host = next.environment.find((e) => e.id === 'periodista')?.name || 'Rubén Luna';
      next.pendingRadio = buildRadioInterview(next.totalMonthsElapsed, tpl.title, b.name, ref.name, host);
    }
  }

  // Cobro de favor pendiente ("Te debo una" después de 3+ meses)
  const dueFavorIdx = next.favors.findIndex((f) => !f.paid && next.totalMonthsElapsed - f.monthCreated >= 3);
  if (dueFavorIdx >= 0) {
    const fav = next.favors[dueFavorIdx];
    const tpl = CLAIM_TEMPLATES.find((t) => t.id === 'cobro_favor');
    if (tpl) {
      next.favors = next.favors.map((f, i) => (i === dueFavorIdx ? { ...f, paid: true } : f));
      forcedClaims.push({
        id: uid('favc'),
        templateId: tpl.id,
        title: tpl.title,
        barrioId: 'centro',
        barrioName: 'Centro',
        area: tpl.area,
        urgency: 'amarillo',
        debate: tpl.debate,
        daysOpen: 0,
        x: -115,
        y: 90,
        summary: `${fav.to} vino a cobrar "${fav.description}": quiere el mantenimiento de semáforos para un amigo.`,
        detail: tpl.detail,
        streetHint: 'Concejo Deliberante / Despacho',
        icon: tpl.icon,
        options: tpl.buildOptions('Centro'),
      });
      notes.push(`🤝 ${fav.to} vino a cobrar un favor pendiente.`);
    }
  }

  // Paro municipal por recortes si SOEM Pico está muy enojado
  if (next.unionMood < 38 && !next.claims.some((c) => c.templateId === 'paro_recortes')) {
    const tpl = CLAIM_TEMPLATES.find((t) => t.id === 'paro_recortes');
    if (tpl) {
      forcedClaims.push({
        id: uid('paro'),
        templateId: tpl.id,
        title: tpl.title,
        barrioId: 'centro',
        barrioName: 'Centro',
        area: tpl.area,
        urgency: 'critico',
        debate: tpl.debate,
        daysOpen: 0,
        x: -35,
        y: 33,
        summary: tpl.summary,
        detail: tpl.detail,
        streetHint: tpl.streetHint,
        icon: tpl.icon,
        options: tpl.buildOptions('Centro'),
      });
      notes.push(`🪧 ¡Paro municipal! ${CITY_INFO.unionName} lanzó medidas de fuerza.`);
    }
  }

  // Año Electoral (últimos 12 meses) + Encuestas (últimos 6 meses) + Debate Final (último mes)
  const monthsRemaining = next.maxMonths - next.totalMonthsElapsed;
  if (monthsRemaining === 12) {
    notes.push('📅 Arranca el Año Electoral: todo lo que hacés pesa más (×1,5) y la oposición se endurece.');
    const unfulfilled = next.selectedPromises.filter((id) => !evaluatePromiseStatus(next, id)).length;
    if (unfulfilled > 0) notes.push(`📣 Falta 1 año para votar y te quedan ${unfulfilled} promesa(s) por cumplir.`);
  }
  if (monthsRemaining <= 6 && monthsRemaining > 0) {
    const fulfilled = next.selectedPromises.filter((id) => evaluatePromiseStatus(next, id)).length;
    const poll = clamp(Math.round(next.approval * 0.6 + next.control * 0.25 + fulfilled * 2.5), 15, 85);
    notes.push(`📊 Encuesta de campaña (faltan ${monthsRemaining} meses): ${poll}% vos, ${100 - poll}% oposición.`);
    notes.push(`📣 Promesas cumplidas: ${fulfilled} de ${next.selectedPromises.length}.`);
  }
  if (monthsRemaining === 1 && !next.pendingRadio) {
    const host = next.environment.find((e) => e.id === 'periodista')?.name || 'Rubén Luna';
    next.pendingRadio = buildDebateInterview(next.totalMonthsElapsed, host);
    notes.push('🎤 ¡Llegó el Debate de Candidatos EN VIVO por Canal Pampeano!');
  }

  // Decisión del Trimestre (cada 3 meses)
  if (next.totalMonthsElapsed > 0 && next.totalMonthsElapsed % 3 === 0) {
    const qTpl = CLAIM_TEMPLATES.find((t) => t.isQuarterlyDecision);
    if (qTpl) {
      forcedClaims.push({
        id: uid('qdec'),
        templateId: qTpl.id,
        title: qTpl.title,
        barrioId: 'centro',
        barrioName: 'Centro',
        area: qTpl.area,
        urgency: 'amarillo',
        isQuarterlyDecision: true,
        debate: qTpl.debate,
        daysOpen: 0,
        x: 10,
        y: 120,
        summary: qTpl.summary,
        detail: qTpl.detail,
        streetHint: 'Palacio Municipal',
        icon: qTpl.icon,
        options: qTpl.buildOptions('General Pico'),
      });
    }
  }

  next.claims = [...forcedClaims, ...next.claims, ...newClaims].slice(0, 12);

  // Posible emergencia + entrevista de radio FM Pico 99.3
  let emergencyTitle = '';
  let emergencyBarrio = next.barrios[0];
  next.hadEmergencyThisMonth = false;
  const shouldEmergency =
    next.totalMonthsElapsed === 1 || (next.totalMonthsElapsed > 1 && Math.random() < 0.34);
  if (shouldEmergency) {
    const tpl = randomFrom(EMERGENCY_TEMPLATES);
    emergencyBarrio = randomFrom(next.barrios);
    const emgClaim: Claim = {
      id: uid('emg'),
      templateId: tpl.id,
      title: `${tpl.title}`,
      barrioId: emergencyBarrio.id,
      barrioName: emergencyBarrio.name,
      area: tpl.area,
      urgency: 'emergencia',
      isEmergency: true,
      daysOpen: 0,
      x: emergencyBarrio.x + (Math.random() - 0.5) * 200,
      y: emergencyBarrio.y + (Math.random() - 0.5) * 200,
      summary: tpl.summary,
      detail: tpl.detail,
      streetHint: `${tpl.streetHint} · ${emergencyBarrio.name}`,
      icon: tpl.icon,
      options: tpl.buildOptions(emergencyBarrio.name),
    };
    next.claims = [emgClaim, ...next.claims];
    next.hadEmergencyThisMonth = true;
    emergencyTitle = `${tpl.title} en ${emergencyBarrio.name}`;
    notes.push(`🚨 Emergencia en ${emergencyBarrio.name}: ${tpl.title}.`);

    if (!next.radioTriggeredMonths.includes(next.totalMonthsElapsed)) {
      const ref = next.referentes.find((r) => r.barrioId === emergencyBarrio.id) || next.referentes[0];
      const host = next.environment.find((e) => e.id === 'periodista')?.name || 'Rubén Luna';
      next.pendingRadio = buildRadioInterview(
        next.totalMonthsElapsed,
        emgClaim.title,
        emergencyBarrio.name,
        ref.name,
        host
      );
      next.radioTriggeredMonths = [...next.radioTriggeredMonths, next.totalMonthsElapsed];
    }
  }

  // Diario local: EL FAROL DE PICO
  const worstBarrio = [...next.barrios].sort((a, b) => a.approval - b.approval)[0];
  const greenBarriosReady = next.barrios.filter((b) => b.approval >= 56 && b.approval < 60).map((b) => b.name);
  const headline = emergencyTitle
    ? emergencyTitle
    : proj.net < 0
      ? `Cuentas en alerta: déficit de $${Math.abs(proj.net)} M en General Pico`
      : next.approval >= 62
        ? `Respaldo vecinal: la gestión supera el ${Math.round(next.approval)}%`
        : `Malestar en ${worstBarrio.name}: reclamos por calles y servicios`;
  const journalist = next.environment.find((e) => e.id === 'periodista')?.name || 'Rubén Luna';

  const edition: NewspaperEdition = {
    month: next.totalMonthsElapsed,
    year: prevYear,
    monthName: prevMonthName,
    headline,
    subheadline: emergencyTitle
      ? `Vecinos y cuadrillas esperan definiciones rápidas del Ejecutivo municipal en ${emergencyBarrio.name}.`
      : `Balance de ${prevMonthName}: se recaudaron $${proj.revenues} M frente a gastos por $${proj.expenses} M. El tablero marca ${next.claims.length} reclamos abiertos.`,
    author: journalist,
    bullets: [
      `Aprobación distrital: ${next.approval.toFixed(1).replace('.', ',')}% (${(next.approval - prevApproval) >= 0 ? '+' : ''}${(next.approval - prevApproval).toFixed(1).replace('.', ',')})`,
      `Obras activas: ${next.works.filter((w) => w.status === 'en_curso').length} · Inauguradas: ${next.totalInauguratedWorks}`,
      `Relleno Sanitario: nivel ${next.threat.level}/100 · Inflación mensual: 2,0%`,
    ],
    approvalDelta: Math.round((next.approval - prevApproval) * 10) / 10,
    controlDelta: Math.round((next.control - prevControl) * 10) / 10,
    cashDelta: Math.round(next.cash - prevCash),
    revenues: proj.revenues,
    expenses: proj.expenses,
    salaries: proj.salaries,
    maintenance: proj.maintenance,
    decisionsNet: Math.round(next.monthDecisionsCash),
    decidedCount: next.monthDecidedCount,
    teamResolvedCount: next.monthTeamResolvedCount,
    deficit: proj.net < 0,
    notes,
    decidedTitles: next.monthDecidedTitles.slice(0, 8),
    teamTitles: next.monthTeamTitles.slice(0, 8),
    greenBarriosReady,
  };
  next.lastNewspaper = edition;

  // Resetear contadores mensuales
  next.monthDecisionsCash = 0;
  next.monthDecidedCount = 0;
  next.monthTeamResolvedCount = 0;
  next.monthDecidedTitles = [];
  next.monthTeamTitles = [];
  next.monthInauguratedCount = 0;
  next = refreshOpenClaimsCounts(next);

  // Chequear 4 condiciones de derrota anticipada
  next.lowApprovalStreak = next.approval < 15 ? next.lowApprovalStreak + 1 : 0;
  next.redCashStreak = next.cash < 0 ? next.redCashStreak + 1 : 0;

  let gameOver: GameOverState | null = null;
  if (next.lowApprovalStreak >= 2) {
    gameOver = {
      reason: 'revuelta',
      title: 'Revuelta popular',
      description: 'Tu aprobación cayó por debajo del 15 % durante dos meses seguidos. Los vecinos tomaron la Plaza San Martín pidiendo tu renuncia.',
      finalApproval: next.approval,
      finalControl: next.control,
      finalCash: next.cash,
      score: next.score,
    };
  } else if (next.debtBalance > next.initialCash * 0.5) {
    gameOver = {
      reason: 'quiebra',
      title: 'Quiebra del municipio',
      description: 'La deuda superó el 50 % de la caja inicial. No hubo forma de cubrir los vencimientos.',
      finalApproval: next.approval,
      finalControl: next.control,
      finalCash: next.cash,
      score: next.score,
    };
  } else if (next.redCashStreak >= 3) {
    gameOver = {
      reason: 'intervencion',
      title: 'Intervención provincial',
      description: 'Tres meses seguidos con la caja en rojo. El Gobierno de La Pampa intervino las cuentas municipales.',
      finalApproval: next.approval,
      finalControl: next.control,
      finalCash: next.cash,
      score: next.score,
    };
  } else if (next.control < 10) {
    gameOver = {
      reason: 'destitucion',
      title: 'Te voltearon en el Concejo Deliberante',
      description: 'Tu control político bajó del 10 % y el Concejo aprobó tu suspensión en sesión extraordinaria.',
      finalApproval: next.approval,
      finalControl: next.control,
      finalCash: next.cash,
      score: next.score,
    };
  }
  if (gameOver) {
    next.gameOver = gameOver;
    return next;
  }

  // Chequear Elecciones Legislativas (mitad de mandato)
  const midtermMonth = Math.floor(next.maxMonths / 2);
  if (next.totalMonthsElapsed === midtermMonth && !next.midtermDone) {
    next.midtermDone = true;
    const votePct = clamp(
      Math.round(next.approval * 0.6 + next.control * 0.3 + (next.cash >= 0 ? 6 : -6)),
      12,
      82
    );
    const total = CITY_INFO.councilTotal;
    const prevOwnSeats = next.council.filter((c) => c.block === 'oficialismo' || c.block === 'aliados').length;
    const ofi = clamp(Math.round((votePct / 100) * 10), 2, 8);
    const ali = votePct >= 50 ? 2 : 1;
    const vec = 2;
    const opo = Math.max(1, total - ofi - ali - vec);
    const newOwnSeats = ofi + ali;
    const seatsWon = Math.max(1, Math.round((votePct / 100) * (total / 2)));
    const newCouncil = buildCouncil(next.originId, next.barrios);
    let idx = 0;
    const assign = (blk: CouncilMember['block'], cnt: number, loy: number) => {
      for (let i = 0; i < cnt && idx < newCouncil.length; i++, idx++) {
        newCouncil[idx].block = blk;
        newCouncil[idx].loyalty = clamp(Math.round(loy + (Math.random() - 0.5) * 12), 10, 95);
      }
    };
    assign('oficialismo', ofi, 80);
    assign('aliados', ali, 62);
    assign('vecinalistas', vec, 48);
    assign('oposicion', opo, 22);
    next.council = newCouncil;
    if (newOwnSeats >= CITY_INFO.councilMajority) {
      next.control = clamp(next.control + 5, 5, 98);
    }

    next.pendingElection = {
      type: 'legislativas',
      won: newOwnSeats >= CITY_INFO.councilMajority,
      votePct,
      opponentPct: 100 - votePct,
      approvalPart: Math.round(next.approval * 0.5),
      controlPart: Math.round(next.control * 0.3),
      cashPart: next.cash >= 0 ? 20 : 0,
      seatsWon,
      prevOwnSeats,
      newOwnSeats,
      newCouncilSeats: { oficialismo: ofi, aliados: ali, vecinalistas: vec, oposicion: opo },
      mandateNumber: next.mandateNumber,
    };
  }

  // Chequear Elección General (final del mandato)
  if (next.totalMonthsElapsed >= next.maxMonths) {
    const approvalPart = next.approval * 0.5;
    const controlPart = next.control * 0.3;
    const cashHealth = clamp((next.cash / Math.max(500, next.initialCash)) * 100, 0, 100);
    const cashPart = cashHealth * 0.2;
    const promisesFulfilled = next.selectedPromises.filter((id) => evaluatePromiseStatus(next, id)).length;
    const difficultyPenalty = (next.mandateNumber - 1) * 4 + (next.skippedDebate ? 4 : 0);
    const votePct = clamp(
      Math.round(approvalPart + controlPart + cashPart + promisesFulfilled * 2.2 - difficultyPenalty),
      15,
      85
    );
    const won = votePct >= 50;

    // Desglose transparente de puntaje fiel a MuniSim
    const hasLegacy = next.works.some((w) => w.isFlagship && w.status === 'inaugurada');
    const achPts = next.achievements.filter((a) => a.unlocked).reduce((s, a) => s + a.points, 0);
    const scoreBreakdown = [
      { label: `Aprobación (${Math.round(next.approval)}%)`, points: Math.round(next.approval * 40) },
      { label: `Control político (${Math.round(next.control)}%)`, points: Math.round(next.control * 20) },
      { label: 'Obras inauguradas', points: next.totalInauguratedWorks * 500 },
      ...(hasLegacy ? [{ label: 'Legado (Obra insignia)', points: 2500 }] : []),
      { label: `Reclamos resueltos (${next.resolvedClaimsTotal || 0})`, points: (next.resolvedClaimsTotal || 0) * 20 },
      { label: `Reclamos vencidos (${next.expiredClaimsCount || 0})`, points: -(next.expiredClaimsCount || 0) * 40 },
      { label: `Escándalos (${next.scandalsCount || 0})`, points: -(next.scandalsCount || 0) * 300 },
      { label: `Metas trimestrales (${next.goalsCompletedCount || 0})`, points: (next.goalsCompletedCount || 0) * 400 },
      { label: `Meses gobernados (${next.totalMonthsElapsed})`, points: next.totalMonthsElapsed * 100 },
      ...(won ? [{ label: `Reelección (${next.mandateNumber}°)`, points: 5000 }] : []),
      { label: 'Logros desbloqueados', points: achPts },
    ];
    const totalScore = scoreBreakdown.reduce((s, i) => s + i.points, 0);
    let isRecord = false;
    try {
      const prevBest = Number(localStorage.getItem('simpico_best_score_v1') || '0');
      if (totalScore > prevBest) {
        isRecord = true;
        localStorage.setItem('simpico_best_score_v1', String(totalScore));
      }
    } catch {
      // ignore
    }

    // Epílogos personalizados de los 6 personajes de Tu entorno
    const epilogues = next.environment.map((a) => {
      const pos = a.relation >= 0;
      return {
        role: a.role,
        name: a.name,
        avatarId: a.avatarId,
        positive: pos,
        text: pos
          ? `${a.name} valora el camino recorrido en General Pico y prepara la agenda para lo que viene.`
          : `${a.name} quedó muy distanciado tras los cruces del mandato: "no nos escucharon", dijo.`,
      };
    });

    const result: ElectionResult = {
      type: 'general',
      won,
      votePct,
      opponentPct: 100 - votePct,
      approvalPart: Math.round(approvalPart * 10) / 10,
      controlPart: Math.round(controlPart * 10) / 10,
      cashPart: Math.round(cashPart * 10) / 10,
      promisesFulfilled,
      totalPromises: next.selectedPromises.length,
      mandateNumber: next.mandateNumber,
      prevApproval: next.initialApproval ?? 55,
      prevControl: next.initialControl ?? 50,
      prevCash: next.initialCash,
      totalScore,
      isRecord,
      scoreBreakdown,
      epilogues,
    };
    next.pendingElection = result;
    next.score = totalScore;
    if (!won) {
      next.gameOver = {
        reason: 'derrota_electoral',
        title: 'No alcanzaste la reelección',
        description: `Con el ${votePct}% de los votos frente al ${100 - votePct}% de la oposición, los vecinos de General Pico eligieron cambiar de rumbo.`,
        finalApproval: next.approval,
        finalControl: next.control,
        finalCash: next.cash,
        score: totalScore,
      };
    }
  }

  return next;
}

export function startReelectionMandate(state: GameState, selectedProjects: string[] = []): GameState {
  return {
    ...state,
    mandateNumber: state.mandateNumber + 1,
    totalMonthsElapsed: 0,
    maxMonths: state.mandateYears * 12,
    pendingElection: null,
    midtermDone: false,
    skippedDebate: false,
    mandate2Projects: selectedProjects,
    threat: {
      name: 'Brote estructural de dengue',
      shortLabel: 'Dengue',
      level: 25,
      deadlineMonth: Math.min(34, state.mandateYears * 12 - 4),
    },
    score: state.score + 500,
  };
}
