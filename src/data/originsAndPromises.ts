import {
  Achievement,
  CampaignPromiseDef,
  PoliticalOrigin,
  PoliticalOriginId,
} from '../types/game';

export const POLITICAL_ORIGINS: PoliticalOrigin[] = [
  {
    id: 'peronista',
    name: 'Peronista',
    color: '#38bdf8',
    tagline:
      'Llegás con la estructura del partido detrás: territorio, punteros y aliados en la Provincia. La caja es la de siempre.',
    pros: [
      'Conexiones y territorio en el gabinete',
      'Control político inicial',
    ],
    cons: [
      'Menos margen con los vecinos que no te votaron',
    ],
    cashMult: 1.0,
    approvalMod: -2,
    controlMod: 10,
    councilSeats: { oficialismo: 6, aliados: 2, vecinalistas: 1, oposicion: 3 },
    cabinetBonus: { conexiones: 12, lealtad: 6 },
    referenteDecayMult: 0.9,
    oppositionStrengthStart: 42,
    nationParty: 'Libertario',
    nationAffinity: 'opositor',
    provinceParty: 'Peronista',
    provinceAffinity: 'aliado',
  },
  {
    id: 'libertario',
    name: 'Libertario',
    color: '#a855f7',
    tagline:
      'Llegaste con la motosierra: achicar el Estado y bajar el gasto. La caja te lo agradece; los gremios y las organizaciones sociales, no.',
    pros: [
      'Caja inicial más grande',
      'Eficiencia y presencia en redes en el gabinete',
    ],
    cons: [
      'Oposición más fuerte desde el día uno',
      'Casi sin territorio ni control político',
    ],
    cashMult: 1.24,
    approvalMod: 0,
    controlMod: -12,
    councilSeats: { oficialismo: 3, aliados: 1, vecinalistas: 2, oposicion: 6 },
    cabinetBonus: { capacidad: 10, visibilidad: 12, conexiones: -8 },
    referenteDecayMult: 1.25,
    oppositionStrengthStart: 56,
    nationParty: 'Libertario',
    nationAffinity: 'aliado',
    provinceParty: 'Peronista',
    provinceAffinity: 'opositor',
  },
  {
    id: 'izquierda',
    name: 'Izquierda',
    color: '#ef4444',
    tagline:
      'Ganaste con los movimientos sociales y la militancia de base. Los barrios te bancan; el mercado y los medios grandes, no tanto.',
    pros: [
      'Aprobación inicial en los barrios',
      'Honestidad y territorio en el gabinete',
      'Los referentes se enfrían más despacio',
    ],
    cons: [
      'Caja inicial más chica',
      'Menos eficiencia de gestión',
    ],
    cashMult: 0.84,
    approvalMod: 5,
    controlMod: -4,
    councilSeats: { oficialismo: 3, aliados: 2, vecinalistas: 2, oposicion: 5 },
    cabinetBonus: { honestidad: 14, lealtad: 8, capacidad: -6 },
    referenteDecayMult: 0.65,
    oppositionStrengthStart: 48,
    nationParty: 'Libertario',
    nationAffinity: 'opositor',
    provinceParty: 'Peronista',
    provinceAffinity: 'neutral',
  },
  {
    id: 'republicano',
    name: 'Republicano',
    color: '#eab308',
    tagline:
      'Gestión con perfil técnico y buena relación con el sector privado. Arrancás con la caja más ordenada.',
    pros: [
      'Presupuesto inicial',
      'Eficiencia en el gabinete',
    ],
    cons: [
      'Menos peso en el Concejo Deliberante',
    ],
    cashMult: 1.16,
    approvalMod: 1,
    controlMod: -6,
    councilSeats: { oficialismo: 4, aliados: 2, vecinalistas: 1, oposicion: 5 },
    cabinetBonus: { capacidad: 12, velocidad: 6 },
    referenteDecayMult: 1.1,
    oppositionStrengthStart: 46,
    nationParty: 'Libertario',
    nationAffinity: 'neutral',
    provinceParty: 'Peronista',
    provinceAffinity: 'opositor',
  },
  {
    id: 'radical',
    name: 'Radical',
    color: '#fb7185',
    tagline:
      'Tradición institucional y equipos técnicos. Buena imagen de honestidad, menos aparato en los barrios.',
    pros: [
      'Honestidad y capacidad en el gabinete',
      'Aprobación inicial',
    ],
    cons: [
      'Menos territorio',
    ],
    cashMult: 1.0,
    approvalMod: 3,
    controlMod: 0,
    councilSeats: { oficialismo: 4, aliados: 2, vecinalistas: 2, oposicion: 4 },
    cabinetBonus: { honestidad: 10, capacidad: 8, conexiones: -5 },
    referenteDecayMult: 1.05,
    oppositionStrengthStart: 44,
    nationParty: 'Libertario',
    nationAffinity: 'neutral',
    provinceParty: 'Peronista',
    provinceAffinity: 'neutral',
  },
  {
    id: 'independiente',
    name: 'Independiente',
    color: '#22c55e',
    tagline:
      'Llegaste por fuera de los partidos grandes. Los vecinos te ven como algo nuevo; el Concejo Deliberante, como un problema.',
    pros: [
      'Aprobación inicial',
      'Carisma en el gabinete',
    ],
    cons: [
      'Control político bajo',
    ],
    cashMult: 1.02,
    approvalMod: 4,
    controlMod: -10,
    councilSeats: { oficialismo: 4, aliados: 2, vecinalistas: 2, oposicion: 4 },
    cabinetBonus: { carisma: 12, visibilidad: 8, conexiones: -6 },
    referenteDecayMult: 1.0,
    oppositionStrengthStart: 40,
    nationParty: 'Libertario',
    nationAffinity: 'opositor',
    provinceParty: 'Peronista',
    provinceAffinity: 'neutral',
  },
];

