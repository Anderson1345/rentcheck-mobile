import type { UnidadInmueble } from '../../../api/inmuebles';
import { claveFotoUnidad } from '../../../consultas/inmuebles';
import { claveCachePortada } from '../../../inmuebles/claveImagen';
import type { TemaV6 } from '../../../tema';
import { Pildora } from '../Acciones';
import { CabeceraLugar } from '../Cabeceras';
import { dibujoDeUnidad } from '../lugares';
import type { RenovarFoto } from '../useFotoConRelevo';

/** Lo que comparten las tres caras de una unidad (con contrato, por empezar y libre). */
export interface PropsUnidad {
  inmuebleId: string;
  direccion: string;
  unidad: UnidadInmueble;
  /** Su puesto en el inmueble: el mismo dibujo que en la cuadrícula. */
  orden: number;
  /** Es la única del inmueble: aquí se llega directo desde la lista, sin pasar por él. */
  unica: boolean;
  renovar: RenovarFoto;
  onVolver: () => void;
  onEditar: () => void;
}

export function CabeceraUnidad({
  direccion,
  unidad,
  orden,
  renovar,
  onVolver,
  onEditar,
  tema,
  frase,
}: PropsUnidad & { tema: TemaV6; frase: string | null }) {
  return (
    <CabeceraLugar
      testID="cabecera-unidad"
      tema={tema}
      uri={unidad.foto_principal_url}
      claveCache={claveCachePortada(claveFotoUnidad(unidad.id), unidad.foto_principal_url)}
      dibujo={dibujoDeUnidad(unidad.tipo, orden)}
      descripcion={`Foto de ${unidad.nombre}`}
      renovar={renovar}
      onVolver={onVolver}
      derecha={
        <Pildora
          titulo="Editar"
          icono="editar"
          sobreColor
          accessibilityLabel="Editar unidad"
          onPress={onEditar}
        />
      }
      titulo={unidad.nombre}
      bajada={[frase, direccion].filter(Boolean).join('\n')}
    />
  );
}
