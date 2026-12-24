import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { VersionApp } from '@/componentes/VersionApp';
import { useIaActiva } from '@/consultas/capacidades';
import { usePerfil } from '@/consultas/perfil';
import { useSesion } from '@/sesion/SesionProvider';
import { EsqueletoV2 } from '../../v2/EsqueletoV2';
import { Boton } from '../../v6/Boton';
import { CabeceraMomento } from '../../v6/Cabeceras';
import { Fila } from '../../v6/Listas';
import { Grupo, Pantalla } from '../../v6/Pantalla';
import { Apoyo } from '../../v6/Textos';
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
        <EsqueletoV2 filas={2} />
      ) : !perfil && consulta.isError ? (
        <ErrorConReintento error={consulta.error} onReintentar={() => void consulta.refetch()} />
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
      </View>

      <Grupo testID="grupo-sesion">
        <Boton
          titulo="Cerrar sesión"
          variante="secundario"
          icono="salir"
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
