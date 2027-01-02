import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ErrorApi, esFallaDeConexion } from '../../../api/cliente';
import { mensajeDeError } from '../../../api/errores';
import type { AnuncioPublico } from '../../../api/portal';
import { useGuardados, useGuardar } from '../../../consultas/guardados';
import { useLugares } from '../../../consultas/portal';
import { plural } from '../../../panel/presentacion';
import { editarFiltros, empezarAviso, type ParteDeBusqueda, ponerFiltros, ponerOrden, useBusqueda } from '../../../portal/busqueda';
import {
  RUTA_AVISAME,
  RUTA_BUSCAR,
  RUTA_DECIRLO,
  RUTA_FILTROS,
  RUTA_GUARDADOS,
  RUTA_MENSAJES,
  rutaAnuncio,
} from '../../../portal/rutas';
import { maximoQueAlcanza } from '../../../portal/comparar';
import { usePedirCuenta } from '../../../portal/seguir';
import { ORDENES } from '../../../portal/textos';
import { rutaInicioPorRol } from '../../../sesion/rutaInicio';
import { useSesion } from '../../../sesion/SesionProvider';
import { tipografiaV6, v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { hoyBogota } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { useVolver } from '../../navegacion/useVolver';
import { BotonDoble, Enlace, Pildora } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraMomento } from '../Cabeceras';
import { Dibujo } from '../Dibujo';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { HojaInferior } from '../HojaInferior';
import { Fila } from '../Listas';
import { OpcionConCirculo } from '../Opciones';
import { Grupo, Pantalla } from '../Pantalla';
import { Cuerpo, Seccion } from '../Textos';
import { FraseDeBusqueda } from './FraseDeBusqueda';
import { NoSeGuardo } from './NoSeGuardo';
import { TarjetaAnuncio } from './TarjetaAnuncio';

interface Props {
  /** La pestaña de quien tiene cuenta; sin esto, la pública, con «Volver». */
  enPestana?: boolean;
  /** Guardados y Mensajes, arriba: cuando no son pestañas. */
  conAccesos?: boolean;
}

/** Buscar arriendo: la frase, cuántos lugares hay y cada uno con lo que cuesta al mes. */
export function Buscar({ enPestana = false, conAccesos = false }: Props) {
  const router = useRouter();
  const { estado } = useSesion();
  const volver = useVolver(rutaInicioPorRol(estado));
  const pedirCuenta = usePedirCuenta();
  const { principal, orden, leida } = useBusqueda();
  const { consulta, lugares, primera, renovar } = useLugares(principal, orden, leida);
  const guardados = useGuardados(estado === 'inquilino');
  const guardar = useGuardar(RUTA_BUSCAR as string);
  const [ordenando, setOrdenando] = useState(false);
  const [refrescando, setRefrescando] = useState(false);
  const hoy = hoyBogota();
  const arrienda = estado === 'arrendador';

  const cambiar = (parte: ParteDeBusqueda | null) => {
    editarFiltros('principal', parte);
    router.push(RUTA_FILTROS);
  };
  const avisame = () => {
    empezarAviso(principal);
    router.push(RUTA_AVISAME);
  };
  const arrastrar = async () => {
    setRefrescando(true);
    try {
      await consulta.refetch();
    } finally {
      setRefrescando(false);
    }
  };

  const guardadosYa = new Set((guardados.data ?? []).map((g) => g.codigo));
  const corazon = (a: AnuncioPublico) => {
    const guardado = guardar.enCamino[a.codigo] ?? guardadosYa.has(a.codigo);
    return { guardado, onPress: () => guardar.tocar(a, guardado) };
  };
  const decirlo = <Pildora titulo="Decirlo" icono="mensaje" sobreColor onPress={() => router.push(RUTA_DECIRLO)} />;

  let cuerpo;
  if (primera === undefined) {
    cuerpo =
      consulta.isPending ? (
        <Esqueleto filas={4} />
      ) : (
        <ErrorConReintento que="los lugares" error={consulta.error} onReintentar={() => void consulta.refetch()} />
      );
  } else if (lugares.length === 0) {
    cuerpo = (
      <SinLugares
        masBarato={primera.mas_barato}
        onAvisame={arrienda ? undefined : avisame}
        onCambiar={() => cambiar(null)}
        onSubir={(maximo) => ponerFiltros('principal', { ...principal, maximo_centavos: maximo })}
      />
    );
  } else {
    cuerpo = (
      <>
        <View style={estilos.cuantos}>
          <Seccion>{`${primera.cantidad} ${plural(primera.cantidad, 'lugar', 'lugares')}`}</Seccion>
          {primera.cantidad > 1 ? <Pildora titulo="Ordenar" icono="ajustes" onPress={() => setOrdenando(true)} /> : null}
        </View>
        <NoSeGuardo {...guardar} />
        {lugares.map((a) => (
          <TarjetaAnuncio
            key={a.codigo}
            anuncio={a}
            hoy={hoy}
            renovar={renovar}
            corazon={guardar.sePuede ? corazon(a) : undefined}
            onPress={() => router.push(rutaAnuncio(a.codigo))}
          />
        ))}
        {consulta.isFetchNextPageError && !esFallaDeConexion(consulta.error) && !empiezaDeNuevo(consulta.error) ? (
          <Aviso mensaje={mensajeDeError(consulta.error)} />
        ) : null}
        {consulta.hasNextPage ? (
          <Boton
            titulo="Ver más lugares"
            tituloCargando="Cargando…"
            variante="secundario"
            cargando={consulta.isFetchingNextPage}
            onPress={() => void consulta.fetchNextPage({ cancelRefetch: false })}
          />
        ) : null}
        {arrienda ? null : (
          <Fila
            testID="avisame"
            dibujo="timbre"
            titulo="Avísame de los nuevos"
            detalle="Cuando salga otro así"
            onPress={avisame}
          />
        )}
      </>
    );
  }

  return (
    <Pantalla
      testID="buscar"
      enPestana={enPestana}
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        <CabeceraMomento
          tema="ambar"
          raiz={enPestana ? 'Buscar' : undefined}
          onVolver={enPestana ? undefined : volver}
          derecha={
            enPestana ? (
              decirlo
            ) : estado === 'anonimo' ? (
              <Pildora
                titulo="Entrar"
                sobreColor
                onPress={() => pedirCuenta({ para: 'entrar', ruta: RUTA_BUSCAR as string })}
              />
            ) : undefined
          }
        >
          <FraseDeBusqueda filtros={principal} onTocar={cambiar} />
          {/* Sin cuenta, arriba van «Volver» y «Entrar»: los tres no caben. */}
          {!enPestana && !arrienda ? <View style={estilos.alInicio}>{decirlo}</View> : null}
        </CabeceraMomento>
      }
    >
      <AvisoSinConexion hayDatos={primera !== undefined} />
      {conAccesos ? (
        <BotonDoble
          mitades={[
            { titulo: 'Guardados', icono: 'corazon', onPress: () => router.push(RUTA_GUARDADOS) },
            { titulo: 'Mensajes', icono: 'mensaje', onPress: () => router.push(RUTA_MENSAJES) },
          ]}
        />
      ) : null}
      {cuerpo}
      <HojaInferior visible={ordenando} onCerrar={() => setOrdenando(false)} accessibilityLabel="Ordenar" testID="hoja-ordenar">
        <Grupo>
          <Seccion>Ordenar</Seccion>
          <View accessibilityRole="radiogroup" accessibilityLabel="Ordenar">
            {ORDENES.map(({ clave, etiqueta }) => (
              <OpcionConCirculo
                key={clave}
                testID={`orden-${clave}`}
                titulo={etiqueta}
                elegida={clave === orden}
                onElegir={() => {
                  ponerOrden(clave);
                  setOrdenando(false);
                }}
              />
            ))}
          </View>
        </Grupo>
      </HojaInferior>
    </Pantalla>
  );
}

