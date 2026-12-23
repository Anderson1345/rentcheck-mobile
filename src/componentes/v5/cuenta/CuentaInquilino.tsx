// «Más» del inquilino (v5, como la Cuenta del arrendador): quién es, sus datos y contratos, el asistente y el
// lector de comprobantes (solo si el servidor tiene la IA activa) y, al final, cerrar sesión, que no pide
// confirmación. El nombre sale del perfil y, mientras llega o si falla, de la sesión.
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { VersionApp } from '@/componentes/VersionApp';
import { useIaActiva } from '@/consultas/capacidades';
import { usePerfilInquilino } from '@/consultas/inquilino';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { useLectorIa } from '@/preferencias/lectorIa';
import { useSesion } from '@/sesion/SesionProvider';
import { v5 } from '@/tema';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { FilaNavegacion } from '../FilaNavegacion';
import { estilosInquilino } from '../inquilino/estilos';
import { Titular } from '../Titular';
import { Identidad } from './Identidad';

export function CuentaInquilino() {
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const iaActiva = useIaActiva();
  const lector = useLectorIa();
  const { usuario, cerrarSesion } = useSesion();
  const { limpiar } = useContratoSeleccionado();
  const { data: perfil } = usePerfilInquilino();

  return (
    <ScrollView
      style={estilos.pantalla}
      contentContainerStyle={[estilos.contenido, { paddingTop: top + 20 }]}
      showsVerticalScrollIndicator={false}
    >
      <AvisoSinConexion hayDatos={perfil !== undefined} />
      <Identidad
        rol="Inquilino"
        nombre={perfil?.nombre ?? usuario?.nombre}
        correo={perfil?.correo ?? usuario?.correo}
        telefono={perfil?.telefono}
      />

      <View testID="grupo-cuenta" style={estilos.seccion}>
        <Titular nivel="seccion">Tu cuenta</Titular>
        <View>
          <FilaNavegacion
            titulo="Mi perfil"
            detalle="Nombre, teléfono y foto de tu cédula"
            onPress={() => router.push('/mi-perfil')}
          />
          <FilaNavegacion
            titulo="Mis contratos"
            detalle="Cambia de contrato o agrega otro con su código"
            onPress={() => router.push('/mis-contratos')}
          />
        </View>
      </View>

      {iaActiva ? (
        <View testID="grupo-asistente" style={estilos.seccion}>
          <Titular nivel="seccion">Ayuda</Titular>
          <FilaNavegacion
            titulo="Asistente"
            detalle="Pregunta por tus pagos y tu contrato"
            onPress={() => router.push('/asistente')}
          />
        </View>
      ) : null}
      {iaActiva ? (
        <View testID="grupo-lector-ia" style={estilos.seccion}>
          <Titular nivel="seccion">Comprobantes</Titular>
          <View style={estilos.interruptor}>
            <View style={estilos.textos}>
              <Text style={estilosInquilino.fuerte}>Leer comprobantes con IA</Text>
              <Text style={estilosInquilino.nota}>
                Llena el monto y la fecha a partir de la foto
              </Text>
            </View>
            <Switch
              accessibilityLabel="Leer comprobantes con IA"
              value={lector.activo ?? true}
              disabled={lector.activo === null}
              onValueChange={lector.cambiar}
              trackColor={{ true: v5.colores.tinta, false: v5.colores.campoBorde }}
              style={estilos.control}
            />
          </View>
        </View>
      ) : null}

      <View testID="grupo-sesion" style={estilos.seccion}>
        <Boton
          titulo="Cerrar sesión"
          variante="linea"
          onPress={() => {
            // El contrato elegido es de esta cuenta: se olvida antes de salir.
            limpiar();
            void cerrarSesion();
          }}
        />
        <VersionApp />
      </View>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v5.colores.crema },
  contenido: { paddingHorizontal: 22, paddingBottom: 24, gap: 24 },
  seccion: { gap: 10 },
  interruptor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 64,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: v5.colores.divisor,
  },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  control: { minHeight: v5.medidas.areaTactil, minWidth: v5.medidas.areaTactil },
});
