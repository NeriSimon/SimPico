export type PoliticalOriginId =
  | 'peronista'
  | 'libertario'
  | 'izquierda'
  | 'republicano'
  | 'radical'
  | 'independiente';

export type GovernmentMode = 'intendente' | 'delegado';

export type MandateLengthYears = 4 | 2;

export type HeatmapLayerId =
  | 'none'
  | 'seguridad'
  | 'camaras'
  | 'salud'
  | 'educacion'
  | 'servicios'
  | 'alumbrado'
  | 'calles'
  | 'inundaciones'
  | 'transito'
  | 'aprobacion';

export type BottomTabId = 'reclamos' | 'acciones' | 'obras' | 'rosca' | 'gabinete' | 'caja';

export type CabinetArea =
  | 'obras'
  | 'hacienda'
  | 'seguridad'
  | 'social'
  | 'salud';

export type ClaimUrgency = 'reciente' | 'amarillo' | 'critico' | 'emergencia';

export interface PoliticalOrigin {
  id: PoliticalOriginId;
  name: string;
  color: string;
  tagline: string;
  pros: string[];
  cons: string[];
  cashMult: number;
  approvalMod: number;
  controlMod: number;
  councilSeats: {
    oficialismo: number;
    aliados: number;
    vecinalistas: number;
    oposicion: number;
  };
  cabinetBonus: Partial<Record<keyof SecretaryTraits, number>>;
  referenteDecayMult: number;
  oppositionStrengthStart: number;
  nationParty: string;
  nationAffinity: 'aliado' | 'neutral' | 'opositor';
  provinceParty: string;
  provinceAffinity: 'aliado' | 'neutral' | 'opositor';
}

export interface CampaignPromiseDef {
  id: string;
  emoji: string;
  title: string;
  description: string;
}

export interface SecretaryTraits {
  carisma: number;
  visibilidad: number;
  honestidad: number;
  ambicion: number;
  lealtad: number;
  conexiones: number;
  capacidad: number;
  resiliencia: number;
  velocidad: number;
}

export interface Secretary {
  id: string;
  area: CabinetArea;
  name: string;
  avatarId: number;
  monthsInRole: number;
  openClaims: number;
  realBudgetPct: number; // % de recursos reales del área (base 100)
  traits: SecretaryTraits; // valores reales
  perceivedTraits: SecretaryTraits; // valores visibles con niebla de guerra
  audited: boolean;
  tags: { label: string; kind: 'pos' | 'neg' | 'ideo' }[];
}

export interface Barrio {
  id: string;
  name: string;
  shortDesc: string;
  zone: 'Centro' | 'Norte' | 'Sur' | 'Oeste';
  x: number; // metros sobre el mapa
  y: number;
  radius: number;
  population: number;
  totalBlocks: number;
  goodRoadPct: number;
  crackedRoadPct: number;
  brokenRoadPct: number;
  lightingPct: number; // % cuadras con LED/luz
  approval: number; // 0..100
  security: number;
  cameras: number;
  health: number;
  education: number;
  services: number;
  floodRisk: number; // 0..100 (mayor = más riesgo)
  traffic: number; // 0..100
  dumps: number; // basurales abiertos
  neighborQuotes: string[];
  landmarks: string[];
  osmPolyNames?: string[];
}

export interface ClaimOption {
  id: string;
  label: string;
  cost: number; // millones ARS (positivo = gasto, negativo = ingreso)
  fixedMonthlyCost?: number; // gasto fijo mensual permanente que agrega
  approvalDelta: number;
  controlDelta?: number;
  barrioApprovalDelta?: number;
  futureBonus?: string;
  sidedWith?: EnvironmentActor['id'];
  scandalRisk?: boolean;
  scheduleFollowUp?: { templateId: string; delayMonths: number; note?: string };
  metricEffects?: {
    goodRoadPct?: number;
    brokenRoadPct?: number;
    lightingPct?: number;
    security?: number;
    cameras?: number;
    health?: number;
    education?: number;
    services?: number;
    floodRisk?: number;
    traffic?: number;
    dumps?: number;
    threatDelta?: number;
    oppStrengthDelta?: number;
    unionDelta?: number;
    cleanBreak?: boolean; // rompe promesa "Una gestión limpia"
  };
  outcomeText: string;
  sound?: 'obra' | 'aplausos' | 'cash' | 'sirena' | 'click';
}

