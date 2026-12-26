import { claveFotoUnidad, useInmueble, useSubirFotoUnidad } from '../../../consultas/inmuebles';
import { SeccionFoto } from '../../inmuebles/SeccionFoto';
import { useSubidaFoto } from '../../inmuebles/useSubidaFoto';
import { dibujoDeUnidad } from '../lugares';

/** La foto con la que se reconoce la unidad en la lista. Mientras no haya, se usa su dibujo. */
export function FotoDeLaLista({ inmuebleId, unidadId }: { inmuebleId: string; unidadId: string }) {
  const { data, refetch } = useInmueble(inmuebleId);
  const subir = useSubirFotoUnidad(inmuebleId, unidadId);
  const subida = useSubidaFoto((foto) => subir.mutateAsync(foto));
  const unidad = data?.unidades.find((u) => u.id === unidadId);
  if (!unidad) return null;
  return (
    <SeccionFoto
      titulo="La que ves en tu lista"
      url={unidad.foto_principal_url}
      claveCache={claveFotoUnidad(unidad.id)}
      cachePolicy="memory"
      dibujo={dibujoDeUnidad(unidad.tipo)}
      descripcion={`Foto de ${unidad.nombre}`}
      subida={subida}
      onElegida={(foto) => void subida.elegir(foto)}
      alFallarUrl={() => void refetch({ cancelRefetch: false })}
    />
  );
}
