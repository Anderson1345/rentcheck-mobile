import { Redirect, useLocalSearchParams, type Href } from 'expo-router';

import { ACCIONES, MOMENTOS } from '@/busqueda/acciones';
import { useAbrirAccion } from '@/busqueda/useAbrirAccion';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { Puertas } from '@/componentes/v6/Puertas';

/** Lo que se hace en un momento: «Cambiar un contrato», «Cuando alguien se va»… */
export default function QueHacerEnUnMomento() {
  const { momento } = useLocalSearchParams<{ momento: string }>();
  const volver = useVolver('/que-hacer' as unknown as Href);
  const abrir = useAbrirAccion();
  const cual = MOMENTOS.find((m) => m.clave === momento);
  if (!cual) return <Redirect href={'/que-hacer' as unknown as Href} />;
  return (
    <Pantalla cabecera={<CabeceraTitulo titulo={cual.titulo} onVolver={volver} />}>
      <Puertas
        puertas={ACCIONES.filter((a) => a.momento === cual.clave).map((a) => ({
          clave: a.clave,
          titulo: a.nombre,
          dibujo: a.dibujo,
          onPress: () => abrir(a),
        }))}
      />
    </Pantalla>
  );
}
