// «¿Cómo quedó?» son varias peticiones: terminarlo, la foto, la factura y la propuesta de quién paga. Si una falla, lo que
// ya se guardó no se repite: se sigue desde ahí. Lo que obliga (terminar) va primero.
import {
  agregarSeguimiento,
  cambiarArreglo,
  cambiarEstadoSolicitud,
  type CuerpoCambiarArreglo,
  proponerCobro,
} from '../api/mantenimiento';
import { pudoLlegar } from '../api/cliente';
import { esCodigo } from '../api/errores';
import type { BorradorIdempotente } from '../utilidades/borradorIdempotente';
import type { Comprobante } from '../utilidades/comprobante';

export type PasoDeCierre = 'TERMINAR' | 'FOTO' | 'FACTURA' | 'COBRO';

export interface ComoQuedo {
  /** `null` borra lo que había. */
  datos: Pick<CuerpoCambiarArreglo, 'costo_centavos' | 'lo_arreglo_nombre' | 'lo_arreglo_telefono'>;
  foto: Comprobante | null;
  factura: Comprobante | null;
  cobro: { valor: number; motivo: string } | null;
}

/** Hasta dónde se llegó, para seguir desde ahí. */
export interface AvanceDeCierre {
  hechos: Set<PasoDeCierre>;
  /** Los datos que ya quedaron guardados. */
  datos: string | null;
  /** La propuesta se mandó y no hubo respuesta: puede que ya esté. */
  cobroIncierto: boolean;
}

export const avanceInicial = (): AvanceDeCierre => ({
  hechos: new Set(),
  datos: null,
  cobroIncierto: false,
});

export async function guardarComoQuedo(
  id: string,
  { datos, foto, factura, cobro }: ComoQuedo,
  avance: AvanceDeCierre,
  claves: { foto: BorradorIdempotente; factura: BorradorIdempotente },
): Promise<void> {
  const { hechos } = avance;
  const estos = JSON.stringify(datos);
  if (!hechos.has('TERMINAR')) {
    // Al terminar solo se mandan los que tienen algo; borrar uno va aparte.
    const puestos = Object.fromEntries(Object.entries(datos).filter(([, v]) => v !== null));
    try {
      await cambiarEstadoSolicitud(id, 'RESUELTO', puestos);
      if (Object.keys(puestos).length === Object.keys(datos).length) avance.datos = estos;
    } catch (falla) {
      // Ya estaba terminado (el primer intento sí llegó, u otro teléfono): solo faltan los datos.
      if (!esCodigo(falla, 'TRANSICION_INVALIDA')) throw falla;
    }
    hechos.add('TERMINAR');
  }
  // Lo que se corrigió después de un intento a medias también se guarda, y antes de la propuesta: sale de ahí.
  if (avance.datos !== estos) {
    if (Object.keys(datos).length > 0) await cambiarArreglo(id, datos);
    avance.datos = estos;
  }
  const archivo = async (tipo: 'FOTO' | 'FACTURA', cual: Comprobante | null) => {
    if (!cual || hechos.has(tipo)) return;
    const clave = (tipo === 'FOTO' ? claves.foto : claves.factura).claveParaEnvio(
      [id, tipo],
      cual.uri,
    );
    await agregarSeguimiento('arrendador', id, { tipo, texto: '', archivo: cual }, clave);
    hechos.add(tipo);
  };
  await archivo('FOTO', foto);
  await archivo('FACTURA', factura);
  if (cobro && !hechos.has('COBRO')) {
    try {
      await proponerCobro(id, cobro.valor, cobro.motivo);
    } catch (falla) {
      // Solo cabe una. Si el intento anterior se quedó sin respuesta, la que hay es esa; si no, es otra.
      if (!esCodigo(falla, 'YA_HAY_UN_COBRO') || !avance.cobroIncierto) {
        avance.cobroIncierto ||= pudoLlegar(falla);
        throw falla;
      }
    }
    hechos.add('COBRO');
  }
}

/** Lo que falta por guardar, para decirlo sin culpar a nadie. */
export function loQueFalta(
  { foto, factura, cobro }: ComoQuedo,
  hechos: ReadonlySet<PasoDeCierre>,
): string[] {
  return [
    foto && !hechos.has('FOTO') ? 'la foto' : null,
    factura && !hechos.has('FACTURA') ? 'la factura' : null,
    cobro && !hechos.has('COBRO') ? 'la propuesta de quién paga' : null,
  ].filter((x) => x !== null);
}
