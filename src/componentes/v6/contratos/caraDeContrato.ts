// Una persona se reconoce por el lugar donde vive: la foto de su unidad o su dibujo.
import type { ContratoResumen } from '../../../api/contratos';
import type { Inmueble } from '../../../api/inmuebles';
import type { DatosCara } from '../Caras';
import { claveFotoUnidad } from '../../../consultas/inmuebles';
import { claveCachePortada } from '../../../inmuebles/claveImagen';
import { dibujoDeUnidad } from '../lugares';

/** Dónde vive, entre los inmuebles que ya se tienen. */
export function casaDeContrato(c: ContratoResumen, casas: readonly Inmueble[]) {
  const casa = casas.find((i) => i.unidades?.some((u) => u.id === c.unidad.id));
  const orden = Math.max(0, casa?.unidades?.findIndex((u) => u.id === c.unidad.id) ?? 0);
  return { casa, orden };
}

export function caraDeContrato(
  c: ContratoResumen,
  casas: readonly Inmueble[],
): Omit<DatosCara, 'onPress'> {
  const { casa, orden } = casaDeContrato(c, casas);
  const foto = casa?.unidades?.[orden]?.foto_principal_url;
  return {
    clave: c.id,
    nombre: c.inquilino.nombre,
    uri: foto,
    claveCache: foto ? claveCachePortada(claveFotoUnidad(c.unidad.id), foto) : undefined,
    dibujo: dibujoDeUnidad(c.unidad.tipo, orden),
    accessibilityLabel: `${c.inquilino.nombre}, ${c.unidad.nombre}`,
  };
}
