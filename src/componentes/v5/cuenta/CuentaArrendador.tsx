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
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { BotonTexto } from '../BotonTexto';
import { FilaNavegacion } from '../FilaNavegacion';
import { TarjetaLlave } from '../TarjetaLlave';
import { Titular } from '../Titular';
import { Identidad } from './Identidad';

export function CuentaArrendador() {
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const { cerrarSesion } = useSesion();
  const consultaPerfil = usePerfil();
  const { data: perfil } = consultaPerfil;
  const { data: panel } = usePanelArrendador();
  const iaActiva = useIaActiva();

  const abiertos = panel?.pendientes?.solicitudes_abiertas?.total;
  const anio = panel?.anio;
  const editar = () => router.push('/perfil');

  return (
    <ScrollView
      style={estilos.pantalla}
      contentContainerStyle={[estilos.contenido, { paddingTop: top + 20 }]}
      showsVerticalScrollIndicator={false}
    >
      <AvisoSinConexion hayDatos={perfil !== undefined} />
      <Identidad
        rol="Arrendador"
        nombre={perfil?.nombre}
        correo={perfil?.correo}
        telefono={perfil?.telefono}
      >
        <BotonTexto titulo="Editar perfil" onPress={editar} />
      </Identidad>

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
          <FilaNavegacion titulo="Agrega tu llave Bre-B" onPress={editar} />
        ) : null}
        <Text style={estilos.nota}>
          Tus inquilinos la ven mientras su contrato está activo o les quede algo por pagar.
        </Text>
      </View>

      <View style={estilos.seccion} testID="grupo-trabajo">
        <Titular nivel="seccion">Herramientas</Titular>
        <View>
          <FilaNavegacion
            titulo="Arreglos"
            detalle={abiertos == null ? undefined : abiertos + ' abiertos'}
            onPress={() => router.push('/mantenimiento')}
          />
          <FilaNavegacion
            titulo="Ingresos del año"
            detalle={
              anio
                ? centavosAPesosTexto(anio.total_actual_centavos) + ' en ' + anio.anio
                : undefined
            }
            onPress={() => router.push('/ingresos')}
          />
          {iaActiva ? (
            <FilaNavegacion
              titulo="Asistente"
              detalle="Pregunta por tus pagos y contratos"
              onPress={() => router.push('/asistente-arrendador')}
            />
          ) : null}
        </View>
      </View>

      <View style={estilos.seccion} testID="grupo-cuenta">
        <Titular nivel="seccion">Datos y seguridad</Titular>
        <View>
          <FilaNavegacion titulo="Mi perfil" detalle="Nombre, teléfono y cédula" onPress={editar} />
          <FilaNavegacion
            titulo="Avisos"
            detalle="Comprobantes, vencimientos y arreglos"
            onPress={() => router.push('/alertas-arrendador')}
          />
        </View>
      </View>

      <View style={estilos.seccion}>
        <Titular nivel="seccion">Privacidad e IA</Titular>
        <Text style={estilos.nota}>
          {iaActiva
            ? 'El asistente usa IA y solo consulta; no cambia nada.'
            : 'El asistente está desactivado.'}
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
  seccion: { gap: 10 },
  nota: { color: v5.colores.texto, fontFamily: fuentes.media, fontSize: 14, lineHeight: 20 },
});
