import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ContratoResumen } from '@/api/contratos';
import { Enlace, Pildora } from '@/componentes/v6/Acciones';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraMomento } from '@/componentes/v6/Cabeceras';
import { CampoBuscar } from '@/componentes/v6/CampoBuscar';
import { Caras } from '@/componentes/v6/Caras';
import { caraDeContrato } from '@/componentes/v6/contratos/caraDeContrato';
import { FilasDeContratos } from '@/componentes/v6/contratos/FilaContrato';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { useBorradorContrato } from '@/componentes/v6/nuevo-contrato/useBorradorContrato';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { PorTandas } from '@/componentes/v6/PorTandas';
import { Cuerpo, Seccion } from '@/componentes/v6/Textos';
import { Tira } from '@/componentes/v6/Tira';
import { useContratos } from '@/consultas/contratos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useInmuebles } from '@/consultas/inmuebles';
import {
  buscarContratos,
  esActivo,
  esCerrado,
  filtrarContratos,
  type FiltroContratos,
} from '@/contratos/lectura';
import { quedoAMedias } from '@/contratos/presentacion';
import { useBorradorExistente } from '@/existente/useBorradorExistente';
import { mesDelPeriodo } from '@/pagos/presentacion';

/** Los enlaces que traen ?filtro= muestran solo ese grupo. */
const SOLO: Record<FiltroContratos, { titulo: string; vacio: string }> = {
  ACTIVOS: { titulo: 'Activos', vacio: 'No hay contratos activos.' },
  EN_MORA: { titulo: 'Con saldo vencido', vacio: 'Ningún contrato tiene saldo vencido.' },
  SIN_VINCULAR: {
    titulo: 'Aún no han entrado',
    vacio: 'Todos los inquilinos ya entraron con su código.',
  },
  PROGRAMADOS: { titulo: 'Por empezar', vacio: 'No hay contratos por empezar.' },
  FINALIZADOS: { titulo: 'Terminados', vacio: 'No hay contratos terminados.' },
};

/** Debajo del nombre, solo lo que falta para que empiece o para que entre. */
const loQueFalta = (c: ContratoResumen) =>
  c.estado === 'PROGRAMADO'
    ? `Desde ${mesDelPeriodo(c.fecha_inicio)}`
    : c.vinculado
      ? undefined
      : 'No ha entrado';