export interface Claim {
  id: string;
  templateId: string;
  title: string;
  barrioId: string;
  barrioName: string;
  area: CabinetArea;
  urgency: ClaimUrgency;
  isEmergency?: boolean;
  isQuarterlyDecision?: boolean;
  isStoryArc?: boolean;
  daysOpen: number;
  x: number;
  y: number;
  summary: string;
  detail: string;
  streetHint: string;
  icon: string;
  debate?: { actorId: EnvironmentActor['id']; quote: string }[];
  options: ClaimOption[];
  resolved?: boolean;
  snoozed?: boolean;
}

export type WorkCategory =
  | 'salud'
  | 'educacion'
  | 'calles'
  | 'agua'
  | 'plazas'
  | 'seguridad'
  | 'ambiente'
  | 'produccion';

export interface PublicWorkDef {
  id: string;
  category: WorkCategory;
  name: string;
  emoji: string;
  cost: number; // millones ARS
  days: number;
  maintenanceMonthly: number;
  isFlagship?: boolean;
  availableAfterMonth?: number;
  perBlock?: boolean;
  instant?: boolean;
  schoolPicker?: boolean;
  description: string;
  effectSummary: string;
  barrioEffects: Partial<
    Pick<
      Barrio,
      | 'approval'
      | 'goodRoadPct'
      | 'brokenRoadPct'
      | 'crackedRoadPct'
      | 'lightingPct'
      | 'security'
      | 'cameras'
      | 'health'
      | 'education'
      | 'services'
      | 'floodRisk'
      | 'traffic'
      | 'dumps'
    >
  >;
  threatDelta?: number;
  promiseTag?: 'salita' | 'plaza' | 'camaras' | 'insignia';
}

export interface WorkOrder {
  id: string;
  defId: string;
  name: string;
  emoji: string;
  barrioId: string;
  barrioName: string;
  schoolName?: string;
  x: number;
  y: number;
  daysTotal: number;
  daysLeft: number;
  maintenanceMonthly: number;
  cost: number;
  status: 'en_curso' | 'lista_inaugurar' | 'inaugurada';
  isFlagship?: boolean;
  promiseTag?: 'salita' | 'plaza' | 'camaras' | 'insignia';
}

export interface ProvinceRequestDef {
  id: string;
  name: string;
  emoji: string;
  agency: string;
  counterpartCost: number;
  responseDays: number;
  buildDays: number;
  description: string;
  barrioEffects: PublicWorkDef['barrioEffects'];
}

export interface ProvinceRequest {
  id: string;
  defId: string;
  name: string;
  emoji: string;
  agency: string;
  barrioId: string;
  barrioName: string;
  daysLeft: number;
  status: 'en_tramite' | 'en_obra' | 'aprobado_inaugurar' | 'rechazado' | 'inaugurada';
  x: number;
  y: number;
  cost: number;
}

export interface InspectionOpDef {
  id: string;
  name: string;
  emoji: string;
  revenue: number;
  approvalHit: number;
  days: number;
  description: string;
}

export interface ActiveInspection {
  id: string;
  defId: string;
  name: string;
  emoji: string;
  barrioId: string;
  barrioName: string;
  daysLeft: number;
  revenue: number;
  x: number;
  y: number;
}

export interface OrdinanceDef {
  id: string;
  name: string;
  emoji: string;
  days: number;
  monthlyRevenue: number;
  approvalDelta: number;
  controlDelta?: number;
  oneTimeCash?: number;
  loanAmount?: number;
  loanMonthlyQuota?: number;
  loanMonths?: number;
  baseVoteDifficulty: number; // -2 a +3
  description: string;
  isRevenue?: boolean;
  cleanFlag?: boolean;
}

