import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import type { SolicitudArrendador } from '@/api/mantenimiento';
import { tituloDeArreglo } from '@/mantenimiento/presentacion';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace, Pildora } from '@/componentes/v6/Acciones';
import { enDosLineas, GrupoDeArreglos, quienYDonde } from '@/componentes/v6/arreglos/FilaDeArreglo';
import { FiltrarArreglos } from '@/componentes/v6/arreglos/FiltrarArreglos';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraMomento } from '@/componentes/v6/Cabeceras';
import { EscenaMomento } from '@/componentes/v6/EscenaMomento';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Cuerpo } from '@/componentes/v6/Textos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useInmuebles } from '@/consultas/inmuebles';
import { useSolicitudes } from '@/consultas/mantenimiento';
import {
  filtrarPorEstado,
  type FiltrosLista,
  filtrosAParametros,
  hayFiltros,
  opcionesDeUnidad,
  ordenarPorUrgencia,
  SIN_FILTROS,
  textoFiltros,
} from '@/mantenimiento/reglas';

/**
 * Arreglos (EA1-C): el más urgente arriba y los demás con la figura de lo que se dañó. Una sola petición, sin estado; la urgencia y la unidad las filtra el
 * servidor. Dos grupos de rutas no pueden compartir URL: el detalle del inquilino es /solicitud/[id] y este,
 * /mantenimiento/[id].
 */
export default function MantenimientoArrendador() {
  const router = useRouter();
  const { unidadId } = useLocalSearchParams<{ unidadId?: string }>();
  const [filtros, setFiltros] = useState<FiltrosLista>({
    ...SIN_FILTROS,
    unidadId: typeof unidadId === 'string' && unidadId !== '' ? unidadId : null,
  });
  const [verFiltros, setVerFiltros] = useState(false);
  const [refrescando, setRefrescando] = useState(false);
  const consulta = useSolicitudes(filtrosAParametros(filtros));
  useRefrescarAlEnfocar(consulta);
  const inmuebles = useInmuebles();
  const unidades = inmuebles.data ? opcionesDeUnidad(inmuebles.data) : [];
  const volver = useVolver('/panel');

  const lista = consulta.data;
  const abiertosPorUrgencia = [
    ...ordenarPorUrgencia(filtrarPorEstado(lista ?? [], 'PENDIENTE')),
    ...ordenarPorUrgencia(filtrarPorEstado(lista ?? [], 'EN_PROCESO')),
  ];
  // Arriba, el que más espera: primero lo que nadie ha empezado.
  const primero = abiertosPorUrgencia.at(0);
  const siguientes = abiertosPorUrgencia.slice(1);
  const sinEmpezar = filtrarPorEstado(siguientes, 'PENDIENTE');
  const enCamino = filtrarPorEstado(siguientes, 'EN_PROCESO');
  const abiertos = abiertosPorUrgencia.length;
  const conFiltros = hayFiltros(filtros);

  const abrir = ({ id }: SolicitudArrendador) =>
    router.push({ pathname: '/mantenimiento/[id]', params: { id } });
  const renovar = () => void consulta.refetch({ cancelRefetch: false });
  const terminados = (
    <Pildora
      titulo="Terminados"
      sobreColor
      accessibilityLabel="Arreglos terminados"
      onPress={() =>
        router.push({
          pathname: '/mantenimiento/terminados',
          params: filtros.unidadId ? { unidadId: filtros.unidadId } : {},
        } as unknown as Href)
      }
    />
  );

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
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        primero ? (
          <EscenaMomento
            testID="primer-arreglo"
            tema="durazno"
            escena="arreglo"
            titulo={enDosLineas(tituloDeArreglo(primero))}
            urgente={primero.urgencia === 'ALTO' ? 'Urgente' : undefined}
            bajada={[quienYDonde(primero), primero.estado === 'EN_PROCESO' ? 'en camino' : null]
              .filter(Boolean)
              .join(', ')}
            onVolver={volver}
            derecha={terminados}
          >
            <Boton titulo="Ver el arreglo" onPress={() => abrir(primero)} />
          </EscenaMomento>
        ) : (
          <CabeceraMomento
            tema="durazno"
            dibujo="herramientas"
            titulo={lista === undefined ? 'Arreglos' : 'Nada por arreglar'}
            onVolver={volver}
            derecha={terminados}
          />
        )
      }
    >
      {conFiltros ? (
        <Grupo testID="filtros-puestos">
          <Cuerpo>{`Solo ves: ${textoFiltros(filtros, unidades)}.`}</Cuerpo>
          <Enlace alInicio titulo="Quitar filtros" onPress={() => setFiltros(SIN_FILTROS)} />
        </Grupo>
      ) : null}

      {lista === undefined ? (
        consulta.isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento que="los arreglos" error={consulta.error} onReintentar={() => void consulta.refetch()} />
        )
      ) : abiertos === 0 ? (
        <EstadoVacio
          dibujo="herramientas"
          titulo={
            conFiltros
              ? 'No hay arreglos con estos filtros'
              : lista.length === 0
                ? 'Aún no te han pedido arreglos'
                : 'Ya los terminaste todos'
          }
          detalle={
            conFiltros
              ? 'Prueba con otra urgencia u otra unidad.'
              : 'Cuando tus inquilinos pidan uno, aparece aquí.'
          }
        />
      ) : null}

      <GrupoDeArreglos testID="sin-empezar" titulo="Sin empezar" arreglos={sinEmpezar} onAbrir={abrir} renovar={renovar} />
      <GrupoDeArreglos testID="en-arreglo" titulo="En camino" arreglos={enCamino} onAbrir={abrir} renovar={renovar} />
      {lista !== undefined ? (
        <Boton
          testID="anotar-arreglo"
          variante="secundario"
          icono="mas"
          titulo="Anotar un arreglo"
          onPress={() => router.push('/mantenimiento/nuevo' as Href)}
        />
      ) : null}
      {lista !== undefined && (abiertos > 1 || conFiltros) ? (
        <Enlace titulo="Filtrar por urgencia o unidad" onPress={() => setVerFiltros(true)} />
      ) : null}
      <FiltrarArreglos
        visible={verFiltros}
        onCerrar={() => setVerFiltros(false)}
        filtros={filtros}
        onCambiar={setFiltros}
        unidades={unidades}
      />
    </Pantalla>
  );
}
