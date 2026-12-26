import { type Href, useRouter } from 'expo-router';
import { View } from 'react-native';

import { VersionApp } from '@/componentes/VersionApp';
import { useIaActiva } from '@/consultas/capacidades';
import { usePerfil } from '@/consultas/perfil';
import { useSesion } from '@/sesion/SesionProvider';
import { Esqueleto } from '../Esqueleto';
import { Boton } from '../Boton';
import { CabeceraMomento } from '../Cabeceras';
import { Fila } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { Apoyo } from '../Textos';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { ErrorConReintento } from '../ErrorConReintento';
import { TarjetaLlave } from '../TarjetaLlave';

/** Cuenta (v6, pantalla 35): dónde te pagan, tu perfil y salir. Arreglos, Ingresos, Avisos y Asistente están en Inicio y Pagos. */
export function CuentaArrendador() {
  const router = useRouter();
  const { cerrarSesion } = useSesion();
  const consulta = usePerfil();
  const { data: perfil } = consulta;
  const iaActiva = useIaActiva();
  const editar = () => router.push('/perfil');

  return (
    <Pantalla
      enPestana
      cabecera={
        <CabeceraMomento
          tema="ambarSuave"
          raiz="Cuenta"
          dibujo="cedula"
          titulo={perfil?.nombre.trim() || 'Tu cuenta'}
          bajada="Arrendador"
        />
      }
    >
      <AvisoSinConexion hayDatos={perfil !== undefined} />
      {perfil?.llave_breb ? (
        <Grupo>
          <TarjetaLlave ceja="Aquí te pagan" llave={perfil.llave_breb} titular="Tu llave Bre-B" />
          <Apoyo>
            Tus inquilinos la ven mientras su contrato está activo o les quede algo por pagar.
          </Apoyo>
        </Grupo>
      ) : null}
      {!perfil && consulta.isPending ? (
        <Esqueleto filas={2} />
      ) : !perfil && consulta.isError ? (
        <ErrorConReintento que="tu cuenta" error={consulta.error} onReintentar={() => void consulta.refetch()} />
      ) : null}

      <View testID="grupo-cuenta">
        {perfil && !perfil.llave_breb ? (
          <Fila
            dibujo="llave"
            titulo="Agrega tu llave Bre-B"
            detalle="Para que te paguen más fácil"
            onPress={editar}
          />
        ) : null}
        <Fila
          dibujo="lapiz"
          titulo="Mi perfil"
          detalle="Nombre, cédula y llave Bre-B"
          onPress={editar}
        />
        <Fila
          testID="ver-enlaces"
          dibujo="enlace"
          titulo="Enlaces que enviaste"
          detalle="Recibos para ver sin cuenta"
          onPress={() => router.push('/enlaces' as unknown as Href)}
        />
        <Fila
          testID="tus-datos"
          dibujo="candado"
          titulo="Tus datos"
          detalle="Descargarlos, tus sesiones y cerrar la cuenta"
          onPress={() => router.push('/tus-datos' as Href)}
        />
        <Fila
          testID="avisos-celular"
          dibujo="campana"
          titulo="Avisos al celular"
          detalle="Escoge cuáles quieres"
          onPress={() => router.push('/avisos-celular' as Href)}
        />
      </View>

      <Grupo testID="grupo-sesion">
        <Boton
          titulo="Cerrar sesión"
          variante="secundario"
          onPress={() => void cerrarSesion()}
        />
        <Apoyo>
          {iaActiva
            ? 'El asistente usa IA y solo consulta; no cambia nada.'
            : 'El asistente está desactivado.'}
        </Apoyo>
        <VersionApp />
      </Grupo>
    </Pantalla>
  );
}
