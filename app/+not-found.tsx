import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Marca } from '@/componentes/Marca';
import { Boton } from '@/componentes/v5/Boton';
import { Titular } from '@/componentes/v5/Titular';
import { rutaInicioPorRol } from '@/sesion/rutaInicio';
import { useSesion } from '@/sesion/SesionProvider';
import { fuentes, v5 } from '@/tema';

// Lo que ve quien abre un enlace que de verdad no existe. (Antes también aparecía aquí al iniciar sesión y
// al abrir un enlace de acceso con la sesión abierta; desde RP13-A eso lleva directo al inicio del rol.)
export default function NoEncontrada() {
  const router = useRouter();
  const { estado } = useSesion();
  const { top, bottom } = useSafeAreaInsets();

  function irAlInicio() {
    // Cada rol tiene su propio inicio: la bienvenida solo existe sin sesión (una sola fuente: rutaInicioPorRol).
    router.replace(rutaInicioPorRol(estado));
  }

  return (
    <View style={[estilos.pantalla, { paddingTop: top + 24, paddingBottom: bottom + 16 }]}>
      <Marca />
      <View style={estilos.cuerpo}>
        <Titular>Esta pantalla no está disponible</Titular>
        <Text style={estilos.texto}>El enlace que abriste no sirve en este momento.</Text>
      </View>
      <Boton titulo="Ir al inicio" onPress={irAlInicio} />
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, paddingHorizontal: 22, gap: 16, backgroundColor: v5.colores.crema },
  cuerpo: { flex: 1, justifyContent: 'center', gap: 8 },
  texto: { fontFamily: fuentes.media, fontSize: 16, lineHeight: 23, color: v5.colores.texto },
});
