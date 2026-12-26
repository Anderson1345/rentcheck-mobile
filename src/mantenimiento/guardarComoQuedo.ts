// «¿Cómo quedó?» son varias peticiones: terminarlo, la foto, la factura y la propuesta de quién paga. Si una falla, lo que
// ya se guardó no se repite: se sigue desde ahí. Lo que obliga (terminar) va primero.
import {
  agregarSeguimiento,
  cambiarArreglo,
  cambiarEstadoSolicitud,
  type CuerpoCambiarArreglo,
  proponerCobro,
} from '../api/mantenimiento';
import { esCodigo } from '../api/errores';
import type { BorradorIdempotente } from '../utilidades/borradorIdempotente';
import type { Comprobante } from '../utilidades/comprobante';

export type PasoDeCierre = 'TERMINAR' | 'FOTO' | 'FACTURA' | 'COBRO';

export interface ComoQuedo {
  datos: Pick<CuerpoCambiarArreglo, 'costo_centavos' | 'lo_arreglo_nombre' | 'lo_arreglo_telefono'>;
  foto: Comprobante | null;
  factura: Comprobante | null;
  cobro: { valor: number; motivo: string } | null;
}

export async function guardarComoQuedo(
  id: string,
  { datos, foto, factura, cobro }: ComoQuedo,
  hechos: Set<PasoDeCierre>,
  claves: { foto: BorradorIdempotente; factura: BorradorIdempotente },
): Promise<void> {
  if (!hechos.has('TERMINAR')) {
    try {
      await cambiarEstadoSolicitud(id, 'RESUELTO', datos);
    } catch (falla) {
      // Ya estaba terminado (el primer intento sí llegó, u otro teléfono): solo faltan los datos.
      if (!esCodigo(falla, 'TRANSICION_INVALIDA')) throw falla;
      if (Object.keys(datos).length > 0) await cambiarArreglo(id, datos);
    }
    hechos.add('TERMINAR');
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
      // Solo cabe una: si ya hay, es la del intento anterior.
      if (!esCodigo(falla, 'YA_HAY_UN_COBRO')) throw falla;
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
