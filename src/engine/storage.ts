import { GameState } from '../types/game';

const SAVES_KEY = 'simpico_saves_v1';
const USD_KEY = 'simpico_usd_rate_v1';

export function loadAllSaves(): GameState[] {
  try {
    const raw = localStorage.getItem(SAVES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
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
