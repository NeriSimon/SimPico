export const MONTH_NAMES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export const MONTH_SHORT = [
  'ene', 'feb', 'mar', 'abr', 'may', 'jun',
  'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
];

export function formatMoney(
  millionsArs: number,
  currency: 'ARS' | 'USD' = 'ARS',
  usdRate = 1200,
  showSign = false
): string {
  const sign = showSign ? (millionsArs > 0 ? '+' : millionsArs < 0 ? '−' : '') : millionsArs < 0 ? '−' : '';
  const abs = Math.abs(millionsArs);
  if (currency === 'USD') {
    const usdMillions = (abs * 1_000_000) / Math.max(100, usdRate) / 1_000_000;
    if (usdMillions >= 1) {
      return `${sign}US$${usdMillions.toFixed(1).replace('.', ',')} M`;
    }
    return `${sign}US$${Math.round(usdMillions * 1000)} mil`;
  }
  const rounded = Math.round(abs);
  const formatted = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}$${formatted} M`;
}

export function formatPct(val: number, decimals = 1): string {
  return `${val.toFixed(decimals).replace('.', ',')}%`;
}

export function formatDateShort(day: number, monthIndex: number, year: number): string {
  return `${day} ${MONTH_SHORT[monthIndex]} ${year}`;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function capitalize(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}
