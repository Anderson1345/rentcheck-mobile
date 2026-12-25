// Un arriendo que ya existía antes de RentCheck (BK1-A). Tipos GENERADOS; aquí solo un nombre corto.

import { api, type ArchivoSubida } from './cliente';
import type { components } from './tipos.gen';

type Esquemas = components['schemas'];
export type RegistrarExistente = Esquemas['RegistrarExistenteDto'];
export type ArriendoExistente = Esquemas['ArriendoExistenteRespuestaDto'];
export type AcuerdoContrato = Esquemas['AcuerdoContrato'];
export type OrigenContrato = Esquemas['OrigenContrato'];
export type SaldoAnterior = Esquemas['SaldoAnteriorDto'];
export type SaldoAnteriorDetalle = Esquemas['SaldoAnteriorDetalleDto'];
export type CorregirSaldoAnterior = Esquemas['CorregirSaldoAnteriorDto'];

const id = encodeURIComponent;
const saldo = (contratoId: string) => `/contratos/${id(contratoId)}/saldo-anterior`;
const miSaldo = (contratoId: string) => `/inquilino/contratos/${id(contratoId)}/saldo-anterior`;

/** 201. No crea contrato escrito ni deja deudas viejas. */
export const registrarExistente = (cuerpo: RegistrarExistente, clave: string) =>
  api.post<ArriendoExistente>('/contratos/existente', cuerpo, {
    encabezados: { 'Idempotency-Key': clave },
  });

/** El contrato que ya tenían firmado: PDF o fotos, de a un archivo. */
export const subirContratoAportado = (contratoId: string, archivo: ArchivoSubida) =>
  api.subirArchivo<Esquemas['DocumentoDeContratoDto']>(
    `/contratos/${id(contratoId)}/contrato-aportado`,
    'archivo',
    archivo,
  );

export const obtenerSaldoAnterior = (contratoId: string) =>
  api.get<SaldoAnteriorDetalle>(saldo(contratoId));

export const corregirSaldoAnterior = (contratoId: string, cuerpo: CorregirSaldoAnterior) =>
  api.patch<ArriendoExistente>(saldo(contratoId), cuerpo);

/** Quien arrienda cede: el saldo queda en lo que diga aquí. */
export const resolverSaldoArrendador = (contratoId: string, centavos: number) =>
  api.post<SaldoAnteriorDetalle>(`${saldo(contratoId)}/desacuerdo/resolver`, {
    saldo_anterior_centavos: centavos,
  });

export const obtenerMiSaldoAnterior = (contratoId: string) =>
  api.get<SaldoAnteriorDetalle>(miSaldo(contratoId));

export const abrirDesacuerdoSaldo = (contratoId: string, texto?: string) =>
  api.post<SaldoAnteriorDetalle>(
    `${miSaldo(contratoId)}/desacuerdo`,
    texto?.trim() ? { texto: texto.trim() } : {},
  );

/** Quien vive ahí cede: el saldo está bien como está. */
export const resolverSaldoInquilino = (contratoId: string) =>
  api.post<SaldoAnteriorDetalle>(`${miSaldo(contratoId)}/desacuerdo/resolver`);

/** Texto, foto o los dos. */
export const agregarVersionSaldo = (
  rol: 'arrendador' | 'inquilino',
  contratoId: string,
  texto: string,
  foto: ArchivoSubida | null,
) =>
  api.subirArchivo<SaldoAnteriorDetalle>(
    `${rol === 'arrendador' ? saldo(contratoId) : miSaldo(contratoId)}/desacuerdo/versiones`,
    'foto',
    foto,
    texto.trim() ? { texto: texto.trim() } : {},
  );
