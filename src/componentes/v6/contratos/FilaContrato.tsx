import type { ContratoResumen } from '../../../api/contratos';
import type { UnidadInmueble } from '../../../api/inmuebles';
import { claveFotoUnidad } from '../../../consultas/inmuebles';
import { detalleDeContrato } from '../../../contratos/presentacion';
import { claveCachePortada } from '../../../inmuebles/claveImagen';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { Fila } from '../Listas';
import { Lugar } from '../Lugar';
import { dibujoDeUnidad } from '../lugares';
import type { RenovarFoto } from '../useFotoConRelevo';

interface Props {
  contrato: ContratoResumen;
  /** La unidad completa, si ya se conoce: su foto y su puesto en el inmueble. */
  unidad?: { datos: UnidadInmueble; orden: number };
  renovar?: RenovarFoto;
  onPress: () => void;
}

/** Un contrato de la lista: quién, dónde y hasta cuándo. No pide el estado de cuenta. */
export function FilaContrato({ contrato: c, unidad, renovar, onPress }: Props) {
  const { texto, tono } = detalleDeContrato(c);
  const foto = unidad?.datos.foto_principal_url;
  return (
    <Fila
      testID="fila-contrato"
      titulo={c.inquilino.nombre}
      detalle={texto}
      tono={tono}
      accessibilityLabel={`${c.inquilino.nombre}, ${texto}, ${centavosAPesosTexto(c.canon_centavos)} al mes`}
      onPress={onPress}
      imagen={
        <Lugar
          uri={foto}
          dibujo={dibujoDeUnidad(c.unidad.tipo, unidad?.orden)}
          claveCache={foto ? claveCachePortada(claveFotoUnidad(c.unidad_id), foto) : undefined}
          renovar={renovar}
        />
      }
    />
  );
}