export interface ActiveOrdinance {
  id: string;
  defId: string;
  name: string;
  emoji: string;
  daysLeft: number;
  daysTotal: number;
  status: 'en_tramite' | 'aprobada' | 'rechazada';
  votesFor?: number;
  votesAgainst?: number;
}

export interface CouncilMember {
  id: string;
  name: string;
  avatarId: number;
  block: 'oficialismo' | 'aliados' | 'vecinalistas' | 'oposicion';
  loyalty: number; // 0..100
  barrioId: string;
  barrioName: string;
  note?: string;
}

export interface Referente {
  id: string;
  name: string;
  avatarId: number;
  barrioId: string;
  barrioName: string;
  loyalty: number; // 0..100
  mobilizes: boolean;
}

export interface PoliticalFavor {
  id: string;
  to: string;
  description: string;
  monthCreated: number;
  paid: boolean;
}

export interface EnvironmentActor {
  id: 'gabinete' | 'vecinales' | 'sindicato' | 'camara' | 'periodista' | 'oposicion';
  role: string;
  name: string;
  avatarId: number;
  relation: number; // -100 a +100
  lastMemory: string;
}

export interface LedgerEntry {
  id: string;
  dateLabel: string;
  month: number;
  category: 'ingreso' | 'egreso' | 'secretario';
  concept: string;
  amount: number; // positivo ingreso, negativo egreso
  actor?: string;
}

export interface NewspaperEdition {
  month: number;
  year: number;
  monthName: string;
  headline: string;
  subheadline: string;
  author: string;
  bullets: string[];
  approvalDelta: number;
  controlDelta: number;
  cashDelta: number;
  revenues: number;
  expenses: number;
  salaries: number;
  maintenance: number;
  decisionsNet: number;
  decidedCount: number;
  teamResolvedCount: number;
  deficit: boolean;
  notes: string[];
  decidedTitles: string[];
  teamTitles: string[];
  greenBarriosReady: string[];
}

export interface RadioQuestion {
  id: string;
  prompt: string;
  speaker: string;
  isCaller?: boolean;
  options: {
    label: string;
    tone: 'honesto' | 'evasivo' | 'picante';
    factCheck?: 'works' | 'cash' | 'claims';
    replyIfTrue: string;
    replyIfFalse?: string;
    imageDeltaTrue: number;
    imageDeltaFalse?: number;
  }[];
}

export interface RadioInterview {
  id: string;
  station: string;
  show: string;
  topic: string;
  barrioName: string;
  callerName: string;
  hostName: string;
  questions: RadioQuestion[];
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  points: number;
  unlocked: boolean;
  monthUnlocked?: number;
}

export interface QuarterlyGoal {
  year: number;
  quarter: number;
  title: string;
  requirement: string;
  rewardAmount: number;
  completed?: boolean;
  failed?: boolean;
  checkType: 'ordenar' | 'bacheo' | 'aprobacion' | 'obras' | 'caja' | 'relleno' | 'control';
  targetValue: number;
}

export interface MandateThreat {
  name: string;
  shortLabel: string;
  level: number; // 0..100
  deadlineMonth: number;
  resolved?: boolean;
  disastered?: boolean;
}

export interface GameOverState {
  reason: 'revuelta' | 'quiebra' | 'intervencion' | 'destitucion' | 'derrota_electoral';
  title: string;
  description: string;
  finalApproval: number;
  finalControl: number;
  finalCash: number;
  score: number;
}

export interface ScoreBreakdownItem {
  label: string;
  points: number;
}

export interface ElectionResult {
  type: 'legislativas' | 'general';
  won: boolean;
  votePct: number;
  opponentPct: number;
  approvalPart: number;
  controlPart: number;
  cashPart: number;
  seatsWon?: number;
  prevOwnSeats?: number;
  newOwnSeats?: number;
  newCouncilSeats?: {
    oficialismo: number;
    aliados: number;
    vecinalistas: number;
    oposicion: number;
  };
  promisesFulfilled?: number;
  totalPromises?: number;
  mandateNumber: number;
  prevApproval?: number;
  prevControl?: number;
  prevCash?: number;
  totalScore?: number;
  isRecord?: boolean;
  scoreBreakdown?: ScoreBreakdownItem[];
  epilogues?: { role: string; name: string; avatarId: number; text: string; positive: boolean }[];
}

