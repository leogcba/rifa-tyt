const KEY = 'rifa-tyt-pending-reserve-num';

export function setPendingReserveNum(num: number | null) {
  if (num == null) sessionStorage.removeItem(KEY);
  else sessionStorage.setItem(KEY, String(num));
}

export function getPendingReserveNum(): number | null {
  const raw = sessionStorage.getItem(KEY);
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : null;
}

export function clearPendingReserveNum() {
  sessionStorage.removeItem(KEY);
}