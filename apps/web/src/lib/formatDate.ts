/** Fecha de sorteo / rifa: siempre dd/MM/yyyy (solo informativo, sin hora). */
export function formatSorteoDate(value: string | null | undefined): string {
  if (!value?.trim()) return '—';
  const trimmed = value.trim();
  let day: number;
  let month: number;
  let year: number;

  if (trimmed.includes('T')) {
    const dt = new Date(trimmed);
    if (Number.isNaN(dt.getTime())) return '—';
    day = dt.getDate();
    month = dt.getMonth() + 1;
    year = dt.getFullYear();
  } else {
    const [y, m, d] = trimmed.slice(0, 10).split('-').map((x) => Number(x));
    if (!y || !m || !d) return '—';
    year = y;
    month = m;
    day = d;
  }

  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}

/** Convierte dd/MM/yyyy → yyyy-MM-dd (API). */
export function parseSorteoDateInput(text: string): string | null {
  const m = text.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function sorteoDateFormRules() {
  return [
    { required: true, message: 'Ingresá la fecha del sorteo' },
    {
      validator: async (_: unknown, value: string) => {
        if (!value?.trim()) return;
        if (!parseSorteoDateInput(value)) {
          throw new Error('Usá el formato dd/mm/aaaa');
        }
      },
    },
  ];
}