export interface MapLandmark {
  id: string;
  name: string;
  kind: 'muni' | 'concejo' | 'hospital' | 'plaza' | 'cultura' | 'coop' | 'estacion' | 'club' | 'industria' | 'laguna' | 'escuela' | 'comercio' | 'policia' | 'aero';
  x: number;
  y: number;
  color: string;
  subtitle?: string;
}

export interface GameState {
  id: string;
  createdAt: string;
  updatedAt: string;
  playerName: string;
  playerAvatarId: number;
  originId: PoliticalOriginId;
  mode: GovernmentMode;
  delegatedZone?: 'Centro' | 'Norte' | 'Sur' | 'Oeste';
  mandateYears: MandateLengthYears;
  mandateNumber: number;
  selectedPromises: string[];
  brokenCleanPromise: boolean;
  promisesCompletedOnce: Record<string, boolean>;

  // Calendario
  year: number;
  monthIndex: number; // 0..11
  day: number; // 1..30
  totalMonthsElapsed: number; // 0..48
  maxMonths: number;

  // Tres indicadores principales
  approval: number; // 0..100
  cash: number; // millones ARS
  initialCash: number;
  control: number; // 0..100

  // Contadores de derrota
  lowApprovalStreak: number; // < 15%
  redCashStreak: number; // < 0

  // Economía y finanzas
  inflationMonthly: number; // ~0.02
  tsgRatePct: number; // multiplicador porcentual sobre base (100 = base)
  tsgDelayPct: number; // atraso por inflación acumulada
  collectionRate: number; // 0..1 (ej. 0.68)
  baseTsgMonthly: number;
  coparticipacionMonthly: number;
  transferenciasMonthly: number;
  extraOrdinanceRevenue: number;
  fixedMonthlyExpense: number;
  approvedOrdinanceIds: string[];
  pavedBarrioIds: string[];
  scheduledEvents: { triggerMonth: number; templateId: string; barrioId: string; note?: string }[];
  seenTips: string[];
  secretariatBudgets: Record<CabinetArea, number>;
  debtBalance: number;
  debtQuotaMonthly: number;
  debtMonthsLeft: number;
  monthDecisionsCash: number;
  monthDecidedCount: number;
  monthTeamResolvedCount: number;
  monthDecidedTitles: string[];
  monthTeamTitles: string[];
  monthInauguratedCount: number;
  totalInauguratedWorks: number;
  emergenciesSurvived: number;
  resolvedClaimsTotal: number;
  expiredClaimsCount: number;
  scandalsCount: number;
  goalsCompletedCount: number;
  skippedDebate: boolean;
  initialApproval: number;
  initialControl: number;
  mandate2Projects: string[];

  // Amenaza del mandato
  threat: MandateThreat;

  // Entidades
  barrios: Barrio[];
  claims: Claim[];
  works: WorkOrder[];
  provinceRequests: ProvinceRequest[];
  inspections: ActiveInspection[];
  ordinances: ActiveOrdinance[];
  council: CouncilMember[];
  referentes: Referente[];
  favors: PoliticalFavor[];
  oppositionStrength: number; // 0..100
  unionMood: number; // 0..100
  cabinet: Secretary[];
  cabinetMeetingCooldown: number;
  cabinetTraitsAdjusted: boolean;
  environment: EnvironmentActor[];
  ledger: LedgerEntry[];
  achievements: Achievement[];
  goals: QuarterlyGoal[];
  currentGoalIndex: number;

  // Noticias y eventos pendientes
  lastNewspaper: NewspaperEdition | null;
  pendingRadio: RadioInterview | null;
  pendingElection: ElectionResult | null;
  gameOver: GameOverState | null;
  radioTriggeredMonths: number[];
  midtermDone: boolean;
  hadEmergencyThisMonth: boolean;
  activeBarrioFocusId: string;

  // Preferencias UI guardadas
  currency: 'ARS' | 'USD';
  tutorialCompleted: boolean;
  score: number;
}
