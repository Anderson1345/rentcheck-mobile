import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/componentes/Boton';
import { CabeceraTinta, ContenidoBajoCabecera } from '@/componentes/CabeceraTinta';
import { Marca } from '@/componentes/Marca';
import { Texto } from '@/componentes/Texto';
import { rutaInicioPorRol } from '@/sesion/rutaInicio';
import { useSesion } from '@/sesion/SesionProvider';
import { colores, espaciado } from '@/tema';

// Lo que ve quien abre un enlace que de verdad no existe. (Antes también aparecía aquí al iniciar sesión y
// al abrir un enlace de acceso con la sesión abierta; desde RP13-A eso lleva directo al inicio del rol.)
export default function NoEncontrada() {
  const router = useRouter();
  const { estado } = useSesion();
  const { bottom } = useSafeAreaInsets();

  function irAlInicio() {
    // Cada rol tiene su propio inicio: la bienvenida solo existe sin sesión (una sola fuente: rutaInicioPorRol).
    router.replace(rutaInicioPorRol(estado));
  }

  return (
    <View style={estilos.pantalla}>
      <CabeceraTinta conSolapa style={estilos.cabecera}>
        <Marca tamano="mediana" />
      </CabeceraTinta>
      <ContenidoBajoCabecera style={[estilos.cuerpo, { paddingBottom: bottom + espaciado.md }]}>
        <Texto variante="titulo" accessibilityRole="header">
          Esta pantalla no está disponible
        </Texto>
        <Texto variante="cuerpo" color={colores.textoSecundario}>
          El enlace que abriste no sirve en este momento.
        </Texto>
        <Boton titulo="Ir al inicio" ancho="completo" onPress={irAlInicio} />
      </ContenidoBajoCabecera>
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  cabecera: { flex: 1, justifyContent: 'flex-end' },
  cuerpo: { gap: espaciado.md, paddingTop: espaciado.xl },
});
