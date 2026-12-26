import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_500Medium } from '@expo-google-fonts/figtree/500Medium';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold';
import { Figtree_800ExtraBold } from '@expo-google-fonts/figtree/800ExtraBold';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { despertarAlAbrir } from '@/api/alAbrir';
import { establecerManejador401, establecerProveedorToken } from '@/api/cliente';
import { GruposPorSesion } from '@/componentes/navegacion/GruposPorSesion';
import { crearClienteDeConsultas } from '@/consultas/cliente-consultas';
import { borrarBorrador } from '@/contratos/borrador';
import { borrarBorradorExistente } from '@/existente/borrador';
import { almacenSeguro } from '@/sesion/almacen';
import { crearControladorSesion } from '@/sesion/controlador';
import { SesionProvider, useSesion } from '@/sesion/SesionProvider';

// El splash se mantiene hasta que las fuentes (Figtree) estén
// listas y la sesión termine de cargar: así nunca se ve la fuente del sistema ni un parpadeo de la
// pantalla de acceso con una sesión guardada.
void SplashScreen.preventAutoHideAsync();

const clienteDeConsultas = crearClienteDeConsultas();

const controladorSesion = crearControladorSesion({
  almacen: almacenSeguro,
  // Al cerrar sesión no debe quedar en memoria nada del usuario anterior.
  limpiarCache: () => clienteDeConsultas.clear(),
  alCerrarAMano: async () => {
    await Promise.all([borrarBorrador(), borrarBorradorExistente()]);
  },
});
establecerProveedorToken(() => controladorSesion.obtenerToken());
establecerManejador401((tokenEnviado) => controladorSesion.alRecibir401(tokenEnviado));
despertarAlAbrir();

function Navegacion({ fuentesListas }: { fuentesListas: boolean }) {
  const { estado } = useSesion();
  const listo = fuentesListas && estado !== 'cargando';

  useEffect(() => {
    if (listo) void SplashScreen.hideAsync();
  }, [listo]);

  if (!listo) return null;

  // Cada grupo solo existe para su rol y, al cambiar la sesión, lleva al inicio del rol (GruposPorSesion).
  return <GruposPorSesion estado={estado} />;
}

export default function LayoutRaiz() {
  const [fuentesCargadas, errorFuentes] = useFonts({
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
    Figtree_800ExtraBold,
  });
  // Si la carga falla (raro: las fuentes van dentro de la app), se sigue con la fuente del sistema.
  const fuentesListas = fuentesCargadas || errorFuentes !== null;

  return (
    <QueryClientProvider client={clienteDeConsultas}>
      <SesionProvider controlador={controladorSesion}>
        <StatusBar style="dark" />
        <Navegacion fuentesListas={fuentesListas} />
      </SesionProvider>
    </QueryClientProvider>
  );
}
