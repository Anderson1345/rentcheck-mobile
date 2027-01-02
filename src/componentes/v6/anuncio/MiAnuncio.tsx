// Mi anuncio, según cómo está: lo primero que hay que saber con su botón, las puertas y lo de menos uso al final. Una
// puerta que no aplica (compartir algo que nadie ve) no sale.
import type { Href } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { View } from 'react-native';

import {
  activarAnuncio,
  type AnuncioPropio,
  confirmarSigueLibre,
  pausarAnuncio,
} from '../../../api/anuncios';
import { esCodigo } from '../../../api/errores';
import {
  escondidoPorElLugar,
  textoBuscan,
  textoPreguntaron,
  textoPublicado,
} from '../../../anuncio/textos';
import { useAnotarAnuncio, useDemanda } from '../../../consultas/anuncios';
import { useConversaciones } from '../../../consultas/conversaciones';
import { useEnvio } from '../../../consultas/useEnvio';
import { enumerar, primerNombre } from '../../../pagos/presentacion';
import { rutaInteresados, rutaMiAnuncio, rutaPublicar } from '../../../portal/rutas';
import { textoCierreDeAnuncio, textoNoSeVe, textoSituacion } from '../../../portal/textos';
import type { TemaV6 } from '../../../tema';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace, Pildora } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { Burbuja } from '../Burbuja';
import { CabeceraLugar } from '../Cabeceras';
import { Dibujo } from '../Dibujo';
import type { NombreDibujo } from '../dibujos';
import { rutaUnidad } from '../inmuebles/puertas';
import { Fila, PendientePrincipal } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { Puertas } from '../Puertas';
import { Apoyo, Cuerpo } from '../Textos';
import { useEspacioJusto } from '../useEspacioJusto';
import { ExplicarRevision } from './ExplicarRevision';

const TEMA: Record<AnuncioPropio['situacion'], TemaV6> = {
  VISIBLE: 'cielo',
  PAUSADO: 'gris',
  POR_CONFIRMAR: 'ambarSuave',
  EN_REVISION: 'azulSuave',
  CERRADO: 'gris',
};
/** El nombre que manda el servidor cuando esa persona cerró su cuenta. */
const CUENTA_CERRADA = 'Cuenta cerrada';
const sinAnio = (fecha: string) => formatearFechaLarga(fecha).replace(/ de \d{4}$/, '');

interface Props {
  anuncio: AnuncioPropio;
  /** El que está sin cerrar en esa unidad: este mismo, otro más nuevo o ninguno. */
  vigente: AnuncioPropio | null;
  refrescar: () => Promise<{ data?: AnuncioPropio[] }>;
  ir: (a: Href) => void;
}

