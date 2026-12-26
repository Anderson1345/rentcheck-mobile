// Servicios de la unidad, el tablero del mes y las facturas (BK1-C). «Todo al día» sale completo del
// servidor: la app no suma ni decide qué está pagado.

import { api, type ArchivoSubida } from './cliente';
import type { ConServidorViejo } from './compatibilidad';
import type { components } from './tipos.gen';

type Esquemas = components['schemas'];
export type Rol = 'arrendador' | 'inquilino';
export type TipoServicio = Esquemas['TipoServicio'];
export type ModoServicio = Esquemas['ModoServicio'];
export type ServiciosDeUnidad = Esquemas['ServiciosDeUnidadDto'];
export type ConfigurarServicio = Esquemas['ConfigurarServicioDto'];
export type ServicioAlDia = Omit<Esquemas['ServicioAlDiaDto'], 'facturas'> & {
  facturas: FacturaServicio[];
};
export type AlDia = Omit<Esquemas['AlDiaDto'], 'servicios'> & { servicios: ServicioAlDia[] };
export type EstadoAlDia = Esquemas['EstadoAlDia'];
export type FacturaServicio = ConServidorViejo<
  Esquemas['FacturaServicioDto'],
  'inmueble_id' | 'pago_confirmado' | 'foto_tipo' | 'comprobante_tipo'
>;
export type MotivoAnulacionFactura = Esquemas['MotivoAnulacionFactura'];

const id = encodeURIComponent;
const contrato = (rol: Rol, contratoId: string) =>
  `${rol === 'arrendador' ? '' : '/inquilino'}/contratos/${id(contratoId)}`;
const factura = (rol: Rol, contratoId: string, facturaId: string) =>
  rol === 'arrendador'
    ? `/facturas-servicio/${id(facturaId)}`
    : `${contrato('inquilino', contratoId)}/facturas-servicio/${id(facturaId)}`;

const servicios = (inmuebleId: string, unidadId: string) =>
  `/inmuebles/${id(inmuebleId)}/unidades/${id(unidadId)}/servicios`;

export const obtenerServicios = (inmuebleId: string, unidadId: string) =>
  api.get<ServiciosDeUnidad>(servicios(inmuebleId, unidadId));

/** `desde` "AAAA-MM": los meses de antes no cambian (400 MES_PASADO). */
export const configurarServicios = (
  inmuebleId: string,
  unidadId: string,
  lista: ConfigurarServicio[],
  desde?: string,
) =>
  api.post<ServiciosDeUnidad>(servicios(inmuebleId, unidadId), {
    servicios: lista,
    ...(desde ? { desde } : {}),
  });

/** Sin `mes`, el actual en Bogotá. */
export const obtenerAlDia = (rol: Rol, contratoId: string, mes?: string) =>
  api.get<AlDia>(`${contrato(rol, contratoId)}/al-dia${mes ? `?mes=${mes}` : ''}`);

export interface DatosFactura {
  servicio: TipoServicio;
  /** "AAAA-MM". */
  mes: string;
  valorCentavos: number;
  deudaAnteriorCentavos?: number | null;
  vence?: string | null;
  numeroFactura?: string;
  /** "AAAA-MM-DD" si ya se le pagó a la empresa. */
  pagadaEn?: string | null;
  confirmarRepetida?: boolean;
  foto: ArchivoSubida | null;
  comprobante: ArchivoSubida | null;
}

/** De quién es la factura: la de un arriendo o la que llega una sola para todo el inmueble. */
export type DestinoFactura =
  | { rol: Rol; contratoId: string; inmuebleId?: undefined }
  | { rol: 'arrendador'; inmuebleId: string; contratoId?: undefined };

/**
 * El cargador nativo sube un archivo por envío. Con recibo y comprobante, la factura va con la foto del
 * recibo y el pago se anota después con el comprobante (ver `subirFactura` en consultas/servicios.ts).
 */
export const subirFacturaServicio = (destino: DestinoFactura, d: DatosFactura, clave: string) => {
  const ruta = destino.inmuebleId
    ? `/inmuebles/${id(destino.inmuebleId)}`
    : contrato(destino.rol, destino.contratoId as string);
  const enDosPasos = d.foto !== null && d.comprobante !== null;
  const extras: Record<string, string> = {
    servicio: d.servicio,
    mes: d.mes,
    valor_centavos: String(d.valorCentavos),
  };
  if (d.deudaAnteriorCentavos) extras.deuda_anterior_centavos = String(d.deudaAnteriorCentavos);
  if (d.vence) extras.vence = d.vence;
  if (d.numeroFactura?.trim()) extras.numero_factura = d.numeroFactura.trim();
  if (d.pagadaEn && !enDosPasos) extras.pagada_en = d.pagadaEn;
  if (d.confirmarRepetida) extras.confirmar_repetida = 'true';
  return api.subirArchivo<FacturaServicio>(
    `${ruta}/facturas-servicio`,
    d.foto ? 'foto' : 'comprobante',
    d.foto ?? d.comprobante,
    extras,
    { encabezados: { 'Idempotency-Key': clave } },
  );
};

/** Se le pagó a la empresa. 409 FACTURA_YA_PAGADA, FACTURA_ANULADA o FACTURA_CAMBIO. */
export const pagarFactura = (
  rol: Rol,
  contratoId: string,
  facturaId: string,
  pagadaEn: string | null,
  comprobante: ArchivoSubida | null,
) =>
  api.subirArchivo<FacturaServicio>(
    `${factura(rol, contratoId, facturaId)}/pago`,
    'comprobante',
    comprobante,
    pagadaEn ? { pagada_en: pagadaEn } : {},
  );

export const anularFactura = (
  rol: Rol,
  contratoId: string,
  facturaId: string,
  cuerpo: Esquemas['AnularFacturaDto'],
) => api.post<FacturaServicio>(`${factura(rol, contratoId, facturaId)}/anular`, cuerpo);

/** Las que llegan una sola para todo el inmueble. */
export const listarFacturasDeInmueble = (inmuebleId: string, mes?: string) =>
  api.get<FacturaServicio[]>(
    `/inmuebles/${id(inmuebleId)}/facturas-servicio${mes ? `?mes=${mes}` : ''}`,
  );
