import { Tabs } from 'expo-router';

import { BarraInferior } from '@/componentes/v6/BarraInferior';
import { PESTANAS_V6_INQUILINO } from '@/componentes/v6/pestanas';
import { colores } from '@/tema';

// Barra inferior del inquilino. El nombre de cada pantalla es la clave de PESTANAS_V6_INQUILINO:
// BarraInferior navega por ese nombre. El acceso por rol lo protege el layout raíz (Stack.Protected).
export default function LayoutPestanas() {
  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colores.fondo } }}
      tabBar={(props) => (
        <BarraInferior
          pestanas={PESTANAS_V6_INQUILINO}
          activa={props.state.routes[props.state.index].name}
          onSeleccionar={(clave) => {
            // SDK 58: la barra recibe navigateToTab(route.key) en lugar de navigation.navigate(nombre).
            const ruta = props.state.routes.find((r) => r.name === clave);
            if (ruta) props.navigateToTab(ruta.key);
          }}
        />
      )}
    >
      <Tabs.Screen name="mi-panel" />
      <Tabs.Screen name="pagos" />
      <Tabs.Screen name="solicitudes" />
      <Tabs.Screen name="mas" />
    </Tabs>
  );
}
