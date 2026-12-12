export function normalizeSearchText(s: string) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .trim();
}

export function matchesVendidosSearch(
  query: string,
  item: { dni: string; apellido: string; nombre: string; numeros: { numero: number }[] }
) {
  const q = normalizeSearchText(query);
  if (!q) return true;
  if (normalizeSearchText(item.dni).includes(q)) return true;
  if (normalizeSearchText(item.apellido).includes(q)) return true;
  if (normalizeSearchText(item.nombre).includes(q)) return true;
  if (item.numeros.some((n) => String(n.numero).includes(q))) return true;
  return false;
}