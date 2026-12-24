// Lectura de un contrato que comparten el arrendador (E5) y el inquilino (E6): el orden de los documentos y lo que
// se dice del aviso de no renovación y de la terminación.

import type {
  DocumentoContrato,
  ResumenAviso,
  ResumenTerminacionContrato,
  RolContrato,
} from '../../api/contratos';
import { formatearFechaCorta } from '../../utilidades/fechas';
import { Aviso } from '../Aviso';

/**
 * El contrato vigente (la última versión del original; las correcciones generan otra) y el resto, del más
 * reciente al más antiguo. Un otrosí no reemplaza a otro: solo el original tiene versiones reemplazadas.
 */
export function ordenarDocumentos(documentos: readonly DocumentoContrato[]) {
  const recientes = [...documentos].sort((x, y) => y.version - x.version);
  const vigente = recientes.find((d) => d.tipo === 'CONTRATO_ORIGINAL') ?? null;
  return { vigente, demas: recientes.filter((d) => d !== vigente) };
}

const ROL: Record<RolContrato, string> = { ARRENDADOR: 'el arrendador', INQUILINO: 'el inquilino' };

/** Texto informativo de la terminación anticipada (solicitada o confirmada). */
function textoTerminacion(t: ResumenTerminacionContrato): string {
  const confirmada = t.estado === 'CONFIRMADA';
  const quien = confirmada ? t.confirmada_por : t.solicitada_por;
  const cuando = confirmada ? t.confirmada_en : null;
  return `Terminación anticipada ${confirmada ? 'confirmada' : 'solicitada'}${quien ? ` por ${ROL[quien]}` : ''}${cuando ? ` el ${formatearFechaCorta(cuando)}` : ''}${t.fecha_efectiva ? `. Fecha efectiva: ${formatearFechaCorta(t.fecha_efectiva)}` : ''}.${t.motivo ? ` Motivo: ${t.motivo}` : ''}`;
}

/** Información de solo lectura sobre el aviso de no renovación y la terminación anticipada. */
export function AvisosContrato({
  aviso,
  terminacion,
}: {
  aviso: ResumenAviso | undefined;
  terminacion: ResumenTerminacionContrato | undefined;
}) {
  return (
    <>
      {aviso && aviso.estado === 'DADO' ? (
        <Aviso
          tono="informacion"
          mensaje={`Aviso de no renovación dado por ${aviso.dado_por ? ROL[aviso.dado_por] : 'una de las partes'}${aviso.dado_en ? ` el ${formatearFechaCorta(aviso.dado_en)}` : ''}.${aviso.motivo ? ` Motivo: ${aviso.motivo}` : ''}`}
        />
      ) : null}
      {terminacion && terminacion.estado !== 'NINGUNA' ? (
        <Aviso tono="informacion" mensaje={textoTerminacion(terminacion)} />
      ) : null}
    </>
  );
}
