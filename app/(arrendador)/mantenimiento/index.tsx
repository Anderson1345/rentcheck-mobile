import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import type { SolicitudArrendador } from '@/api/mantenimiento';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace, Pildora } from '@/componentes/v6/Acciones';
import {
  enDosLineas,
  FilaDeArreglo,
  ImagenDeArreglo,
  quienYDonde,
} from '@/componentes/v6/arreglos/FilaDeArreglo';
import { FiltrarArreglos } from '@/componentes/v6/arreglos/FiltrarArreglos';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraMomento } from '@/componentes/v6/Cabeceras';
import { PendientePrincipal } from '@/componentes/v6/Listas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Cuerpo, Seccion } from '@/componentes/v6/Textos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useInmuebles } from '@/consultas/inmuebles';
import { useSolicitudes } from '@/consultas/mantenimiento';
import { textoHace } from '@/inquilino/miPanel';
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
 * Arreglos por hacer (v6, pantalla 32). Una sola petición, sin estado; la urgencia y la unidad las filtra el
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
  const sinEmpezar = ordenarPorUrgencia(filtrarPorEstado(lista ?? [], 'PENDIENTE'));
  const enArreglo = filtrarPorEstado(lista ?? [], 'EN_PROCESO');
  const [primero, ...siguientes] = sinEmpezar;
  const abiertos = sinEmpezar.length + enArreglo.length;
  const urgentes = [...sinEmpezar, ...enArreglo].filter((s) => s.urgencia === 'ALTO').length;
  const conFiltros = hayFiltros(filtros);

  const abrir = ({ id }: SolicitudArrendador) =>
    router.push({ pathname: '/mantenimiento/[id]', params: { id } });
  const renovar = () => void consulta.refetch({ cancelRefetch: false });
  const fila = (s: SolicitudArrendador) => (
    <FilaDeArreglo key={s.id} arreglo={s} renovar={renovar} onPress={() => abrir(s)} />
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
        <CabeceraMomento
          tema="durazno"
          dibujo="herramientas"
          titulo={
            lista === undefined
              ? 'Arreglos'
              : abiertos === 0
                ? 'Nada por arreglar'
                : `${abiertos} ${abiertos === 1 ? 'arreglo' : 'arreglos'} por hacer`
          }
          bajada={
            urgentes > 0 ? `${urgentes} ${urgentes === 1 ? 'es urgente' : 'son urgentes'}` : undefined
          }
          onVolver={volver}
          derecha={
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
          }
        />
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

      {primero ? (
        <Grupo>
          <Seccion>Primero este</Seccion>
          <PendientePrincipal
            testID="primer-arreglo"
            titulo={enDosLineas(primero.descripcion)}
            detalle={`${quienYDonde(primero)}, ${textoHace(primero.creado_en)}`}
            imagen={<ImagenDeArreglo arreglo={primero} tamano={72} renovar={renovar} />}
          >
            <Boton titulo="Ver el arreglo" onPress={() => abrir(primero)} />
          </PendientePrincipal>
        </Grupo>
      ) : null}
      {siguientes.length > 0 ? (
        <Grupo testID="sin-empezar">
          <Seccion>Sin empezar</Seccion>
          {siguientes.map(fila)}
        </Grupo>
      ) : null}
      {enArreglo.length > 0 ? (
        <Grupo testID="en-arreglo">
          <Seccion>Ya los estás arreglando</Seccion>
          {enArreglo.map(fila)}
        </Grupo>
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
