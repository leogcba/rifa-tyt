import type { SorteoRifaView, TiradaSorteoView } from '../api/types';

export function patchTiradaAfterDraw(
  sorteo: SorteoRifaView,
  orden: number,
  draw: {
    numero: number;
    apellido: string;
    nombre: string;
    sorteadoAt: string;
    repeat: boolean;
  }
): SorteoRifaView {
  const tiradas = sorteo.tiradas.map((t) => {
    if (t.orden !== orden) return t;
    return applyDrawToTirada(t, draw);
  });
  return { ...sorteo, tiradas };
}

function applyDrawToTirada(
  t: TiradaSorteoView,
  draw: { numero: number; apellido: string; nombre: string; sorteadoAt: string; repeat: boolean }
): TiradaSorteoView {
  let sorteados = [...t.sorteados];
  if (t.ganadorNumero != null && draw.repeat) {
    sorteados = sorteados.map((s) =>
      s.numero === t.ganadorNumero && s.estado === 'ganador'
        ? { ...s, estado: 'anulado' as const }
        : s
    );
    const had = sorteados.some((s) => s.numero === t.ganadorNumero && s.estado === 'anulado');
    if (!had) {
      sorteados.push({
        numero: t.ganadorNumero,
        sorteadoAt: t.sorteadoAt ?? draw.sorteadoAt,
        estado: 'anulado',
      });
    }
  }
  sorteados.push({
    numero: draw.numero,
    sorteadoAt: draw.sorteadoAt,
    estado: 'ganador',
  });
  return {
    ...t,
    ganadorNumero: draw.numero,
    ganadorApellido: draw.apellido,
    ganadorNombre: draw.nombre,
    sorteadoAt: draw.sorteadoAt,
    sorteados,
  };
}