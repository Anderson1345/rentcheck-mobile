import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { anularEnlace, type Enlace } from '@/api/enlaces';
import { esRutaDesconocida } from '@/api/errores';
import { Aviso } from '@/componentes/Aviso';
import { confirmarAccion } from '@/componentes/contratos/AccionesContrato';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace as Accion, Pildora } from '@/componentes/v6/Acciones';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { AvisoV6, Fila } from '@/componentes/v6/Listas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Seccion } from '@/componentes/v6/Textos';
import { useEspacioJusto } from '@/componentes/v6/useEspacioJusto';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useEnlaces } from '@/consultas/enlaces';
import { useEnvio } from '@/consultas/useEnvio';
import {
  detalleDeEnlace,
  grupoDeEnlace,
  type GrupoDeEnlaces,
  tituloDeEnlace,
} from '@/pagos/enlaces';

const GRUPOS: readonly [GrupoDeEnlaces, string][] = [
  ['abiertos', 'Todavía abren'],
  ['respondidos', 'Ya respondieron'],
  ['cerrados', 'Ya no abren'],
];

/** Con más que estos en un grupo, el resto espera detrás de «Ver todos». */
const A_LA_VISTA = 10;

// Los enlaces privados que se enviaron (v6, pantalla 152). La dirección no se vuelve a ver: solo cómo va cada uno y anularlo.
export default function EnlacesQueEnviaste() {
  const router = useRouter();
  const volver = useVolver('/quien-ve' as Href);
  const consulta = useEnlaces();
  const justo = useEspacioJusto();
  const envio = useEnvio('arrendador');
  const [anulando, setAnulando] = useState<string | null>(null);
  const [todos, setTodos] = useState<GrupoDeEnlaces[]>([]);
  const [refrescando, setRefrescando] = useState(false);
  useRefrescarAlEnfocar(consulta);
  const { data, error, isPending, refetch } = consulta;

  async function arrastrar() {
    setRefrescando(true);
    try {
      await refetch();
    } finally {
      setRefrescando(false);
    }
  }

  function anular(e: Enlace) {
    confirmarAccion(
      'Anular el enlace',
      'Quien lo tenga ya no podrá abrirlo. Si hace falta, creas otro.',
      'Anular',
      () => {
        setAnulando(e.id);
        void envio
          .enviar(async () => {
            const anulado = await anularEnlace(e.id);
            await refetch();
            return anulado;
          })
          .finally(() => setAnulando(null));
      },
      true,
    );
  }

  return (
    <Pantalla
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        <CabeceraTitulo
          titulo="Enlaces que enviaste"
          bajada="Quien los tenga ve solo eso, sin entrar a tu cuenta"
          onVolver={volver}
        />
      }
    >
      <AvisoSinConexion hayDatos={data !== undefined} />
      {envio.error ? <Aviso mensaje={envio.error} /> : null}
      {data === undefined ? (
        isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento que="los enlaces que enviaste" error={error} onReintentar={() => void refetch()} />
        )
      ) : data.length === 0 ? (
        <EstadoVacio
          dibujo="enlace"
          titulo="Aún no has enviado enlaces"
          detalle="Abre un recibo y toca «Enviar por enlace»."
        />
      ) : (
        GRUPOS.map(([grupo, titulo]) => {
          const suyos = data.filter((e) => grupoDeEnlace(e) === grupo);
          if (suyos.length === 0) return null;
          const visibles = todos.includes(grupo) ? suyos : suyos.slice(0, A_LA_VISTA);
          return (
            <Grupo key={grupo} testID={`enlaces-${grupo}`}>
              <Seccion>{titulo}</Seccion>
              {visibles.map((e) => {
                const pagoId = e.pago?.id;
                return (
                  <View key={e.id} style={[estilos.linea, justo && estilos.apilada]}>
                    <Fila
                      testID={`enlace-${e.id}`}
                      style={justo ? undefined : estilos.fila}
                      dibujo="enlace"
                      titulo={tituloDeEnlace(e)}
                      detalle={detalleDeEnlace(e)}
                      onPress={
                        pagoId
                          ? () => router.push({ pathname: '/pago/[id]', params: { id: pagoId } } as Href)
                          : undefined
                      }
                    />
                    {grupo === 'abiertos' ? (
                      <Pildora
                        titulo={anulando === e.id ? 'Anulando…' : 'Anular'}
                        accessibilityLabel={`Anular el enlace. ${tituloDeEnlace(e)}`}
                        deshabilitado={envio.enviando}
                        style={justo ? estilos.debajo : undefined}
                        onPress={() => anular(e)}
                      />
                    ) : null}
                  </View>
                );
              })}
              {visibles.length < suyos.length ? (
                <Accion
                  alInicio
                  titulo={`Ver los ${suyos.length}`}
                  onPress={() => setTodos((t) => [...t, grupo])}
                />
              ) : null}
            </Grupo>
          );
        })
      )}
      {data === undefined && error && esRutaDesconocida(error) ? null : (
        <AvisoV6
          dibujo="candado"
          titulo="No muestran cédulas ni direcciones"
          texto="Y dejan de servir solos. La dirección no se puede volver a ver: si hace falta, creas otro."
        />
      )}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  linea: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  fila: { flex: 1 },
  apilada: { flexDirection: 'column', alignItems: 'stretch', gap: 8 },
  /** A la altura del texto de la fila. */
  debajo: { alignSelf: 'flex-start', marginLeft: 84 },
});
