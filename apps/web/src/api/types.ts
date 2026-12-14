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
  flierUrl: string | null;
  mostrarFlier: boolean;
  mostrarPremios: boolean;
  mostrarPrecio: boolean;
  mostrarTitulo: boolean;
  mostrarFechaSorteo: boolean;
  mostrarInfoPago: boolean;
  infoPago: {
    alias: string;
    whatsapp: string;
    destinatario: string;
  } | null;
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
  numerosPorFila: number;
};

export type RifaDetail = {
  id: string;
  nombre: string;
  fechaSorteo: string;
  precio: string;
  cantidadNumeros: number;
  numerosPorFila: number;
  activa: boolean;
  permitirRepetirTirada: boolean;
  eliminarNumeroAnteriorSorteo: boolean;
  ventaCerrada: boolean;
  sorteoDesactivado: boolean;
  ganadoresNoReparticipan: boolean;
  premios: string[];
  maxNumeroVendido: number;
  flierUrl: string | null;
  mostrarFlier: boolean;
  mostrarPremios: boolean;
  mostrarPrecio: boolean;
  mostrarTitulo: boolean;
  mostrarFechaSorteo: boolean;
  mostrarInfoPago: boolean;
  pagoAlias: string;
  pagoWhatsapp: string;
  pagoDestinatario: string;
};

export type RifaUpdatePayload = {
  nombre: string;
  fechaSorteo: string;
  precio: string;
  cantidadNumeros: number;
  numerosPorFila: number;
  permitirRepetirTirada: boolean;
  eliminarNumeroAnteriorSorteo: boolean;
  ventaCerrada: boolean;
  sorteoDesactivado: boolean;
  ganadoresNoReparticipan: boolean;
  premios: string[];
  flierUrl?: string | null;
  mostrarFlier: boolean;
  mostrarPremios: boolean;
  mostrarPrecio: boolean;
  mostrarTitulo: boolean;
  mostrarFechaSorteo: boolean;
  mostrarInfoPago: boolean;
  pagoAlias: string;
  pagoWhatsapp: string;
  pagoDestinatario: string;
};

export type SorteadoEntry = {
  numero: number;
  sorteadoAt: string;
  estado: 'ganador' | 'anulado';
};

export type TiradaSorteoView = {
  orden: number;
  tiradaId: string;
  premioId: string;
  descripcion: string;
  ganadorNumero: number | null;
  ganadorApellido: string | null;
  ganadorNombre: string | null;
  sorteadoAt: string | null;
  sorteados: SorteadoEntry[];
};

export type SorteoRifaView = {
  rifaId: string;
  nombre: string;
  sorteoDesactivado: boolean;
  permitirRepetirTirada: boolean;
  eliminarNumeroAnteriorSorteo: boolean;
  ganadoresNoReparticipan: boolean;
  cantidadNumeros: number;
  paidCount: number;
  tiradas: TiradaSorteoView[];
};

export type VendidoSocio = {
  dni: string;
  apellido: string;
  nombre: string;
  numeros: {
    numero: number;
    estado: 'reservado' | 'pagado';
    reservadoAt: string | null;
    pagadoAt: string | null;
  }[];
};