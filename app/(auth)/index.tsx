import { type Href, useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { MENSAJE_SESION_VENCIDA } from '@/api/errores';
import { AccionPrincipal } from '@/componentes/v2/AccionPrincipal';
import { AvisoAcceso } from '@/componentes/v2/acceso/AvisoAcceso';
import { FachadaBienvenida } from '@/componentes/v2/acceso/FachadaBienvenida';
import { PantallaAcceso } from '@/componentes/v2/acceso/PantallaAcceso';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import { useSesion } from '@/sesion/SesionProvider';
import { v2 } from '@/tema';

// La ruta «rol» es nueva: los tipos de rutas (.expo/types, generados al iniciar Expo) la incluyen después.
const RUTA_ROL = '/rol' as Href;
const RUTA_GALERIA_V5 = '/galeria-v5' as Href;

export default function Bienvenida() {
  const router = useRouter();
  const { aviso } = useSesion();

  return (
    <PantallaAcceso
      sinVolver
      pie={
        <View style={estilos.acciones}>
          <View style={estilos.empezar}>
            <AccionPrincipal
              variante="clara"
              titulo="Empezar"
              onPress={() => router.push(RUTA_ROL)}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/login-arrendador')}
            hitSlop={8}
            style={estilos.entrar}
          >
            <TextoV2 variante="enlace" color={v2.colores.yeso} style={estilos.subrayado}>
              Entrar
            </TextoV2>
          </Pressable>
        </View>
      }
    >
      <View style={estilos.marca}>
        <TextoV2 variante="marca" color={v2.colores.yeso}>
          RentCheck
        </TextoV2>
        <TextoV2 variante="etiquetaGrupo" mayusculas color={v2.acceso.textoTer}>
          Arriendos en Colombia
        </TextoV2>
      </View>

      {aviso === 'SESION_VENCIDA' ? (
        <View style={estilos.aviso}>
          <AvisoAcceso mensaje={MENSAJE_SESION_VENCIDA} />
        </View>
      ) : null}

      <FachadaBienvenida />

      <TextoV2 variante="tituloGrande" color={v2.colores.yeso} accessibilityRole="header" style={estilos.titulo}>
        Cada ventana encendida es un arriendo al día.
      </TextoV2>
      <TextoV2 variante="cuerpo" color={v2.acceso.textoSec} style={estilos.subtitulo}>
        Cobra, reporta y guarda recibos sin perseguir a nadie.
      </TextoV2>

      {/* Solo para pruebas: en la app de producción estos enlaces no existen. */}
      {__DEV__ ? (
        <View style={estilos.pruebas}>
          <Pressable accessibilityRole="link" onPress={() => router.push('/diagnostico')} hitSlop={8}>
            <TextoV2 variante="filaSubtitulo" color={v2.acceso.textoTer} style={estilos.subrayado}>
              Diagnóstico
            </TextoV2>
          </Pressable>
          <TextoV2 variante="filaSubtitulo" color={v2.acceso.textoTer}>
            ·
          </TextoV2>
          <Pressable accessibilityRole="link" onPress={() => router.push('/galeria')} hitSlop={8}>
            <TextoV2 variante="filaSubtitulo" color={v2.acceso.textoTer} style={estilos.subrayado}>
              Galería
            </TextoV2>
          </Pressable>
          <TextoV2 variante="filaSubtitulo" color={v2.acceso.textoTer}>
            ·
          </TextoV2>
          <Pressable accessibilityRole="link" onPress={() => router.push(RUTA_GALERIA_V5)} hitSlop={8}>
            <TextoV2 variante="filaSubtitulo" color={v2.acceso.textoTer} style={estilos.subrayado}>
              Galería v5
            </TextoV2>
          </Pressable>
        </View>
      ) : null}
    </PantallaAcceso>
  );
}

const estilos = StyleSheet.create({
  marca: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12 },
  aviso: { marginTop: 16 },
  titulo: { marginTop: 30 },
  subtitulo: { marginTop: 14, lineHeight: 23 },
  acciones: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  empezar: { flex: 1 },
  entrar: { minHeight: 48, justifyContent: 'center' },
  subrayado: { textDecorationLine: 'underline' },
  pruebas: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 20 },
});