export const ORIGIN_MAP: Record<PoliticalOriginId, PoliticalOrigin> = POLITICAL_ORIGINS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<PoliticalOriginId, PoliticalOrigin>
);

export const CAMPAIGN_PROMISES: CampaignPromiseDef[] = [
  {
    id: 'calles_sin_pozos',
    emoji: '🛣️',
    title: 'Calles sin pozos',
    description: 'Llegar a la elección con menos del 4 % de las calles asfaltadas rotas.',
  },
  {
    id: 'ni_un_basural',
    emoji: '🧹',
    title: 'Ni un basural',
    description: 'Que el día de la elección no haya ni un basural en los baldíos de Pico.',
  },
  {
    id: 'luz_cuadras',
    emoji: '💡',
    title: 'Luz en todas las cuadras',
    description: 'Menos del 5 % de las cuadras a oscuras (más del 95 % con alumbrado LED) al cierre.',
  },
  {
    id: 'salita_nueva',
    emoji: '🏥',
    title: 'Una salita nueva',
    description: 'Inaugurar al menos un centro de salud (CAPS) en el mandato.',
  },
  {
    id: 'plazas_barrios',
    emoji: '🌳',
    title: 'Plazas para los barrios',
    description: 'Inaugurar al menos dos plazas o puestas en valor en el mandato.',
  },
  {
    id: 'camaras_barrios',
    emoji: '📹',
    title: 'Cámaras en los barrios',
    description: 'Inaugurar al menos dos obras de cámaras o centro de monitoreo.',
  },
  {
    id: 'obra_insignia',
    emoji: '🏛️',
    title: 'Una obra que quede',
    description: 'Terminar una obra insignia (Hospital Anexo, Planta de Reciclaje o Parque Industrial).',
  },
  {
    id: 'cuentas_ordenadas',
    emoji: '💰',
    title: 'Las cuentas ordenadas',
    description: 'Llegar a la elección con más plata en la caja que cuando asumiste.',
  },
  {
    id: 'gestion_limpia',
    emoji: '🤝',
    title: 'Una gestión limpia',
    description: 'Ni una coima, ni un contrato a dedo, ni un favor pagado con plata del municipio.',
  },
];

export const INITIAL_ACHIEVEMENTS: Achievement[] = [
  { id: 'primer_barrio', title: 'Primer barrio ganado', description: 'Alcanzá 60 % de aprobación en un barrio.', points: 200, unlocked: false },
  { id: 'medio_distrito', title: 'Medio distrito en verde', description: 'Tené 5 barrios o más arriba del 60 %.', points: 500, unlocked: false },
  { id: 'todo_verde', title: 'Todo en verde', description: 'Todos los barrios de General Pico arriba del 60 %.', points: 2000, unlocked: false },
  { id: 'mesa_limpia', title: 'Mesa limpia', description: 'Cerrá un mes sin reclamos abiertos.', points: 200, unlocked: false },
  { id: 'mes_cintas', title: 'Mes de cintas', description: 'Inaugurá 2 o más obras en el mismo mandato.', points: 500, unlocked: false },
  { id: 'hacedor', title: 'Hacedor', description: 'Inaugurá 5 obras públicas en total.', points: 500, unlocked: false },
  { id: 'capitan_tormenta', title: 'Capitán en la tormenta', description: 'Superá una emergencia sin caer debajo de 45 %.', points: 500, unlocked: false },
  { id: 'cuentas_orden', title: 'Cuentas en orden', description: 'Tené superávit mensual y caja arriba de $4.000 M.', points: 500, unlocked: false },
  { id: 'manos_limpias', title: 'Manos limpias', description: 'Completá 12 meses sin romper la gestión limpia.', points: 1000, unlocked: false },
  { id: 'muy_querido', title: 'Muy querido', description: 'Llegá al 75 % de aprobación general.', points: 1000, unlocked: false },
  { id: 'todo_control', title: 'Todo bajo control', description: 'Llegá al 75 % de control político.', points: 1000, unlocked: false },
];

export const MANDATE2_PROJECTS: CampaignPromiseDef[] = [
  { id: 'm2_urbanizar', emoji: '🏘️', title: 'Urbanizar un barrio', description: 'Asfalto, veredas, luz y agua en un barrio periférico completo.' },
  { id: 'm2_gastro', emoji: '🍽️', title: 'Polo gastronómico', description: 'Renovar el corredor céntrico y atraer turismo regional.' },
  { id: 'm2_univ', emoji: '🎓', title: 'Centro universitario municipal', description: 'Espacio de becas, residencias y aulas junto a la UNLPam.' },
  { id: 'm2_tech', emoji: '💻', title: 'Polo tecnológico piquense', description: 'Incubadora de software e innovación junto a Zona Franca.' },
  { id: 'm2_arbolado', emoji: '🌳', title: 'Arbolar 60 cuadras', description: 'Plan masivo de forestación urbana en barrios del norte y este.' },
  { id: 'm2_mercado', emoji: '🧺', title: 'Mercado municipal', description: 'Predio de productores locales y precios accesibles.' },
  { id: 'm2_cultura', emoji: '🎭', title: 'Nuevo centro cultural', description: 'Ampliación del circuito artístico y salas barriales.' },
  { id: 'm2_oficios', emoji: '🛠️', title: 'Escuela municipal de oficios', description: 'Capacitación técnica con salida laboral local.' },
  { id: 'm2_deporte', emoji: '🏟️', title: 'Complejo deportivo municipal', description: 'Pista, pileta climatizada y playones multiuso.' },
];
