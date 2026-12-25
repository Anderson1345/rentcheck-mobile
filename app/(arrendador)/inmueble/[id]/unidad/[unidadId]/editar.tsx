import { useLocalSearchParams, useRouter } from 'expo-router';

import { ConInmueble } from '@/componentes/inmuebles/ConInmueble';
import { Eliminar } from '@/componentes/inmuebles/Eliminar';
import { FormularioUnidad } from '@/componentes/inmuebles/FormularioUnidad';
import { SeccionFoto } from '@/componentes/inmuebles/SeccionFoto';
import { useSubidaFoto } from '@/componentes/inmuebles/useSubidaFoto';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Boton } from '@/componentes/v6/Boton';
import { FilasFicha } from '@/componentes/v6/ficha/FilasFicha';
import { dibujoDeUnidad } from '@/componentes/v6/lugares';
import { useContratos } from '@/consultas/contratos';
import {
  claveFotoUnidad,
  useActualizarUnidad,
  useEliminarUnidad,
  useInmueble,
  useSubirFotoUnidad,
} from '@/consultas/inmuebles';
import { esActivo } from '@/contratos/lectura';
import { primerNombre } from '@/pagos/presentacion';

export default function EditarUnidad() {
  const router = useRouter();
  const { id, unidadId } = useLocalSearchParams<{ id: string; unidadId: string }>();
  const actualizar = useActualizarUnidad(id, unidadId);
  const eliminar = useEliminarUnidad(id, unidadId);
  const subirFoto = useSubirFotoUnidad(id, unidadId);
  const subida = useSubidaFoto((foto) => subirFoto.mutateAsync(foto));
  const { refetch } = useInmueble(id);
  // Solo para decir que cambiar el precio aquí no cambia ese contrato; si no carga, no se dice.
  const contrato = useContratos().data?.find((c) => c.unidad_id === unidadId && esActivo(c));
  const volver = useVolver({ pathname: '/inmueble/[id]', params: { id } });

  return (
    <ConInmueble
      id={id}
      titulo="Editar unidad"
      faltaAlgo={(inmueble) => !inmueble.unidades.some((u) => u.id === unidadId)}
    >
      {(inmueble) => {
        const unidad = inmueble.unidades.find((u) => u.id === unidadId);
        if (!unidad) return null;
        return (
          <FormularioUnidad
            key={unidad.id}
            modo="editar"
            inmueble={inmueble}
            unidad={unidad}
            quienArrienda={contrato ? primerNombre(contrato.inquilino.nombre) : undefined}
            onEditarInmueble={() =>
              router.push({ pathname: '/inmueble/[id]/editar', params: { id } })
            }
            onGuardar={async (cambios) => {
              await actualizar.mutateAsync(cambios);
              volver();
            }}
            encabezado={
              <>
                <SeccionFoto
                  url={unidad.foto_principal_url}
                  claveCache={claveFotoUnidad(unidad.id)}
                  cachePolicy="memory"
                  dibujo={dibujoDeUnidad(unidad.tipo)}
                  descripcion={`Foto de ${unidad.nombre}`}
                  nota={
                    unidad.foto_principal_url
                      ? undefined
                      : 'Es opcional. Mientras no haya foto, usamos este dibujo.'
                  }
                  subida={subida}
                  onElegida={(foto) => void subida.elegir(foto)}
                  alFallarUrl={() => void refetch({ cancelRefetch: false })}
                />
                <FilasFicha inmuebleId={id} unidadId={unidadId} conTitulo={false} />
              </>
            }
            pie={
              <>
                {/* Una unidad parecida se crea copiando esta (todo menos el nombre y la foto). */}
                <Boton
                  titulo="Copiar a otra unidad igual"
                  icono="mas"
                  variante="secundario"
                  onPress={() =>
                    router.push({
                      pathname: '/inmueble/[id]/unidad/nueva',
                      params: { id, desde: unidad.id },
                    })
                  }
                />
                <Eliminar
                  titulo="Eliminar unidad"
                  mensaje="Se eliminará esta unidad y no se puede deshacer. Solo se puede si nunca tuvo contratos."
                  eliminar={() => eliminar.mutateAsync()}
                  alTerminar={() =>
                    router.dismissTo({ pathname: '/inmueble/[id]', params: { id } })
                  }
                />
              </>
            }
          />
        );
      }}
    </ConInmueble>
  );
}
