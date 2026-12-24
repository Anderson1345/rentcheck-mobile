import { useRouter } from 'expo-router';

import { Boton } from '@/componentes/v6/Boton';
import { CabeceraMomento } from '@/componentes/v6/Cabeceras';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { rutaInicioPorRol } from '@/sesion/rutaInicio';
import { useSesion } from '@/sesion/SesionProvider';

// Lo que ve quien abre un enlace que de verdad no existe. (Antes también aparecía aquí al iniciar sesión y
// al abrir un enlace de acceso con la sesión abierta; desde RP13-A eso lleva directo al inicio del rol.)
export default function NoEncontrada() {
  const router = useRouter();
  const { estado } = useSesion();

  function irAlInicio() {
    // Cada rol tiene su propio inicio: la bienvenida solo existe sin sesión (una sola fuente: rutaInicioPorRol).
    router.replace(rutaInicioPorRol(estado));
  }

  return (
    <Pantalla
      cabecera={
        <CabeceraMomento
          tema="gris"
          dibujo="portal"
          titulo="Esta pantalla no está disponible"
          bajada="El enlace que abriste no sirve en este momento."
        />
      }
      pie={<Boton titulo="Ir al inicio" onPress={irAlInicio} />}
    />
  );
}
