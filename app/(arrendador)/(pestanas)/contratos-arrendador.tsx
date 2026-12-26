import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import type { ContratoResumen } from '@/api/contratos';
import { CampoTexto } from '@/componentes/CampoTexto';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { useBorradorContrato } from '@/componentes/v6/nuevo-contrato/useBorradorContrato';
import { Enlace } from '@/componentes/v6/Acciones';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { FilaContrato } from '@/componentes/v6/contratos/FilaContrato';
import { HojaInferior } from '@/componentes/v6/HojaInferior';
import { Fila } from '@/componentes/v6/Listas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Apoyo, Cuerpo, Seccion } from '@/componentes/v6/Textos';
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
import { resumenDeContratos } from '@/contratos/presentacion';
import { useBorradorExistente } from '@/existente/useBorradorExistente';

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

/** Con más terminados que estos, el resto espera detrás de un enlace. */
const TERMINADOS_A_LA_VISTA = 5;

// Contratos (v6, pantalla 37): uno nuevo o el que quedó a medias, buscar, y todos por grupos: activos, por empezar
// y terminados. No pide el estado de cuenta de cada uno.
export default function ContratosArrendador() {
  const router = useRouter();
  const consulta = useContratos();
  const { data, isPending, error, refetch } = consulta;
  // Solo para la foto de cada unidad; sin ella la fila lleva su dibujo.
  const inmuebles = useInmuebles();
  const { filtro: filtroRuta } = useLocalSearchParams<{ filtro?: string }>();
  // Un filtro que llega por la ruta manda hasta que la persona pide ver todos.
  const [quitado, setQuitado] = useState<string | undefined>(undefined);
  const solo =
    filtroRuta && filtroRuta in SOLO && filtroRuta !== quitado
      ? (filtroRuta as FiltroContratos)
      : null;
  const [busqueda, setBusqueda] = useState('');
  const [todosLosTerminados, setTodosLosTerminados] = useState(false);
  const [refrescando, setRefrescando] = useState(false);
  useRefrescarAlEnfocar(consulta);
  const { borrador } = useBorradorContrato();
  const { borrador: existente } = useBorradorExistente();
  const [preguntando, setPreguntando] = useState(false);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([refetch(), inmuebles.refetch()]);
    } finally {
      setRefrescando(false);
    }
  }

  const unidadDe = (id: string | null | undefined) => {
    for (const i of inmuebles.data ?? []) {
      const orden = i.unidades?.findIndex((u) => u.id === id) ?? -1;
      if (orden >= 0) return { datos: i.unidades![orden], orden };
    }
    return undefined;
  };
  const filas = (lista: ContratoResumen[]) =>
    lista.map((c) => (
      <FilaContrato
        key={c.id}
        contrato={c}
        unidad={unidadDe(c.unidad_id)}
        renovar={async () =>
          (await inmuebles.refetch()).data
            ?.flatMap((i) => i.unidades ?? [])
            .find((u) => u.id === c.unidad_id)?.foto_principal_url ?? null
        }
        onPress={() => router.push({ pathname: '/contrato/[id]', params: { id: c.id } })}
      />
    ));

  const contratos = data ?? [];
  const encontrados = buscarContratos(contratos, busqueda);
  const activos = encontrados.filter(esActivo);
  const porEmpezar = encontrados.filter((c) => c.estado === 'PROGRAMADO');
  const terminados = encontrados.filter(esCerrado);
  const buscado = busqueda.trim();
  const recortar = !todosLosTerminados && !buscado && terminados.length > TERMINADOS_A_LA_VISTA;
  const unidadDelBorrador = unidadDe(borrador?.datos.unidadId)?.datos.nombre;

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
    const deUnGrupo = solo ? filtrarContratos(encontrados, solo) : null;
    lista = (
      <>
        <CampoTexto
          etiqueta="Buscar"
          placeholder="Persona o unidad"
          valor={busqueda}
          onCambio={setBusqueda}
          keyboardType="default"
          returnKeyType="search"
        />
        {solo && deUnGrupo ? (
          <Grupo testID="solo-un-grupo">
            <Seccion>{SOLO[solo].titulo}</Seccion>
            {deUnGrupo.length > 0 ? (
              filas(deUnGrupo)
            ) : (
              <Cuerpo>{buscado ? `Nada coincide con «${buscado}».` : SOLO[solo].vacio}</Cuerpo>
            )}
            <Enlace
              alInicio
              titulo="Ver todos los contratos"
              onPress={() => setQuitado(filtroRuta)}
            />
          </Grupo>
        ) : encontrados.length === 0 ? (
          <Cuerpo>{`Nada coincide con «${buscado}».`}</Cuerpo>
        ) : (
          <>
            {activos.length > 0 ? (
              <Grupo testID="contratos-activos">
                <Seccion>Activos</Seccion>
                {filas(activos)}
              </Grupo>
            ) : null}
            {porEmpezar.length > 0 ? (
              <Grupo testID="contratos-por-empezar">
                <Seccion>Por empezar</Seccion>
                {filas(porEmpezar)}
              </Grupo>
            ) : null}
            {terminados.length > 0 ? (
              <Grupo testID="contratos-terminados">
                <Seccion>Terminados</Seccion>
                {filas(recortar ? terminados.slice(0, TERMINADOS_A_LA_VISTA) : terminados)}
                {recortar ? (
                  <Enlace
                    alInicio
                    titulo={`Ver los ${terminados.length} terminados`}
                    onPress={() => setTodosLosTerminados(true)}
                  />
                ) : null}
              </Grupo>
            ) : null}
          </>
        )}
      </>
    );
  }

  return (
    <Pantalla
      enPestana
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        <CabeceraTitulo
          titulo="Contratos"
          bajada={
            contratos.length > 0
              ? resumenDeContratos(
                  contratos.filter(esActivo).length,
                  contratos.filter((c) => c.estado === 'PROGRAMADO').length,
                )
              : undefined
          }
        />
      }
    >
      <Grupo>
        <Boton
          testID="nuevo-contrato"
          titulo="Hacer un contrato nuevo"
          icono="mas"
          onPress={() => setPreguntando(true)}
        />
        {borrador ? (
          <Fila
            testID="fila-borrador"
            dibujo="lapiz"
            titulo="Tienes uno a medias"
            detalle={[
              unidadDelBorrador ? `Para ${unidadDelBorrador}, vas` : 'Vas',
              `en el paso ${borrador.paso + 1}`,
            ].join(' ')}
            tono="azul"
            onPress={() => router.push({ pathname: '/contrato/nuevo', params: { continuar: '1' } })}
          />
        ) : null}
        {existente ? (
          <Fila
            testID="fila-existente"
            dibujo="llave"
            titulo="Tienes un arriendo a medias"
            detalle={`Ya vive alguien ahí. Vas en el paso ${existente.paso + 1} de 3`}
            tono="azul"
            onPress={() =>
              router.push({
                pathname: '/contrato/existente',
                params: { continuar: '1' },
              } as unknown as Href)
            }
          />
        ) : null}
      </Grupo>
      <HojaInferior
        visible={preguntando}
        onCerrar={() => setPreguntando(false)}
        accessibilityLabel="¿Ya vive alguien ahí?"
        testID="hoja-ya-vive"
      >
        <Grupo>
          <Seccion>¿Ya vive alguien ahí?</Seccion>
          <Apoyo>Si ya vive, no tienes que hacer otro contrato.</Apoyo>
          <Fila
            testID="ya-vive"
            dibujo="llave"
            titulo="Sí, ya le arriendo a alguien"
            detalle="Lo registras en 3 pasos"
            onPress={() => {
              setPreguntando(false);
              router.push('/contrato/existente' as unknown as Href);
            }}
          />
          <Fila
            testID="no-vive-nadie"
            dibujo="contrato"
            titulo="No, hacer un contrato nuevo"
            detalle="Sale listo para firmar"
            onPress={() => {
              setPreguntando(false);
              router.push('/contrato/nuevo');
            }}
          />
        </Grupo>
      </HojaInferior>
      <AvisoSinConexion hayDatos={data !== undefined} />
      {lista}
    </Pantalla>
  );
}
