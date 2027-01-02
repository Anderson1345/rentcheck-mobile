import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import type { Inmueble } from '@/api/inmuebles';
import { ConInmueble } from '@/componentes/inmuebles/ConInmueble';
import { Eliminar } from '@/componentes/inmuebles/Eliminar';
import { FormularioInmueble } from '@/componentes/inmuebles/FormularioInmueble';
import { PortadaEditable } from '@/componentes/inmuebles/PortadaEditable';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { useActualizarInmueble, useEliminarInmueble } from '@/consultas/inmuebles';

export default function EditarInmueble() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Al eliminar se deja de consultar: pedirlo otra vez daría 404.
  const [eliminando, setEliminando] = useState(false);

  return (
    <ConInmueble
      id={id}
      titulo="Datos del inmueble"
      habilitada={!eliminando}
      mensajeNoEncontrado="Este inmueble no existe o no tienes acceso a él."
    >
      {(inmueble) => (
        <Datos key={inmueble.id} inmueble={inmueble} alEliminar={setEliminando} />
      )}
    </ConInmueble>
  );
}

function Datos({
  inmueble,
  alEliminar,
}: {
  inmueble: Inmueble;
  alEliminar: (enCurso: boolean) => void;
}) {
  const router = useRouter();
  const actualizar = useActualizarInmueble(inmueble.id);
  const eliminar = useEliminarInmueble(inmueble.id);
  const volver = useVolver('/inmuebles');

  return (
    <FormularioInmueble
      modo="editar"
      valoresIniciales={{
        direccion: inmueble.direccion,
        ciudad: inmueble.ciudad,
        barrio: inmueble.barrio ?? '',
        localidad: inmueble.localidad ?? '',
        matricula_inmobiliaria: inmueble.matricula_inmobiliaria ?? '',
        estrato: inmueble.estrato,
        avaluoCentavos: inmueble.avaluo_catastral_centavos ?? null,
        avaluoAnio: inmueble.avaluo_anio == null ? '' : String(inmueble.avaluo_anio),
      }}
      onGuardar={async (cambios) => {
        await actualizar.mutateAsync(cambios);
        volver();
      }}
      foto={<PortadaEditable inmueble={inmueble} />}
      alFinal={
        <Eliminar
          titulo="Eliminar inmueble"
          mensaje="Se eliminará este inmueble y no se puede deshacer. Solo se puede si no tiene unidades ni documentos."
          explicacion={
            inmueble.unidades.length > 0
              ? 'Para eliminar el inmueble, primero elimina sus unidades (incluida la unidad principal). Solo se puede si nunca tuvieron contratos.'
              : undefined
          }
          eliminar={() => eliminar.mutateAsync()}
          alCambiar={alEliminar}
          alTerminar={() => router.dismissTo('/inmuebles')}
        />
      }
    />
  );
}
