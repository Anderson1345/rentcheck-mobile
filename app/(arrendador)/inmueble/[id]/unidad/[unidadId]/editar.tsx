import { useLocalSearchParams, useRouter } from 'expo-router';

import { ConInmueble } from '@/componentes/inmuebles/ConInmueble';
import { Eliminar } from '@/componentes/inmuebles/Eliminar';
import { FormularioUnidad } from '@/componentes/inmuebles/FormularioUnidad';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace } from '@/componentes/v6/Acciones';
import { rutaUnidad } from '@/componentes/v6/inmuebles/puertas';
import { Tira } from '@/componentes/v6/Tira';
import { useContratos } from '@/consultas/contratos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useFicha } from '@/consultas/ficha';
import { useActualizarUnidad, useEliminarUnidad } from '@/consultas/inmuebles';
import { esActivo } from '@/contratos/lectura';
import { esFicha, faltanAntesDeArrendar, textoFaltan } from '@/ficha/reglas';
import { primerNombre } from '@/pagos/presentacion';

/** Los datos de una unidad, ya respondidos. Las fotos están en Fotos, y lo que incluye, en su propia página. */
export default function DatosDeLaUnidad() {
  const router = useRouter();
  const { id, unidadId, campo } = useLocalSearchParams<{ id: string; unidadId: string; campo?: string }>();
  const actualizar = useActualizarUnidad(id, unidadId);
  const eliminar = useEliminarUnidad(id, unidadId);
  const contratos = useContratos().data;
  const contrato = contratos?.find(
    (c) => c.unidad_id === unidadId && (esActivo(c) || c.estado === 'PROGRAMADO'),
  );
  const volver = useVolver(rutaUnidad(id, unidadId));

  return (
    <ConInmueble
      id={id}
      titulo="Datos"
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
            bajada={contratos && !contrato ? 'Todavía está libre' : inmueble.direccion}
            contrato={
              contrato && {
                quien: primerNombre(contrato.inquilino.nombre),
                canonCentavos: contrato.canon_centavos,
                conPrecio: campo === 'canon',
              }
            }
            onEditarInmueble={() =>
              router.push({ pathname: '/inmueble/[id]/editar', params: { id } })
            }
            onGuardar={async (cambios) => {
              await actualizar.mutateAsync(cambios);
              volver();
            }}
            pie={
              <>
                <LoQuePreguntan inmuebleId={id} unidadId={unidadId} libre={!contrato} />
                {/* Una unidad parecida se crea copiando esta (todo menos el nombre y las fotos). */}
                <Enlace
                  titulo="Copiar a otra unidad igual"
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

const TITULO = 'Lo que preguntan antes de arrendar';

/** Libre, a la vista con lo que falta. Con alguien viviendo ahí se usa poco. Un servidor viejo no la tiene. */
function LoQuePreguntan({
  inmuebleId,
  unidadId,
  libre,
}: {
  inmuebleId: string;
  unidadId: string;
  libre: boolean;
}) {
  const router = useRouter();
  const consulta = useFicha(inmuebleId, unidadId);
  useRefrescarAlEnfocar(consulta);
  if (!esFicha(consulta.data)) return null;
  const abrir = () => router.push(rutaUnidad(inmuebleId, unidadId, 'ficha'));
  if (!libre) return <Enlace titulo={TITULO} onPress={abrir} />;
  const faltan = faltanAntesDeArrendar(consulta.data).length;
  return (
    <Tira
      testID="lo-que-preguntan"
      dibujo="letrero"
      fondo="azulSuave"
      titulo={TITULO}
      dato={faltan > 0 ? textoFaltan(faltan) : undefined}
      tono="azul"
      onPress={abrir}
    />
  );
}
