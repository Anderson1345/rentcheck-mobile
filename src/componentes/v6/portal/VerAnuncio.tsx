import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useGuardar } from '../../../consultas/guardados';
import { useAnuncio } from '../../../consultas/portal';
import { codigoDeAnuncio } from '../../../portal/anuncio';
import { caminoAnuncio, rutaAnuncio, rutaCharla } from '../../../portal/rutas';
import { useSesion } from '../../../sesion/SesionProvider';
import { Aviso } from '../../Aviso';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { Icono } from '../Icono';
import { Pantalla } from '../Pantalla';
import { CuerpoDelAnuncio } from './CuerpoDelAnuncio';
import { FotosDelAnuncio } from './FotosDelAnuncio';
import { HistoriaEnElAnuncio } from './HistoriaDelLugar';
import { NoSeVe, porQueNoSeVe } from './NoSeVe';
import { respaldoDeAnuncio } from './rutas';

/** Un anuncio. Abre desde la lista o desde un enlace, con cualquier sesión y sin ella. */
export function VerAnuncio() {
  const codigo = codigoDeAnuncio(useLocalSearchParams<{ codigo?: string }>().codigo);
  const router = useRouter();
  const { estado } = useSesion();
  const volver = useVolver(respaldoDeAnuncio(estado));
  const { consulta, renovar } = useAnuncio(codigo);
  const guardar = useGuardar(caminoAnuncio(codigo ?? ''));
  const [refrescando, setRefrescando] = useState(false);
  const { data: anuncio, error, isPending, refetch } = consulta;

  // Uno que se dejó de ver mientras se miraba tampoco se sigue mostrando.
  const porque = porQueNoSeVe(codigo, error);
  if (porque) return <NoSeVe porque={porque} />;
  if (anuncio === undefined) {
    return (
      <Pantalla testID="anuncio" cabecera={<CabeceraTitulo titulo="El anuncio" onVolver={volver} />}>
        {isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento que="el anuncio" error={error} onReintentar={() => void refetch()} />
        )}
      </Pantalla>
    );
  }

  const guardado = guardar.enCamino[anuncio.codigo] ?? anuncio.contigo?.guardado ?? false;
  const conversacion = anuncio.contigo?.conversacion_id ?? null;
  const arrastrar = async () => {
    setRefrescando(true);
    try {
      await refetch();
    } finally {
      setRefrescando(false);
    }
  };
  return (
    <Pantalla
      testID="anuncio"
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        <FotosDelAnuncio
          anuncio={anuncio}
          onVolver={volver}
          corazon={guardar.sePuede ? { guardado, onPress: () => guardar.tocar(anuncio, guardado) } : undefined}
          onVerTodas={() => router.push(rutaAnuncio(anuncio.codigo, 'fotos'))}
          renovar={renovar}
        />
      }
      pie={
        estado === 'arrendador' ? undefined : conversacion ? (
          <Boton titulo="Ver la conversación" onPress={() => router.push(rutaCharla('inquilino', conversacion))} />
        ) : (
          <Boton
            titulo="Preguntar o pedir visita"
            onPress={() => router.push(rutaAnuncio(anuncio.codigo, 'preguntar'))}
          />
        )
      }
    >
      <AvisoSinConexion hayDatos />
      {guardar.error ? <Aviso mensaje={guardar.error} /> : null}
      <CuerpoDelAnuncio anuncio={anuncio} />
      <HistoriaEnElAnuncio anuncio={anuncio} />
      {estado === 'arrendador' ? null : (
        <View style={estilos.reportar}>
          <Icono nombre="bandera" />
          <Enlace
            titulo="Reportar este anuncio"
            onPress={() => router.push(rutaAnuncio(anuncio.codigo, 'reportar'))}
            style={estilos.sinEncoger}
          />
        </View>
      )}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  reportar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  sinEncoger: { flexShrink: 1 },
});
