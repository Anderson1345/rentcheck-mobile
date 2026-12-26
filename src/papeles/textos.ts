// Cómo se dicen las cartas guardadas y la anulación de un paz y salvo.
import type {
  AnulacionPazYSalvo,
  MotivoAnulacionPazYSalvo,
  Soporte,
  TipoSoporte,
} from '../api/papeles';
import type { RolDePago } from '../api/pagos';
import type { NombreDibujo } from '../componentes/v6/dibujos';
import { conMayuscula } from '../pagos/presentacion';
import { formatearFechaLarga } from '../utilidades/fechas';

export const TIPOS_SOPORTE: readonly { clave: TipoSoporte; etiqueta: string }[] = [
  { clave: 'COMUNICACION', etiqueta: 'Una carta' },
  { clave: 'RESPUESTA_EMPRESA', etiqueta: 'Respuesta de una empresa' },
  { clave: 'OTRO', etiqueta: 'Otro papel' },
];

const DIBUJO: Record<TipoSoporte, NombreDibujo> = {
  COMUNICACION: 'sobre',
  RESPUESTA_EMPRESA: 'factura',
  OTRO: 'recibosolo',
};
export const dibujoDeSoporte = (tipo: TipoSoporte): NombreDibujo => DIBUJO[tipo] ?? 'recibosolo';
export const nombreDeTipo = (tipo: TipoSoporte) =>
  TIPOS_SOPORTE.find((t) => t.clave === tipo)?.etiqueta ?? 'Un papel';

export const soportePropio = (s: Pick<Soporte, 'subido_por'>, rol: RolDePago) =>
  (s.subido_por === 'ARRENDADOR') === (rol === 'arrendador');

export const quienLoGuardo = (s: Soporte, rol: RolDePago, otra: string) =>
  `${soportePropio(s, rol) ? 'Lo guardaste' : `Lo guardó ${otra}`} el ${formatearFechaLarga(s.creado_en)}`;

export const MOTIVOS_ANULACION: readonly {
  clave: MotivoAnulacionPazYSalvo;
  etiqueta: string;
}[] = [
  { clave: 'DATO_EQUIVOCADO', etiqueta: 'Tiene un dato equivocado' },
  { clave: 'CUENTA_EQUIVOCADA', etiqueta: 'La cuenta estaba mal' },
  { clave: 'OTRO', etiqueta: 'Otra razón' },
];

const DICE: Record<MotivoAnulacionPazYSalvo, string> = {
  DATO_EQUIVOCADO: 'Dice que tiene un dato equivocado',
  CUENTA_EQUIVOCADA: 'Dice que la cuenta estaba mal',
  OTRO: 'Esta es su razón',
};
export const porQueAnular = (motivo: MotivoAnulacionPazYSalvo) => DICE[motivo] ?? DICE.OTRO;

/** Qué pasó con lo último que se pidió. `null`: nada que contar, o sigue abierta. */
export function comoQuedoLaAnulacion(
  a: AnulacionPazYSalvo | null | undefined,
  rol: RolDePago,
  otra: string,
): string | null {
  if (!a || a.estado !== 'NO_ACEPTADA') return null;
  const cuando = a.cerrada_en ? ` el ${formatearFechaLarga(a.cerrada_en)}` : '';
  return rol === 'arrendador'
    ? `${conMayuscula(otra)} no aceptó anularlo${cuando}. Sigue vigente.`
    : `No aceptaste anularlo${cuando}. Sigue vigente.`;
}
