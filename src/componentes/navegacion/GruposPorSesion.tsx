import { Stack } from 'expo-router';

import { rutaInicioPorRol } from '../../sesion/rutaInicio';
import type { EstadoSesion } from '../../sesion/tipos';
import { v6 } from '../../tema';

/**
 * Los grupos de rutas de la app, cada uno solo para su estado de sesión (Stack.Protected).
 *
 * `redirectTo` en cada uno es lo que lleva a la persona al inicio de su rol cuando la sesión cambia o cuando
 * llega a una ruta que no le toca: iniciar sesión → /panel o /mi-panel; cerrar sesión (o sesión vencida) → la
 * bienvenida. Sin él, Expo Router usa como destino la ruta del primer grupo permitido ("/(arrendador)"), que
 * no tiene pantalla propia, y se ve +not-found (RP13-A). El destino sale siempre de `rutaInicioPorRol`.
 *
 * «(portal)» es público: buscar y ver un anuncio no piden sesión, y quien arrienda también puede abrir uno desde un enlace
 * (EA3, R33). Lo que necesita cuenta está en el grupo de cada rol.
 */
export function GruposPorSesion({ estado }: { estado: EstadoSesion }) {
  const inicio = rutaInicioPorRol(estado);
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: v6.colores.fondo } }}>
      <Stack.Protected guard={estado === 'anonimo'} redirectTo={inicio}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={estado === 'arrendador'} redirectTo={inicio}>
        <Stack.Screen name="(arrendador)" />
      </Stack.Protected>
      <Stack.Protected guard={estado === 'inquilino'} redirectTo={inicio}>
        <Stack.Screen name="(inquilino)" />
      </Stack.Protected>
      <Stack.Screen name="(portal)" />
    </Stack>
  );
}
