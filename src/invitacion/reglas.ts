// De una invitación a los datos del arriendo: qué se llena solo, qué falta y qué se envía. Usa los mismos campos y
// validaciones de «Ya vive alguien ahí».
import type { CuerpoTomar, InvitacionAbierta } from '../api/invitaciones';
import {
  cuentasDesde,
  cuerpoExistente,
  DATOS_VACIOS,
  type DatosExistente,
  PASO_DEL_CODIGO,
} from '../existente/reglas';

/** El código dentro de lo que pegaron: el enlace completo, el mensaje de WhatsApp o el código solo. `null` si no hay. */
export function codigoDeInvitacion(texto: string): string | null {
  const enlace = /\/i\/([A-Za-z0-9_-]+)/.exec(texto);
  if (enlace) return enlace[1];
  const solo = texto.trim();
  return /^[A-Za-z0-9_-]{6,200}$/.test(solo) ? solo : null;
}

/** Lo que ya contó quien vive ahí, puesto en el formulario. La dirección, el celular y lo demás los sabe quien arrienda. */
export function datosDeInvitacion({ para_llenar: p, pagos }: InvitacionAbierta): DatosExistente {
  // El primer pago que anotó, no el mes en que empezó a llevarlo: los de antes, sin anotar, nacerían como deuda.
  const primero = pagos.map((x) => x.mes.slice(0, 7)).sort()[0];
  const llevado = `${p.cuentas_desde.slice(0, 7)}-01`;
  return {
    ...DATOS_VACIOS,
    lugarNombre: p.lugar_nombre,
    nombre: p.inquilino_nombre,
    canonCentavos: p.canon_centavos,
    diaPago: String(p.dia_pago),
    inicio: p.cuentas_desde.length === 7 ? llevado : p.cuentas_desde.slice(0, 10),
    // Sus pagos son de esos meses: si las cuentas arrancan después, no entran. Si vive ahí desde mucho antes, los meses que
    // nadie anotó no pasan a deberse. Sin ningún pago, se empieza de cero, como en «Ya vive alguien ahí».
    ...(primero ? { desde: 'ANOTADO' as const, primerAnotado: `${primero}-01` } : {}),
  };
}

/** Los pagos que marcó y quedan antes del primer mes de las cuentas: el servidor no los recibe. */
export const pagosPorFuera = (
  invitacion: Pick<InvitacionAbierta, 'pagos'>,
  recibidos: ReadonlySet<string>,
  datos: DatosExistente,
  hoy: string,
) => {
  const primero = cuentasDesde(datos, hoy).slice(0, 7);
  return invitacion.pagos.filter((p) => recibidos.has(p.id) && p.mes.slice(0, 7) < primero);
};

export function cuerpoTomar(
  datos: DatosExistente,
  codigo: string,
  recibidos: readonly string[],
  hoy: string,
): CuerpoTomar {
  const {
    inquilino_id: _otro,
    inquilino_nuevo: _nuevo,
    ...resto
  } = cuerpoExistente({ ...datos, inquilinoId: null }, hoy);
  return {
    ...resto,
    inquilino_nuevo: { nombre: datos.nombre.trim(), telefono: datos.telefono.trim() },
    codigo,
    pagos_recibidos: [...recibidos],
  };
}

/** A qué paso del formulario volver con lo que respondió el servidor. */
export const PASO_DE_INVITACION: Record<string, 0 | 1 | 2> = {
  ...PASO_DEL_CODIGO,
  YA_TIENE_CONTRATO: 0,
  PERIODO_INVALIDO: 2,
};
