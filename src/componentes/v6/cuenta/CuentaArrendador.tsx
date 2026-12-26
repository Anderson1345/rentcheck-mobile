import { type Href, useRouter } from 'expo-router';

import { VersionApp } from '@/componentes/VersionApp';
import { usePerfil } from '@/consultas/perfil';
import { useSesion } from '@/sesion/SesionProvider';
import { Enlace } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { CabeceraMomento } from '../Cabeceras';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { Grupo, Pantalla } from '../Pantalla';
import { Puertas } from '../Puertas';
import { TarjetaLlave } from '../TarjetaLlave';
import { Tira } from '../Tira';

/** Cuenta (EA1-C): dónde te pagan y tres puertas. Enlaces y Tus datos están en «Quién ve lo tuyo». */
export function CuentaArrendador() {
  const router = useRouter();
  const { cerrarSesion } = useSesion();
  const consulta = usePerfil();
  const { data: perfil } = consulta;
  const editar = () => router.push('/perfil');

  return (
    <Pantalla
      enPestana
      cabecera={
        <CabeceraMomento
          tema="ambar"
          raiz="Cuenta"
          dibujo="cedula"
          titulo={perfil?.nombre.trim() || 'Tu cuenta'}
        />
      }
    >
      <AvisoSinConexion hayDatos={perfil !== undefined} />
      {perfil?.llave_breb ? (
        <TarjetaLlave ceja="Aquí te pagan" llave={perfil.llave_breb} />
      ) : perfil ? (
        <Tira
          testID="agregar-llave"
          dibujo="llave"
          titulo="Agrega tu llave Bre-B"
          dato="Para que te paguen más fácil"
          tono="azul"
          onPress={editar}
        />
      ) : consulta.isPending ? (
        <Esqueleto filas={2} />
      ) : consulta.isError ? (
        <ErrorConReintento que="tu cuenta" error={consulta.error} onReintentar={() => void consulta.refetch()} />
      ) : null}

      <Puertas
        testID="grupo-cuenta"
        porFila={3}
        puertas={[
          { clave: 'perfil', dibujo: 'lapiz', titulo: 'Mi perfil', onPress: editar },
          {
            clave: 'avisos',
            dibujo: 'campana',
            titulo: 'Avisos',
            onPress: () => router.push('/avisos-celular' as Href),
          },
          {
            clave: 'quien-ve',
            dibujo: 'candado',
            titulo: 'Quién ve lo tuyo',
            onPress: () => router.push('/quien-ve' as Href),
          },
        ]}
      />

      <Grupo testID="grupo-sesion">
        <Enlace titulo="Cerrar sesión" onPress={() => void cerrarSesion()} />
        <VersionApp />
      </Grupo>
    </Pantalla>
  );
}
