// Una pantalla del portal. Si el servidor lo apagó (o no lo tiene), dice «Ahora no está disponible» y ofrece volver (R32).
// Mientras no se sabe, la pantalla sigue: ya tiene su forma de decir que está cargando o que no hay conexión.
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useEstadoPortal } from '../../../consultas/capacidades';
import { rutaInicioPorRol } from '../../../sesion/rutaInicio';
import { useSesion } from '../../../sesion/SesionProvider';
import { v6 } from '../../../tema';
import { useVolver } from '../../navegacion/useVolver';
import { Boton } from '../Boton';
import { CabeceraMomento } from '../Cabeceras';
import { Pantalla } from '../Pantalla';

export function PortalNoDisponible() {
  const { estado } = useSesion();
  const volver = useVolver(rutaInicioPorRol(estado));
  return (
    <Pantalla
      testID="portal-no-disponible"
      cabecera={
        <CabeceraMomento
          tema="gris"
          dibujo="letrero"
          titulo="Ahora no está disponible"
          bajada="Buscar y publicar lugares vuelve más adelante."
        />
      }
      pie={<Boton titulo="Volver" onPress={volver} />}
    />
  );
}

/** Para una pantalla suelta. */
export function ConPortal({ children }: { children: ReactNode }) {
  return useEstadoPortal() === 'apagado' ? <PortalNoDisponible /> : <>{children}</>;
}

/** Para un layout: el navegador sigue montado, debajo, para no perder a dónde iba. */
export function SobrePortal({ children }: { children: ReactNode }) {
  const apagado = useEstadoPortal() === 'apagado';
  return (
    <View style={estilos.todo}>
      {/* Lo de debajo no se ve, no se toca y el lector de pantalla no lo dice. */}
      <View
        style={estilos.todo}
        pointerEvents={apagado ? 'none' : 'auto'}
        accessibilityElementsHidden={apagado}
        importantForAccessibility={apagado ? 'no-hide-descendants' : 'auto'}
      >
        {children}
      </View>
      {apagado ? (
        <View style={estilos.encima} accessibilityViewIsModal>
          <PortalNoDisponible />
        </View>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  todo: { flex: 1 },
  encima: { ...StyleSheet.absoluteFill, backgroundColor: v6.colores.fondo },
});
