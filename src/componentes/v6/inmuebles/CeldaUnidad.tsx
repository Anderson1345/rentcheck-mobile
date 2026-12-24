import type { UnidadInmueble } from '../../../api/inmuebles';
import { claveFotoUnidad } from '../../../consultas/inmuebles';
import { claveCachePortada } from '../../../inmuebles/claveImagen';
import type { Senal } from '../../../inmuebles/presentacion';
import { Celda } from '../Listas';
import { Lugar } from '../Lugar';
import { dibujoDeUnidad } from '../lugares';
import type { RenovarFoto } from '../useFotoConRelevo';

interface Props {
  unidad: UnidadInmueble;
  /** Su puesto dentro del inmueble: cambia el dibujo de las que son iguales. */
  orden: number;
  /** Quien la tiene hoy. */
  quien?: string;
  senal: Senal | null;
  renovar: RenovarFoto;
  onPress: () => void;
}

/** Una unidad en la cuadrícula: su foto o su dibujo, quién vive ahí y cómo va. */
export function CeldaUnidad({ unidad, orden, quien, senal, renovar, onPress }: Props) {
  return (
    <Celda
      testID={`unidad-${unidad.id}`}
      titulo={unidad.nombre}
      detalle={quien}
      senal={senal ?? undefined}
      onPress={onPress}
      imagen={
        <Lugar
          uri={unidad.foto_principal_url}
          dibujo={dibujoDeUnidad(unidad.tipo, orden)}
          claveCache={claveCachePortada(claveFotoUnidad(unidad.id), unidad.foto_principal_url)}
          tamano={118}
          renovar={renovar}
          style={{ width: '100%', borderRadius: 0 }}
        />
      }
    />
  );
}
