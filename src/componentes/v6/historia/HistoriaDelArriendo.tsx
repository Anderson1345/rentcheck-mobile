// La historia de un arriendo (v6, pantallas 110 y 133), igual para las dos partes: qué pasó, cuándo y quién lo hizo.
// Lo de antes de que existiera el registro lo dice.
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { rutaHistoriaPdf } from '../../../api/historia';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { useHistoria } from '../../../consultas/historia';
import {
  destinoDeEntrada,
  dibujoDeEntrada,
  type FiltroHistoria,
  FILTROS_HISTORIA,
  quienLoHizo,
} from '../../../historia/textos';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { useVolver } from '../../navegacion/useVolver';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { DescargarPdf } from '../DescargarPdf';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { EstadoVacio } from '../EstadoVacio';
import { EntradaDeHistoria } from '../LineaHistoria';
import { BarraOpciones } from '../Opciones';
import { Pantalla } from '../Pantalla';
import { type Arriendo, rutaArriendo } from '../servicios/ConArriendo';

export function HistoriaDelArriendo({ arriendo }: { arriendo: Arriendo }) {
  const { rol, contratoId, lugar, otra } = arriendo;
  const router = useRouter();
  const volver = useVolver(rutaArriendo(arriendo, null));
  const [filtro, setFiltro] = useState<FiltroHistoria>('TODO');
  const [refrescando, setRefrescando] = useState(false);
  const grupo = filtro === 'TODO' ? null : filtro;
  const consulta = useHistoria(rol, contratoId, grupo);
  useRefrescarAlEnfocar(consulta);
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
      cabecera={
        <CabeceraTitulo
          titulo={rol === 'arrendador' ? `Tu arriendo con ${otra}` : 'Tu arriendo'}
          bajada={[lugar, `${otra} ve esta misma historia`].filter(Boolean).join('. ')}
          onVolver={volver}
        />
      }
    >
      <BarraOpciones
        testID="filtro-historia"
        accessibilityLabel="Qué ver de la historia"
        opciones={FILTROS_HISTORIA}
        activa={filtro}
        onCambiar={setFiltro}
      />
      <AvisoSinConexion hayDatos={entradas !== undefined} />
      {entradas === undefined ? (
        consulta.isPending ? (
          <Esqueleto filas={5} />
        ) : (
          <ErrorConReintento que="la historia del arriendo" error={consulta.error} onReintentar={() => void consulta.refetch()} />
        )
      ) : entradas.length === 0 ? (
        <EstadoVacio
          dibujo="cuaderno"
          titulo={filtro === 'TODO' ? 'Todavía no hay historia' : 'De esto no hay nada todavía'}
          detalle="Lo que pase en este arriendo queda aquí, con su fecha."
        />
      ) : (
        <>
          {entradas.map((e, i) => {
            const destino = destinoDeEntrada(e, arriendo);
            return (
              <EntradaDeHistoria
                key={e.id}
                testID={`entrada-${e.id}`}
                dibujo={dibujoDeEntrada(e.tipo)}
                cuando={formatearFechaLarga(e.dia)}
                titulo={e.texto}
                detalle={quienLoHizo(e, rol, otra) ?? undefined}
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
          <DescargarPdf
            ruta={rutaHistoriaPdf(rol, contratoId, grupo)}
            archivo="historia-del-arriendo.pdf"
            detalle={grupo ? 'Solo lo que estás viendo' : 'Toda la historia'}
          />
        </>
      )}
    </Pantalla>
  );
}
