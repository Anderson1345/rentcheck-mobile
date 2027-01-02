import { Tabs } from 'expo-router';
import { useEffect, useRef } from 'react';

import { BarraInferior } from '@/componentes/v6/BarraInferior';
import {
  PESTANAS_V6_BUSCA,
  PESTANAS_V6_INQUILINO,
  PESTANAS_V6_VIVE,
  type PestanaV6,
} from '@/componentes/v6/pestanas';
import { mensajesSinLeer, useConversaciones } from '@/consultas/conversaciones';
import { type JuegoDePestanas, useJuegoDePestanas } from '@/inquilino/juegoDePestanas';
import { v6 } from '@/tema';

const PESTANAS: Record<JuegoDePestanas, readonly PestanaV6[]> = {
  siempre: PESTANAS_V6_INQUILINO,
  vive: PESTANAS_V6_VIVE,
  busca: PESTANAS_V6_BUSCA,
};
/** Al vivir en arriendo, Guardados y Mensajes se abren desde Buscar. */
const DENTRO_DE_BUSCAR = ['guardados', 'mensajes'];

interface PropsBarra {
  state: { index: number; routes: { name: string; key: string }[] };
  navigateToTab: (key: string) => void;
}

// Qué pestañas salen lo dice useJuegoDePestanas; todas las pantallas existen siempre, así que cambiar de juego no cierra
// la que se está viendo.
function Barra({ state, navigateToTab }: PropsBarra) {
  const { juego, seSabe } = useJuegoDePestanas();
  const pestanas = PESTANAS[juego];
  const conversaciones = useConversaciones('inquilino', { habilitada: juego === 'busca' && seSabe });
  const actual = state.routes[state.index].name;
  const ir = (clave: string) => {
    // SDK 58: la barra recibe navigateToTab(route.key) en lugar de navigation.navigate(nombre).
    const ruta = state.routes.find((r) => r.name === clave);
    if (ruta) navigateToTab(ruta.key);
  };

  // Sin contrato ni «Mi arriendo» se empieza en Buscar. Solo al cambiar de juego: desde «Mis contratos» se puede volver a
  // abrir el inicio de uno que ya terminó.
  const antes = useRef<JuegoDePestanas | null>(null);
  useEffect(() => {
    if (!seSabe || antes.current === juego) return;
    antes.current = juego;
    if (juego === 'busca' && !pestanas.some((p) => p.clave === actual)) ir('buscar-arriendo');
    if (juego === 'siempre' && !pestanas.some((p) => p.clave === actual)) ir('mi-panel');
  });

  return (
    <BarraInferior
      pestanas={pestanas}
      activa={juego === 'vive' && DENTRO_DE_BUSCAR.includes(actual) ? 'buscar-arriendo' : actual}
      onSeleccionar={ir}
      insignias={juego === 'busca' ? { mensajes: mensajesSinLeer(conversaciones.data) } : undefined}
    />
  );
}

// Barra inferior del inquilino. El nombre de cada pantalla es la clave de su pestaña: BarraInferior navega por ese nombre.
// El acceso por rol lo protege el layout raíz (Stack.Protected).
export default function LayoutPestanas() {
  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: v6.colores.fondo } }}
      tabBar={(props) => <Barra state={props.state} navigateToTab={(key) => props.navigateToTab(key)} />}
    >
      <Tabs.Screen name="mi-panel" />
      <Tabs.Screen name="pagos" />
      <Tabs.Screen name="solicitudes" />
      <Tabs.Screen name="buscar-arriendo" />
      <Tabs.Screen name="guardados" />
      <Tabs.Screen name="mensajes" />
      <Tabs.Screen name="mas" />
    </Tabs>
  );
}