/** Con el cursor dañado la lista ya va desde el principio: no hay nada que decir. */
const empiezaDeNuevo = (error: unknown) => error instanceof ErrorApi && error.codigo === 'CURSOR_INVALIDO';

/** Ninguno cumple todo lo que se pidió. `masBarato`: el que menos cuesta de los que cumplen lo demás, si lo dio el servidor. */
function SinLugares({
  masBarato,
  onAvisame,
  onCambiar,
  onSubir,
}: {
  masBarato: AnuncioPublico | null;
  onAvisame?: () => void;
  onCambiar: () => void;
  onSubir: (maximoCentavos: number) => void;
}) {
  const maximo = masBarato ? maximoQueAlcanza(masBarato.al_mes.total_centavos) : null;
  return (
    <View testID="sin-lugares" style={estilos.vacio}>
      <Dibujo nombre="lupa" tamano={150} alto={110} />
      <View style={estilos.textosVacio}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={estilos.nada}>
          No hay nada así por ahora
        </Text>
        {masBarato ? (
          <Cuerpo style={estilos.alCentro}>
            {`El más barato con todo lo demás cuesta ${centavosAPesosTexto(masBarato.al_mes.total_centavos)} al mes, con todo.`}
          </Cuerpo>
        ) : null}
      </View>
      <View style={estilos.botones}>
        {onAvisame ? <Boton titulo="Avísame cuando salga" icono="campana" onPress={onAvisame} /> : null}
        {maximo !== null ? (
          <Boton
            testID="subir-el-maximo"
            titulo={`Subir a ${centavosAPesosTexto(maximo)}`}
            variante={onAvisame ? 'secundario' : 'principal'}
            onPress={() => onSubir(maximo)}
          />
        ) : null}
        <Enlace titulo="Cambiar la búsqueda" onPress={onCambiar} />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  alInicio: { flexDirection: 'row', paddingTop: 4 },
  cuantos: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  vacio: { alignItems: 'center', gap: 22, paddingTop: 22 },
  textosVacio: { gap: 6 },
  nada: { ...tipografiaV6.lugar, textAlign: 'center', color: v6.colores.tinta },
  alCentro: { textAlign: 'center' },
  botones: { alignSelf: 'stretch', gap: 12 },
});
