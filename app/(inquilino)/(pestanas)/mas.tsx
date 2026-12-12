import { EtiquetaGrupo } from '@/componentes/v2/EtiquetaGrupo';
import { Fila } from '@/componentes/v2/Fila';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import { useRouter } from 'expo-router';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { SeccionInquilino as Superficie } from '@/componentes/v2/inquilino/BaseInquilino';
import { VersionApp } from '@/componentes/VersionApp';
import { useIaActiva } from '@/consultas/capacidades';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { useLectorIa } from '@/preferencias/lectorIa';
import { useSesion } from '@/sesion/SesionProvider';
import { espaciado, fuentes, v2, v5 } from '@/tema';

// "Más" del inquilino (rediseño R4-B): filas agrupadas con icono (tu cuenta: Mi perfil y Mis contratos)
// y "Cerrar sesión" al final, en su propio grupo. Cerrar sesión no pide confirmación (hoy no la pide).
// El Asistente (ASIS-A1) va en su propio grupo y solo se muestra si el servidor tiene la IA activa.
export default function MasInquilino() {
  const router = useRouter();
  const iaActiva = useIaActiva();
  const lector = useLectorIa();
  const { cerrarSesion } = useSesion();
  const { limpiar } = useContratoSeleccionado();

  return (
    <View style={estilos.pantalla}>
      <View style={estilos.cabecera}>
        <TextoV2 variante="tituloPantalla" accessibilityRole="header">Más</TextoV2>
      </View>
      <View style={estilos.cuerpo}>
        {iaActiva ? (
          <View testID="grupo-asistente" style={estilos.grupo}>
            <EtiquetaGrupo>Ayuda</EtiquetaGrupo>
            <Superficie relleno="ninguno">
              <Fila
                titulo="Asistente"
                subtitulo="Pregunta por tus pagos y tu contrato" derecha="→"
                onPress={() => router.push('/asistente')}
              />
            </Superficie>
          </View>
        ) : null}
        <View testID="grupo-cuenta" style={estilos.grupo}>
          <EtiquetaGrupo>Tu cuenta</EtiquetaGrupo>
          <Superficie relleno="ninguno">
            <Fila
              titulo="Mi perfil"
              subtitulo="Nombre, teléfono y foto de tu cédula" derecha="→"
              onPress={() => router.push('/mi-perfil')}
            />
            <Fila
              titulo="Mis contratos"
              subtitulo="Cambia de contrato o agrega otro con su código" derecha="→"
              onPress={() => router.push('/mis-contratos')}
            />
          </Superficie>
        </View>
        {iaActiva ? (
          <View testID="grupo-lector-ia" style={estilos.grupo}>
            <EtiquetaGrupo>Comprobantes</EtiquetaGrupo>
            <Superficie relleno="ninguno">
              <View style={estilos.fila}>
                <View style={estilos.textos}>
                  <Text style={estilos.titulo}>Leer comprobantes con IA</Text>
                  <Text style={estilos.detalle}>
                    Llena el monto y la fecha a partir de la foto
                  </Text>
                </View>
                <Switch
                  accessibilityLabel="Leer comprobantes con IA"
                  value={lector.activo ?? true}
                  disabled={lector.activo === null}
                  onValueChange={lector.cambiar}
                  trackColor={{ true: v5.colores.tinta, false: v5.colores.campoBorde }}
                  style={estilos.interruptor}
                />
              </View>
            </Superficie>
          </View>
        ) : null}
        <View testID="grupo-sesion">
          <Superficie relleno="ninguno">
            <Fila
              titulo="Cerrar sesión"
              onPress={() => {
                // El contrato elegido es de esta cuenta: se olvida antes de salir.
                limpiar();
                void cerrarSesion();
              }}
            />
          </Superficie>
        </View>
        <VersionApp />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  cabecera: { paddingTop: 22, paddingHorizontal: 22, gap: 4 },
  pantalla: { flex: 1, backgroundColor: v2.colores.yeso },
  cuerpo: { flex: 1, paddingHorizontal: 22, paddingTop: 16, gap: espaciado.lg },
  grupo: { gap: espaciado.xs },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaciado.sm,
    minHeight: 64,
    paddingHorizontal: espaciado.md,
    paddingVertical: espaciado.sm,
  },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  titulo: { fontFamily: fuentes.negrita, fontSize: 16, color: v2.colores.tinta },
  detalle: { fontFamily: fuentes.media, fontSize: 14, color: v2.colores.textoTer },
  interruptor: { minHeight: v5.medidas.areaTactil, minWidth: v5.medidas.areaTactil },
});