export function MiAnuncio({ anuncio: a, vigente, refrescar, ir }: Props) {
  const volver = useVolver('/inmuebles');
  const justo = useEspacioJusto();
  const envio = useEnvio('arrendador');
  const anotar = useAnotarAnuncio();
  const [explicando, setExplicando] = useState(false);
  const [confirmado, setConfirmado] = useState(false);
  const { situacion } = a;
  const escondido = escondidoPorElLugar(a);
  const visible = situacion === 'VISIBLE';
  const cerrado = situacion === 'CERRADO';
  const buscan = useDemanda(a.id, visible).data?.personas ?? null;
  const conversaciones = useConversaciones('arrendador', { anuncioId: a.id, habilitada: a.preguntaron > 0 });
  const unidad = [a.inmueble_id, a.unidad_id] as const;

  const cambiar = (hacer: (id: string) => Promise<AnuncioPropio>, alQuedar?: () => void) => {
    setConfirmado(false);
    void envio.enviar(() => hacer(a.id), {
      alExito: (nuevo) => {
        anotar(nuevo);
        alQuedar?.();
      },
      atender: (falla) => {
        if (!esCodigo(falla, 'ANUNCIO_INCOMPLETO')) return false;
        ir(rutaPublicar(...unidad, 'faltan'));
        return true;
      },
    });
  };
  const sigueLibre = () => cambiar(confirmarSigueLibre, () => setConfirmado(true));

  const nombres = [
    ...new Set(
      (conversaciones.data?.pages ?? [])
        .flatMap((p) => p.items.map((c) => c.quien_busca.nombre))
        .filter((nombre) => nombre !== CUENTA_CERRADA)
        .map(primerNombre),
    ),
  ];
  // Con más personas que nombres a la mano no se dice quiénes: parecería que son todas.
  const quienes = nombres.length > 0 && nombres.length <= 3 && nombres.length === a.preguntaron ? enumerar(nombres) : undefined;
  const responderles = () => ir(rutaInteresados(a.id));
  const verPreguntas =
    a.preguntaron > 0 ? (
      <Fila
        testID="ver-preguntas"
        dibujo="mensajes"
        titulo={textoPreguntaron(a.preguntaron)}
        detalle={quienes}
        onPress={responderles}
      />
    ) : null;

  const primero = (titulo: string, detalle: string | undefined, dibujo: NombreDibujo, children: ReactNode = null) => (
    <PendientePrincipal
      testID="como-va"
      titulo={titulo}
      detalle={detalle}
      // Con letra grande la figura cede su puesto: «preguntaron» no se parte.
      imagen={justo ? undefined : <Dibujo nombre={dibujo} tamano={96} alto={88} />}
    >
      {children}
    </PendientePrincipal>
  );

  function loPrimero() {
    switch (situacion) {
      case 'PAUSADO':
        return primero(
          'Está en pausa',
          'Nadie lo ve mientras tanto',
          'reloj',
          <Boton
            testID="activar"
            titulo="Volver a mostrarlo"
            tituloCargando="Publicando…"
            cargando={envio.enviando}
            onPress={() => cambiar(activarAnuncio)}
          />,
        );
      case 'POR_CONFIRMAR':
        return primero(
          '¿Sigue libre?',
          'Dejó de verse hasta que lo confirmes',
          'reloj',
          <>
            <Boton
              testID="sigue-libre"
              titulo="Sí, sigue libre"
              tituloCargando="Guardando…"
              cargando={envio.enviando}
              onPress={sigueLibre}
            />
            <Boton
              testID="ya-no"
              variante="secundario"
              titulo="Ya no"
              deshabilitado={envio.enviando}
              onPress={() => ir(rutaMiAnuncio(a.id, 'quitar'))}
            />
          </>,
        );
      case 'EN_REVISION':
        return (
          <>
            {primero(
              'Lo estamos revisando',
              'Recibimos reportes. Mientras tanto nadie lo ve, y te avisamos apenas terminemos.',
              'lupa',
              a.revision?.puede_explicar ? (
                <Boton testID="contar-version" titulo="Contar mi versión" onPress={() => setExplicando(true)} />
              ) : null,
            )}
            {a.revision?.explicacion ? (
              <Grupo testID="tu-version">
                <Apoyo>Esto nos contaste</Apoyo>
                <Burbuja>
                  <Cuerpo>{a.revision.explicacion}</Cuerpo>
                </Burbuja>
              </Grupo>
            ) : null}
          </>
        );
      case 'CERRADO':
        return primero(
          textoCierreDeAnuncio(a.motivo_cierre),
          a.cerrado_en ? `Se cerró el ${formatearFechaLarga(a.cerrado_en)}` : undefined,
          'letrero',
          vigente ? (
            <Boton titulo="Ver el de ahora" onPress={() => ir(rutaMiAnuncio(vigente.id))} />
          ) : (
            <Boton
              testID="publicar-otra-vez"
              titulo="Publicar otra vez"
              onPress={() => ir(rutaPublicar(...unidad, 'faltan'))}
            />
          ),
        );
      default: {
        if (escondido) {
          const porFicha = a.no_se_ve_por.some((r) => r !== 'UNIDAD_OCUPADA');
          return primero(
            'Ahora nadie lo ve',
            a.no_se_ve_por.map(textoNoSeVe).join('. '),
            'lupa',
            porFicha ? (
              <Boton testID="completarlo" titulo="Completarlo" onPress={() => ir(rutaPublicar(...unidad, 'faltan'))} />
            ) : null,
          );
        }
        // Una situación que esta versión no conoce: cómo va, sin inventar.
        if (!visible) return primero(textoSituacion(situacion), undefined, 'letrero');
        if (a.preguntaron === 0) return primero('Todavía nadie ha preguntado', 'Te avisamos apenas alguien escriba', 'celular');
        return primero(
          textoPreguntaron(a.preguntaron),
          quienes,
          'chat',
          <Boton
            testID="responderles"
            titulo={a.esperan_respuesta > 0 ? 'Responderles' : 'Ver lo que escribieron'}
            onPress={responderles}
          />,
        );
      }
    }
  }

  return (
    <Pantalla
      testID="mi-anuncio"
      cabecera={
        <CabeceraLugar
          tema={TEMA[situacion] ?? 'cielo'}
          uri={a.foto?.url}
          dibujo="letrero"
          descripcion={`Foto de ${a.unidad_nombre}`}
          renovar={async () => (await refrescar()).data?.find((x) => x.id === a.id)?.foto?.url}
          onVolver={volver}
          derecha={
            visible ? (
              <Pildora
                testID="pausar"
                titulo="Pausar"
                sobreColor
                accessibilityLabel="Pausar el anuncio"
                deshabilitado={envio.enviando}
                onPress={() => cambiar(pausarAnuncio)}
              />
            ) : undefined
          }
          titulo={a.unidad_nombre}
          bajada={textoPublicado(a.publicado_en)}
        />
      }
    >
      <AvisoSinConexion hayDatos />
      {envio.error ? <Aviso mensaje={envio.error} /> : null}
      {confirmado && a.vence_en ? (
        <Aviso tono="exito" mensaje={`Listo. Se ve hasta el ${sinAnio(a.vence_en)}.`} />
      ) : null}
      {loPrimero()}
      {/* Cuando lo primero es otra cosa, quien preguntó sigue a la mano. */}
      {visible && !escondido ? null : verPreguntas}
      {buscan ? <Fila testID="demanda" dibujo="lupa" titulo={textoBuscan(buscan)} /> : null}
      {cerrado ? null : (
        <Puertas
          puertas={[
            visible && !escondido && {
              clave: 'sigue-libre',
              titulo: 'Sigue libre',
              dibujo: 'reloj',
              ...(a.vence_en ? { dato: `Antes del ${sinAnio(a.vence_en)}`, tono: 'azul' as const } : {}),
              onPress: sigueLibre,
            },
            a.se_ve && {
              clave: 'compartir',
              titulo: 'Compartir',
              dibujo: 'celular',
              onPress: () => ir(rutaMiAnuncio(a.id, 'compartir')),
            },
            {
              clave: 'como-lo-ven',
              titulo: 'Verlo como lo ven',
              dibujo: 'lupa',
              onPress: () => ir(rutaPublicar(...unidad, 'previa')),
            },
            {
              clave: 'fotos-y-datos',
              titulo: 'Fotos y datos',
              dibujo: 'camara',
              onPress: () => ir(rutaUnidad(...unidad, 'lugar')),
            },
          ]}
        />
      )}
      {cerrado ? null : (
        <View>
          <Enlace
            testID="cambiar-textos"
            titulo="Cambiar el título o la descripción"
            onPress={() => ir(rutaMiAnuncio(a.id, 'textos'))}
          />
          <Enlace
            testID="quitar-anuncio"
            titulo="Quitar el anuncio"
            onPress={() => ir(rutaMiAnuncio(a.id, 'quitar'))}
          />
        </View>
      )}
      {explicando ? <ExplicarRevision anuncioId={a.id} onCerrar={() => setExplicando(false)} /> : null}
    </Pantalla>
  );
}
