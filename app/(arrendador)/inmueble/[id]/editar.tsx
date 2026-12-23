import { useLocalSearchParams } from 'expo-router';

import { ConInmueble } from '@/componentes/inmuebles/ConInmueble';
import { FormularioInmueble } from '@/componentes/inmuebles/FormularioInmueble';
import { useVolver } from '@/componentes/v5/PantallaV5';
import { useActualizarInmueble } from '@/consultas/inmuebles';

export default function EditarInmueble() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const actualizar = useActualizarInmueble(id);
  const volver = useVolver('/inmuebles');

  return (
    <ConInmueble
      id={id}
      titulo="Editar inmueble"
      mensajeNoEncontrado="Este inmueble no existe o no tienes acceso a él."
    >
      {(inmueble) => (
        <FormularioInmueble
          key={inmueble.id}
          modo="editar"
          valoresIniciales={{
            direccion: inmueble.direccion,
            ciudad: inmueble.ciudad,
            matricula_inmobiliaria: inmueble.matricula_inmobiliaria,
            estrato: inmueble.estrato,
            avaluoCentavos: inmueble.avaluo_catastral_centavos ?? null,
            avaluoAnio: inmueble.avaluo_anio == null ? '' : String(inmueble.avaluo_anio),
          }}
          onGuardar={async (cambios) => {
            await actualizar.mutateAsync(cambios);
            volver();
          }}
        />
      )}
    </ConInmueble>
  );
}
