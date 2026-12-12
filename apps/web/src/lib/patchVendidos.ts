import type { VendidoSocio } from '../api/types';

const nowIso = () => new Date().toISOString();

export function patchMarcarPagado(socios: VendidoSocio[], dni: string, numero: number): VendidoSocio[] {
  return socios.map((s) =>
    s.dni !== dni
      ? s
      : {
          ...s,
          numeros: s.numeros.map((n) =>
            n.numero === numero ? { ...n, estado: 'pagado', pagadoAt: nowIso() } : n
          ),
        }
  );
}

export function patchDeshacerPago(socios: VendidoSocio[], dni: string, numero: number): VendidoSocio[] {
  return socios.map((s) =>
    s.dni !== dni
      ? s
      : {
          ...s,
          numeros: s.numeros.map((n) =>
            n.numero === numero ? { ...n, estado: 'reservado', pagadoAt: null } : n
          ),
        }
  );
}

export function patchCancelarReserva(socios: VendidoSocio[], dni: string, numero: number): VendidoSocio[] {
  return socios
    .map((s) =>
      s.dni !== dni
        ? s
        : { ...s, numeros: s.numeros.filter((n) => n.numero !== numero) }
    )
    .filter((s) => s.numeros.length > 0);
}

export function patchManualRegistro(
  socios: VendidoSocio[],
  input: { dni: string; apellido: string; nombre: string; numeros: number[] }
): VendidoSocio[] {
  const reservadoAt = nowIso();
  const sortSocios = (list: VendidoSocio[]) =>
    [...list].sort(
      (a, b) =>
        a.apellido.localeCompare(b.apellido, 'es') ||
        a.nombre.localeCompare(b.nombre, 'es') ||
        a.dni.localeCompare(b.dni)
    );

  const existing = socios.find((s) => s.dni === input.dni);
  if (existing) {
    return sortSocios(
      socios.map((s) => {
        if (s.dni !== input.dni) return s;
        const numeros = [...s.numeros];
        for (const num of input.numeros) {
          if (!numeros.some((n) => n.numero === num)) {
            numeros.push({
              numero: num,
              estado: 'reservado',
              reservadoAt,
              pagadoAt: null,
            });
          }
        }
        numeros.sort((a, b) => a.numero - b.numero);
        return { ...s, apellido: input.apellido, nombre: input.nombre, numeros };
      })
    );
  }

  const numeros = input.numeros.map((num) => ({
    numero: num,
    estado: 'reservado' as const,
    reservadoAt,
    pagadoAt: null,
  }));
  numeros.sort((a, b) => a.numero - b.numero);
  return sortSocios([
    ...socios,
    { dni: input.dni, apellido: input.apellido, nombre: input.nombre, numeros },
  ]);
}

export function patchManualGridLibre(
  numeros: { numero: number; estado: string }[],
  selected: number[]
): { numero: number; estado: string }[] {
  return numeros.map((n) =>
    selected.includes(n.numero) ? { ...n, estado: 'reservado' } : n
  );
}