import { useRouter } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { mensajeDeError } from '@/api/errores';
import { VersionApp } from '@/componentes/VersionApp';
import { useIaActiva } from '@/consultas/capacidades';
import { usePanelArrendador } from '@/consultas/panel';
import { usePerfil } from '@/consultas/perfil';
import { useSesion } from '@/sesion/SesionProvider';
import { fuentes, v5 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { Boton } from '../Boton';
import { BotonTexto } from '../BotonTexto';
import { Ceja } from '../Ceja';
import { Cifra } from '../Cifra';
import { FilaLibro } from '../FilaLibro';
import { TarjetaLlave } from '../TarjetaLlave';
import { Titular } from '../Titular';

export function CuentaArrendador() {
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const { cerrarSesion } = useSesion();
  const consultaPerfil = usePerfil();
  const { data: perfil } = consultaPerfil;
  const { data: panel } = usePanelArrendador();
  const iaActiva = useIaActiva();

  const nombre = perfil?.nombre.trim();
  const iniciales = nombre?.split(/\s+/).slice(0, 2)
    .map((palabra) => Array.from(palabra)[0]).join('').toLocaleUpperCase('es-CO');
  const abiertos = panel?.pendientes?.solicitudes_abiertas?.total;
  const anio = panel?.anio;
  const editar = () => router.push('/perfil');

  return (
    <ScrollView
      style={estilos.pantalla}
      contentContainerStyle={[estilos.contenido, { paddingTop: top + 20 }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={estilos.perfil}>
        {iniciales ? (
          <View style={estilos.avatar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Cifra tamano={24} fuerte color={v5.colores.ambar}>{iniciales}</Cifra>
          </View>
        ) : null}
        <View style={estilos.identidad}>
          <Ceja>Arrendador</Ceja>
          <Titular>{nombre || 'Cuenta'}</Titular>
          {perfil?.correo ? <Cifra tamano={13}>{perfil.correo}</Cifra> : null}
          {perfil?.telefono ? <Cifra tamano={13}>{perfil.telefono}</Cifra> : null}
          <BotonTexto titulo="Editar perfil" onPress={editar} />
        </View>
      </View>

      {!perfil && consultaPerfil.isPending ? (
        <ActivityIndicator color={v5.colores.tinta} accessibilityLabel="Cargando perfil" />
      ) : !perfil && consultaPerfil.isError ? (
        <View style={estilos.seccion}>
          <Text accessibilityRole="alert" style={estilos.nota}>
            {mensajeDeError(consultaPerfil.error)}
          </Text>
          <BotonTexto titulo="Reintentar perfil" onPress={() => void consultaPerfil.refetch()} />
        </View>
      ) : null}

      <View style={estilos.seccion}>
        <Titular nivel="seccion">Dónde te pagan</Titular>
        {perfil?.llave_breb ? (
          <TarjetaLlave llave={perfil.llave_breb} titular={perfil.nombre} />
        ) : perfil ? (
          <FilaLibro ventana="fuera" mes="Agrega tu llave Bre-B" estado="" onPress={editar}
            accessibilityLabel="Agrega tu llave Bre-B" />
        ) : null}
        <Text style={estilos.nota}>
          Tus inquilinos la ven mientras su contrato está activo o les quede algo por pagar.
        </Text>
      </View>

      <View style={estilos.seccion} testID="grupo-trabajo">
        <Titular nivel="seccion">Herramientas</Titular>
        <View>
          <FilaLibro ventana="fuera" mes="Arreglos" estado={abiertos == null ? '' : abiertos + ' abiertos'}
            accessibilityLabel={abiertos == null ? 'Arreglos' : 'Arreglos, ' + abiertos + ' abiertos'}
            onPress={() => router.push('/mantenimiento')} />
          <FilaLibro ventana="fuera" mes="Ingresos del año"
            estado={anio ? centavosAPesosTexto(anio.total_actual_centavos) + ' en ' + anio.anio : ''}
            accessibilityLabel="Ingresos del año" onPress={() => router.push('/ingresos')} />
          {iaActiva ? (
            <FilaLibro ventana="fuera" mes="Asistente" estado="Pregunta por tus pagos y contratos"
              accessibilityLabel="Asistente" onPress={() => router.push('/asistente-arrendador')} />
          ) : null}
        </View>
      </View>

      <View style={estilos.seccion} testID="grupo-cuenta">
        <Titular nivel="seccion">Datos y seguridad</Titular>
        <View>
          <FilaLibro ventana="fuera" mes="Mi perfil" estado="Nombre, teléfono y cédula"
            accessibilityLabel="Mi perfil" onPress={editar} />
          <FilaLibro ventana="fuera" mes="Avisos" estado="Comprobantes, vencimientos y arreglos"
            accessibilityLabel="Avisos" onPress={() => router.push('/alertas-arrendador')} />
        </View>
      </View>

      <View style={estilos.seccion}>
        <Titular nivel="seccion">Privacidad e IA</Titular>
        <Text style={estilos.nota}>
          {iaActiva ? 'El asistente usa IA y solo consulta; no cambia nada.' : 'El asistente está desactivado.'}
        </Text>
      </View>

      <View style={estilos.seccion} testID="grupo-sesion">
        <Boton titulo="Cerrar sesión" variante="linea" onPress={() => void cerrarSesion()} />
        <VersionApp />
      </View>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v5.colores.crema },
  contenido: { paddingHorizontal: 22, paddingBottom: 24, gap: 24 },
  perfil: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  identidad: { flex: 1, minWidth: 0, gap: 4 },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: v5.colores.tinta,
  },
  seccion: { gap: 10 },
  nota: { color: v5.colores.texto, fontFamily: fuentes.media, fontSize: 14, lineHeight: 20 },
});
