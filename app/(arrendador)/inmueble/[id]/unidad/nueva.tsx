import { useLocalSearchParams, useRouter } from 'expo-router';

import { ConInmueble } from '@/componentes/inmuebles/ConInmueble';
import { FormularioUnidad } from '@/componentes/inmuebles/FormularioUnidad';
import { rutaUnidad } from '@/componentes/v6/inmuebles/puertas';
import { AvisoV6 } from '@/componentes/v6/Listas';
import { useCrearUnidad } from '@/consultas/inmuebles';
import { valoresDeUnidad } from '@/unidades/esquemas';

/**
 * Nueva unidad. Con `?desde=<unidadId>` (Duplicar unidad, R2-A) llega con los campos de esa unidad del
 * mismo inmueble, salvo el nombre (vacío y enfocado) y la foto (no se copia). Guardar es una creación
 * normal: misma validación y mismo endpoint. La unidad de origen sale del inmueble ya cargado (caché) o
 * se carga con él.
 */
export default function NuevaUnidad() {
  const router = useRouter();
  const { id, desde } = useLocalSearchParams<{ id: string; desde?: string }>();
  const crear = useCrearUnidad(id);

  return (
    <ConInmueble id={id} titulo="Agrega una unidad">
      {(inmueble) => {
        const origen =
          typeof desde === 'string' ? inmueble.unidades.find((u) => u.id === desde) : undefined;
        const duplicando = typeof desde === 'string' && desde !== '';
        return (
          <FormularioUnidad
            modo="crear"
            inmueble={inmueble}
            valoresIniciales={origen ? { ...valoresDeUnidad(origen), nombre: '' } : undefined}
            encabezado={
              <>
                {duplicando && origen ? (
                  <AvisoV6
                    dibujo="llave"
                    titulo={`Es una copia de ${origen.nombre}`}
                    texto="Revisa los datos y escribe el nombre de la nueva unidad."
                  />
                ) : null}
                {duplicando && !origen ? (
                  <AvisoV6
                    dibujo="llave"
                    titulo="No encontramos la unidad para copiar"
                    texto="Completa los datos de la nueva unidad."
                  />
                ) : null}
              </>
            }
            onEditarInmueble={() =>
              router.push({ pathname: '/inmueble/[id]/editar', params: { id } })
            }
            onCrear={async (cuerpo, conFotos) => {
              const nueva = await crear.mutateAsync({ datos: cuerpo, deAntes: inmueble.unidades });
              if (conFotos) router.replace(rutaUnidad(id, nueva.id, 'fotos'));
              else if (router.canGoBack()) router.back();
              else router.replace({ pathname: '/inmueble/[id]', params: { id } });
            }}
          />
        );
      }}
    </ConInmueble>
  );
}
