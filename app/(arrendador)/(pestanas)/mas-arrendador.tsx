import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EtiquetaGrupo } from '@/componentes/v2/EtiquetaGrupo';
import { Fila } from '@/componentes/v2/Fila';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import { VersionApp } from '@/componentes/VersionApp';
import { useIaActiva } from '@/consultas/capacidades';
import { useSesion } from '@/sesion/SesionProvider';
import { v2 } from '@/tema';

// "Más" del arrendador (RD3-4, como el del inquilino): título sobre el fondo yeso, grupos de filas finas con
// flecha (tu trabajo: Mantenimiento y Asistente; tu cuenta: Mi perfil) y "Cerrar sesión" al final, en su
// propio grupo. Cerrar sesión no pide confirmación (hoy no la pide). El Asistente (ASIS-A1) solo se muestra
// si el servidor tiene la IA activa; vive en "Más" para no tocar la barra inferior.
export default function MasArrendador() {
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const { cerrarSesion } = useSesion();
  const iaActiva = useIaActiva();

  return (
    <View style={[estilos.pantalla, { paddingTop: top + 24 }]}>
      <TextoV2 variante="tituloPantalla" accessibilityRole="header" style={estilos.titulo}>
        Más
      </TextoV2>
      <View style={estilos.cuerpo}>
        <View testID="grupo-trabajo">
          <EtiquetaGrupo>Tu trabajo</EtiquetaGrupo>
          <Fila
            titulo="Mantenimiento"
            subtitulo="Solicitudes de tus inquilinos"
            derecha="→"
            onPress={() => router.push('/mantenimiento')}
          />
          {iaActiva ? (
            <Fila
              titulo="Asistente"
              subtitulo="Pregunta por tus pagos y contratos"
              derecha="→"
              onPress={() => router.push('/asistente-arrendador')}
            />
          ) : null}
        </View>
        <View testID="grupo-cuenta">
          <EtiquetaGrupo>Tu cuenta</EtiquetaGrupo>
          <Fila
            titulo="Mi perfil"
            subtitulo="Nombre, teléfono y cédula"
            derecha="→"
            onPress={() => router.push('/perfil')}
          />
        </View>
        <View testID="grupo-sesion">
          <Fila titulo="Cerrar sesión" sinSeparador onPress={() => void cerrarSesion()} />
        </View>
        <VersionApp />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v2.colores.yeso, paddingHorizontal: 22 },
  titulo: { fontSize: 34, letterSpacing: -1.3 },
  cuerpo: { flex: 1, paddingTop: 18, gap: 26 },
});