// Contratos: uno nuevo o el que quedó a medias, y las personas con contrato. Buscar encuentra también los terminados,
// que tienen su página. No pide el estado de cuenta de cada uno.
export default function ContratosArrendador() {
  const router = useRouter();
  const consulta = useContratos();
  const { data, isPending, error, refetch } = consulta;
  // Solo para la foto de cada unidad; sin ella va su dibujo.
  const inmuebles = useInmuebles();
  const { filtro: filtroRuta } = useLocalSearchParams<{ filtro?: string }>();
  // Un filtro que llega por la ruta manda hasta que la persona pide ver todos.
  const [quitado, setQuitado] = useState<string | undefined>(undefined);
  const solo =
    filtroRuta && filtroRuta in SOLO && filtroRuta !== quitado
      ? (filtroRuta as FiltroContratos)
      : null;
  const [buscando, setBuscando] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [refrescando, setRefrescando] = useState(false);
  useRefrescarAlEnfocar(consulta);
  const { borrador } = useBorradorContrato();
  const { borrador: existente } = useBorradorExistente();

  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([refetch(), inmuebles.refetch()]);
    } finally {
      setRefrescando(false);
    }
  }

  const contratos = data ?? [];
  const casas = inmuebles.data ?? [];
  const buscado = busqueda.trim();
  const abrir = (id: string) => router.push({ pathname: '/contrato/[id]', params: { id } });
  const renovar = async (unidadId: string) =>
    (await inmuebles.refetch()).data
      ?.flatMap((i) => i.unidades ?? [])
      .find((u) => u.id === unidadId)?.foto_principal_url ?? null;

  function mostrar(lista: readonly ContratoResumen[]) {
    const vigentes = lista.filter((c) => !esCerrado(c));
    const cerrados = lista.filter(esCerrado);
    return (
      <>
        {vigentes.length > 0 ? (
          <PorTandas filas={vigentes}>
            {(aLaVista) => (
              <Caras
                testID="personas"
                caras={aLaVista.map((c) => {
                  const cara = caraDeContrato(c, casas);
                  const dato = loQueFalta(c);
                  return {
                    ...cara,
                    dato,
                    tono: 'azul' as const,
                    accessibilityLabel: [cara.accessibilityLabel, dato].filter(Boolean).join(', '),
                    renovar: () => renovar(c.unidad_id),
                    onPress: () => abrir(c.id),
                  };
                })}
              />
            )}
          </PorTandas>
        ) : null}
        {cerrados.length > 0 ? (
          <FilasDeContratos contratos={cerrados} casas={casas} renovar={renovar} onElegir={abrir} />
        ) : null}
      </>
    );
  }

  let lista = null;
  if (data === undefined) {
    lista = isPending ? (
      <Esqueleto filas={4} />
    ) : (
      <ErrorConReintento que="tus contratos" error={error} onReintentar={() => void refetch()} />
    );
  } else if (contratos.length === 0) {
    lista = (
      <EstadoVacio
        dibujo="contrato"
        titulo="Aún no tienes contratos"
        detalle="Haz el primero para arrendar una de tus unidades."
      />
    );
  } else {
    // Los que están por empezar van después de los que ya rigen.
    const vigentes = [
      ...contratos.filter(esActivo),
      ...contratos.filter((c) => c.estado === 'PROGRAMADO'),
    ];
    const deUnGrupo = buscarContratos(solo ? filtrarContratos(contratos, solo) : contratos, busqueda);
    const aLaVista = solo || buscado ? deUnGrupo : vigentes;
    const titulo = solo
      ? SOLO[solo].titulo
      : buscado
        ? 'Lo que encontramos'
        : vigentes.some(esActivo) || vigentes.length === 0
          ? 'Activos'
          : 'Por empezar';
    lista = (
      <>
        <View testID="lista-contratos" style={estilos.lista}>
          <View style={estilos.titulo}>
            <Seccion style={estilos.crece}>{titulo}</Seccion>
            {buscando ? null : (
              <Pildora
                testID="buscar-contrato"
                titulo="Buscar"
                icono="lupa"
                onPress={() => setBuscando(true)}
              />
            )}
          </View>
          {buscando ? (
            <CampoBuscar
              autoFocus
              indicacion="Persona o unidad"
              accessibilityLabel="Buscar"
              valor={busqueda}
              onCambiar={setBusqueda}
            />
          ) : null}
          {aLaVista.length > 0 ? (
            mostrar(aLaVista)
          ) : (
            <Cuerpo>
              {buscado ? `Nada coincide con «${buscado}».` : SOLO[solo ?? 'ACTIVOS'].vacio}
            </Cuerpo>
          )}
        </View>
        {solo ? (
          <Enlace titulo="Ver todos los contratos" onPress={() => setQuitado(filtroRuta)} />
        ) : contratos.some(esCerrado) && !buscado ? (
          <Enlace
            testID="ver-terminados"
            titulo="Ver los terminados"
            onPress={() => router.push('/contratos-terminados' as unknown as Href)}
          />
        ) : null}
      </>
    );
  }

  const deBorrador = borrador
    ? borrador.datos.modoInquilino === 'existente'
      ? contratos.find((c) => c.inquilino.id === borrador.datos.inquilinoId)?.inquilino.nombre
      : borrador.datos.nombre
    : undefined;
  const deExistente = existente?.datos.inquilinoId
    ? contratos.find((c) => c.inquilino.id === existente.datos.inquilinoId)?.inquilino.nombre
    : existente?.datos.nombre;

  return (
    <Pantalla
      enPestana
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        <CabeceraMomento tema="ambarSuave" titulo="Contratos" dibujo="contrato">
          <Boton
            testID="nuevo-contrato"
            titulo="Nuevo contrato"
            icono="mas"
            onPress={() => router.push('/contrato/ya-vive' as unknown as Href)}
          />
        </CabeceraMomento>
      }
    >
      {borrador || existente ? (
        <View>
          {borrador ? (
            <Tira
              testID="fila-borrador"
              fondo="azulSuave"
              dibujo="lapiz"
              titulo={quedoAMedias(deBorrador)}
              dato={`Seguir en el paso ${borrador.paso + 1}`}
              tono="azul"
              onPress={() => router.push({ pathname: '/contrato/nuevo', params: { continuar: '1' } })}
            />
          ) : null}
          {existente ? (
            <Tira
              testID="fila-existente"
              fondo="azulSuave"
              dibujo="llave"
              titulo={quedoAMedias(deExistente)}
              dato={`Ya vive ahí. Seguir en el paso ${existente.paso + 1}`}
              tono="azul"
              onPress={() =>
                router.push({
                  pathname: '/contrato/existente',
                  params: { continuar: '1' },
                } as unknown as Href)
              }
            />
          ) : null}
        </View>
      ) : null}
      <AvisoSinConexion hayDatos={data !== undefined} />
      {lista}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  lista: { gap: 18 },
  titulo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  crece: { flex: 1 },
});
