export type OAuthProvider = 'google' | 'microsoft' | 'apple';

export type EstadoNumero = 'libre' | 'reservado' | 'pagado';

export type PublicSession = {
  email: string;
  provider: OAuthProvider;
  dni?: string;
  apellido?: string;
  nombre?: string;
};

export type PublicPremio = {
  orden: number;
  descripcion: string;
  ganador: { numero: number; apellido: string; nombre: string } | null;
};

export type PublicRaffle = {
  id: string;
  nombre: string;
  fechaSorteo: string;
  precio: string;
  cantidadNumeros: number;
  numerosPorFila: number;
  ventaCerrada: boolean;
  premios: PublicPremio[];
};

export type PublicHomeResponse = {
  raffle: PublicRaffle | null;
  numeros: { numero: number; estado: EstadoNumero }[];
  session: PublicSession | null;
  misNumeros?: { numero: number; estado: string }[];
};

export type NumeroDetalle = {
  numero: number;
  estado: EstadoNumero;
  socio: { dni: string; apellido: string; nombre: string } | null;
};

export type RifaListItem = {
  id: string;
  nombre: string;
  fechaSorteo: string;
  activa: boolean;
  ventaCerrada: boolean;
  cantidadNumeros: number;
};