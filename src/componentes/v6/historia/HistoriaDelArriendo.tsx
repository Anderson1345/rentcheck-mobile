// La historia de un arriendo (v6, pantallas 110 y 133), igual para las dos partes, y la del lugar con todos sus arriendos:
// qué pasó, cuándo y quién lo hizo. Lo de antes de que existiera el registro lo dice.
import { type Href, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';

import { type EntradaHistoria, type GrupoHistoria, rutaHistoriaPdf } from '../../../api/historia';
import { useContratos } from '../../../consultas/contratos';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { useHistoria } from '../../../consultas/historia';
import { esCerrado } from '../../../contratos/lectura';
import {
  destinoDeEntrada,
  dibujoDeEntrada,
  type FiltroHistoria,
  FILTROS_HISTORIA,
  quienLoHizo,
} from '../../../historia/textos';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { DescargarPdf } from '../DescargarPdf';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { EstadoVacio } from '../EstadoVacio';
import { rutaUnidad } from '../inmuebles/puertas';
import { EntradaDeHistoria } from '../LineaHistoria';
import { BarraOpciones } from '../Opciones';
import { Pantalla } from '../Pantalla';
import { type Arriendo, rutaArriendo } from '../servicios/ConArriendo';

/** Lo que trae una consulta de a páginas, sea de un arriendo o de un lugar. */
interface ConsultaDeHistoria<E> {
  data?: { pages: { items: E[] }[] };
  isPending: boolean;
  error: unknown;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  refetch: () => Promise<unknown>;
  fetchNextPage: () => Promise<unknown>;
}

interface PropsLinea<E> {
  titulo: string;
  bajada: string;
  onVolver: () => void;
  filtro: FiltroHistoria;
  onFiltrar: (filtro: FiltroHistoria) => void;
  consulta: ConsultaDeHistoria<E>;
  /** «la historia del arriendo». */
  que: string;
  vacio: string;
  destinoDe: (e: E) => Href | null;
  detalleDe: (e: E) => string | null;
  /** Después de lo que pasó. */
  alFinal?: ReactNode;
}

export function LineaDeTiempo<E extends EntradaHistoria>({
  titulo,
  bajada,
  onVolver,
  filtro,
  onFiltrar,
  consulta,
  que,
  vacio,
  destinoDe,
  detalleDe,
  alFinal,
}: PropsLinea<E>) {
  const router = useRouter();
  const [refrescando, setRefrescando] = useState(false);
  const paginas = consulta.data?.pages;
  const entradas = paginas?.every((p) => Array.isArray(p?.items))
    ? paginas.flatMap((p) => p.items)
    : undefined;

  async function arrastrar() {
    setRefrescando(true);
    try {
      await consulta.refetch();
    } finally {
      setRefrescando(false);
    }
  }

  return (
    <Pantalla
      testID="historia"
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={<CabeceraTitulo titulo={titulo} bajada={bajada} onVolver={onVolver} />}
    >
      <BarraOpciones
        testID="filtro-historia"
        accessibilityLabel="Qué ver de la historia"
        opciones={FILTROS_HISTORIA}
        activa={filtro}
        onCambiar={onFiltrar}
      />
      <AvisoSinConexion hayDatos={entradas !== undefined} />
      {entradas === undefined ? (
        consulta.isPending ? (
          <Esqueleto filas={5} />
        ) : (
          <ErrorConReintento
            que={que}
            error={consulta.error}
            onReintentar={() => void consulta.refetch()}
          />
        )
      ) : (
        <>
          {entradas.length === 0 ? (
            <EstadoVacio
              dibujo="cuaderno"
              titulo={
                filtro === 'TODO' ? 'Todavía no hay historia' : 'De esto no hay nada todavía'
              }
              detalle={vacio}
            />
          ) : null}
          {entradas.map((e, i) => {
            const destino = destinoDe(e);
            return (
              <EntradaDeHistoria
                key={e.id}
                testID={`entrada-${e.id}`}
                dibujo={dibujoDeEntrada(e.tipo)}
                cuando={formatearFechaLarga(e.dia)}
                titulo={e.texto}
                detalle={detalleDe(e) ?? undefined}
                ultima={i === entradas.length - 1 && !consulta.hasNextPage}
                onPress={destino ? () => router.push(destino) : undefined}
              />
            );
          })}
          {consulta.isFetchNextPageError ? (
            <ErrorConReintento
              que="lo más viejo de la historia"
              error={consulta.error}
              onReintentar={() => void consulta.fetchNextPage()}
            />
          ) : consulta.hasNextPage ? (
            <Boton
              testID="ver-mas-historia"
              variante="secundario"
              titulo="Ver más"
              cargando={consulta.isFetchingNextPage}
              tituloCargando="Buscando…"
              onPress={() => void consulta.fetchNextPage()}
            />
          ) : null}
          {entradas.length > 0 || filtro === 'TODO' ? alFinal : null}
        </>
      )}
    </Pantalla>
  );
}

export const grupoDe = (filtro: FiltroHistoria): GrupoHistoria | null =>
  filtro === 'TODO' ? null : filtro;

export function HistoriaDelArriendo({ arriendo }: { arriendo: Arriendo }) {
  const { rol, contratoId, lugar, otra, inmuebleId, unidadId } = arriendo;
  const router = useRouter();
  const volver = useVolver(rutaArriendo(arriendo, null));
  const [filtro, setFiltro] = useState<FiltroHistoria>('TODO');
  const grupo = grupoDe(filtro);
  const consulta = useHistoria(rol, contratoId, grupo);
  useRefrescarAlEnfocar(consulta);
  // Solo quien arrienda sabe quién vivió antes, y solo si hubo alguien.
  const huboOtros =
    useContratos(rol === 'arrendador').data?.some(
      (c) => c.unidad_id === unidadId && c.id !== contratoId && esCerrado(c),
    ) ?? false;
  const hay = (consulta.data?.pages[0]?.items?.length ?? 0) > 0;

  return (
    <LineaDeTiempo
      titulo={rol === 'arrendador' ? `Tu arriendo con ${otra}` : 'Tu arriendo'}
      bajada={[lugar, `${otra} ve esta misma historia`].filter(Boolean).join('. ')}
      onVolver={volver}
      filtro={filtro}
      onFiltrar={setFiltro}
      consulta={consulta}
      que="la historia del arriendo"
      vacio="Lo que pase en este arriendo queda aquí, con su fecha."
      destinoDe={(e) => destinoDeEntrada(e, arriendo)}
      detalleDe={(e) => quienLoHizo(e, rol, otra)}
      alFinal={
        <>
          {hay ? (
            <DescargarPdf
              ruta={rutaHistoriaPdf(rol, contratoId, grupo)}
              archivo="historia-del-arriendo.pdf"
              detalle={grupo ? 'Solo lo que estás viendo' : 'Toda la historia'}
            />
          ) : null}
          {huboOtros && inmuebleId ? (
            <Enlace
              testID="arriendos-anteriores"
              titulo="Arriendos anteriores"
              onPress={() => router.push(rutaUnidad(inmuebleId, unidadId, 'historia'))}
            />
          ) : null}
        </>
      }
    />
  );
}
