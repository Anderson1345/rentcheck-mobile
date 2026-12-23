import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  TextInput,
  type TextInputInstance,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { mensajeDeError } from '@/api/errores';
import {
  abrirDocumentoDelContrato,
  MENSAJE_DOCUMENTO_NO_ABRIO,
  MENSAJE_DOCUMENTO_NO_DISPONIBLE,
} from '@/asistente/abrirDocumento';
import type { DestinoEjecutable } from '@/asistente/acciones';
import {
  estaReemplazado,
  LARGO_MAXIMO_MENSAJE,
  type MensajeChat,
} from '@/asistente/conversacion';
import { type Sugerencia, SUGERENCIAS_ASISTENTE } from '@/asistente/sugerencias';
import { mencionaEmergencia, resumenDeTexto, textoConsultado } from '@/asistente/textos';
import { useConversacion } from '@/asistente/useConversacion';
import type { RolSesion } from '@/sesion/tipos';
import { fuentes, v5 } from '@/tema';
import { ErrorDescarga } from '@/utilidades/documentos';
import { Aviso } from '@/componentes/Aviso';
import { BotonReintentar } from '@/componentes/asistente/BotonReintentar';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import { useReducirMovimiento } from '@/componentes/v2/useReducirMovimiento';
import { useSolapamientoTeclado } from '@/componentes/v2/useSolapamientoTeclado';

import { AvisoEmergencia } from '../AvisoEmergencia';
import { Boton } from '../Boton';
import { BotonTexto } from '../BotonTexto';
import { Ceja } from '../Ceja';
import { CabeceraPantalla } from '../PantallaV5';
import { FilaCola } from '../FilaCola';
import { Papel } from '../Papel';
import { Titular } from '../Titular';
import { BorradorArregloChat } from './BorradorArregloChat';
import { BorradorCobrosChat } from './BorradorCobrosChat';
import { BorradorContratoChat } from './BorradorContratoChat';
import { FuentesLegales } from './FuentesLegales';
import { TarjetaRespuesta } from './TarjetaRespuesta';

export const LARGO_MAXIMO_CAMPO = LARGO_MAXIMO_MENSAJE;
/** Una línea del compositor, en px (tamaño de letra 16 con interlineado 22). */
export const LINEA_COMPOSITOR = 22;
/** El compositor crece hasta 4 líneas y, de ahí, se desplaza por dentro. */
export const LINEAS_MAXIMAS_COMPOSITOR = 4;
const RELLENO_VERTICAL_CAMPO = 11;
export const ALTO_MAXIMO_CAMPO =
  LINEA_COMPOSITOR * LINEAS_MAXIMAS_COMPOSITOR + RELLENO_VERTICAL_CAMPO * 2;
const ALTO_MINIMO_CAMPO = LINEA_COMPOSITOR + RELLENO_VERTICAL_CAMPO * 2;

interface Props {
  /** El rol activo: el del grupo de rutas desde el que se abrió (arrendador o inquilino). */
  rol: RolSesion;
  /** Los roles de la sesión (hoy uno solo); con ambos, el rol se manda al servidor. */
  rolesDeLaSesion?: readonly RolSesion[];
}

export function PantallaAsistenteV5({ rol, rolesDeLaSesion }: Props) {
  const router = useRouter();
  const {
    mensajes,
    enviando,
    error,
    reintento,
    campo: texto,
    escribir,
    enviar,
    reintentar,
    nuevaConversacion,
  } = useConversacion({ rol, rolesDeLaSesion });
  const { top, bottom } = useSafeAreaInsets();
  const { ref, solapamiento, alMedir } = useSolapamientoTeclado();
  const [abriendo, setAbriendo] = useState<string | null>(null);
  const [avisoAccion, setAvisoAccion] = useState<string | null>(null);
  const desplazamiento = useRef<ScrollViewInstance>(null);
  const campo = useRef<TextInputInstance>(null);
  const inicioUltimoTurno = useRef(0);
  const ultimoDesplazado = useRef<string | null>(null);
  const documentoEnCurso = useRef(false);

  const reducirMovimiento = useReducirMovimiento();
  const sugerencias = SUGERENCIAS_ASISTENTE[rol];
  const usadas = new Set(
    mensajes.filter((mensaje) => mensaje.autor === 'USUARIO').map((mensaje) => mensaje.texto),
  );
  const restantes = sugerencias.filter((s) => !usadas.has(s.titulo));

  const vacio = texto.trim() === '';

  /** Envía lo escrito (o una sugerencia). Si falla, el texto vuelve al campo (useConversacion). */
  function mandar(textoAEnviar: string) {
    setAvisoAccion(null);
    void enviar(textoAEnviar);
  }

  /** Una pregunta se envía; una que trae ejemplo lo deja en el campo, sin pisar lo que ya se escribió. */
  function usarSugerencia({ titulo, ejemplo }: Sugerencia) {
    if (ejemplo === undefined) {
      mandar(titulo);
      return;
    }
    if (vacio) escribir(ejemplo);
    campo.current?.focus();
  }

  function reintentarUltimo() {
    setAvisoAccion(null);
    void reintentar();
  }

  async function ejecutar(accion: DestinoEjecutable & { clave: string }) {
    setAvisoAccion(null);
    if (accion.tipo === 'ruta') {
      router.push(accion.href);
      return;
    }
    if (documentoEnCurso.current) return;
    documentoEnCurso.current = true;
    setAbriendo(accion.clave);
    try {
      const abierto = await abrirDocumentoDelContrato(rol, accion.contratoId, accion.documentoId);
      if (!abierto) setAvisoAccion(MENSAJE_DOCUMENTO_NO_DISPONIBLE);
    } catch (falla) {
      setAvisoAccion(
        falla instanceof ErrorDescarga ? MENSAJE_DOCUMENTO_NO_ABRIO : mensajeDeError(falla),
      );
    } finally {
      documentoEnCurso.current = false;
      setAbriendo(null);
    }
  }

  function reiniciar() {
    inicioUltimoTurno.current = 0;
    nuevaConversacion();
    setAvisoAccion(null);
  }

  /**
   * La página nueva empieza en su pregunta (no al final): la respuesta se lee desde arriba. Al volver a la
   * pantalla abre igual, sin animación. Solo se mueve si hay un turno nuevo: abrir un detalle o elegir una
   * opción también cambia el alto y no debe quitarle a la persona lo que está leyendo.
   */
  function irAlUltimoTurno() {
    const turno = `${mensajes.length}|${enviando}|${error ?? ''}`;
    if (turno === ultimoDesplazado.current) return;
    const abriendoPantalla = ultimoDesplazado.current === null;
    ultimoDesplazado.current = turno;
    desplazamiento.current?.scrollTo({
      y: inicioUltimoTurno.current,
      animated: !abriendoPantalla && !reducirMovimiento,
    });
  }

  const sinMensajes = mensajes.length === 0 && !enviando;
  const ultimaPregunta = ultimoIndiceDePersona(mensajes);

  return (
    // Sin KeyboardAvoidingView: el relleno inferior sale de lo que el teclado realmente tapa.
    <View
      ref={ref}
      collapsable={false}
      onLayout={alMedir}
      testID="marco-asistente"
      style={[estilos.marco, { paddingBottom: solapamiento }]}
    >
      <View style={[estilos.encabezado, { paddingTop: top + 8 }]}>
        <CabeceraPantalla
          titulo="Asistente"
          ceja="Prepara borradores, tú confirmas"
          respaldo={rol === 'arrendador' ? '/mas-arrendador' : '/mas'}
          accion={
            mensajes.length > 0 || error || !vacio ? (
              <BotonTexto titulo="Nueva conversación" onPress={reiniciar} />
            ) : null
          }
        />
      </View>
      <ScrollView
        ref={desplazamiento}
        style={estilos.lista}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onContentSizeChange={irAlUltimoTurno}
        contentContainerStyle={estilos.contenido}
        testID="conversacion"
      >
        {sinMensajes ? (
          <View style={estilos.sugerencias} testID="sugerencias">
            <Titular nivel="seccion">
              ¿En qué te ayudo?
            </Titular>
            {sugerencias.map((sugerencia, indice) => (
              <FilaCola
                key={sugerencia.titulo}
                numero={indice + 1}
                titulo={sugerencia.titulo}
                subtitulo={sugerencia.nota}
                accessibilityLabel={sugerencia.titulo}
                onPress={() => usarSugerencia(sugerencia)}
              />
            ))}
            <TextoV2 variante="filaSubtitulo" style={estilos.orientacion} testID="texto-fijo-asistente">
              Prepara borradores que tú confirmas. No envía ni aprueba nada solo. En temas legales orienta; no reemplaza a un abogado.
            </TextoV2>
          </View>
        ) : null}

        {mensajes.map((mensaje, indice) => (
          <View
            key={mensaje.id}
            onLayout={
              indice === ultimaPregunta
                ? (e) => {
                    inicioUltimoTurno.current = e.nativeEvent.layout.y;
                  }
                : undefined
            }
          >
            <Turno
              mensaje={mensaje}
              reemplazado={estaReemplazado(mensaje, mensajes)}
              abriendo={abriendo}
              onEjecutar={(accion) => void ejecutar(accion)}
            />
          </View>
        ))}

        {enviando ? (
          <Papel testID="escribiendo" style={estilos.ficha}>
            <TextoV2 variante="cuerpo" accessibilityLiveRegion="polite">
              Revisando tus datos…
            </TextoV2>
          </Papel>
        ) : null}

        {error ? <Aviso mensaje={error} /> : null}
        {error && reintento ? (
          <BotonReintentar
            key={reintento.fallo}
            segundos={reintento.segundos}
            ocupado={enviando}
            onReintentar={reintentarUltimo}
          />
        ) : null}
        {avisoAccion ? <Aviso mensaje={avisoAccion} /> : null}
        {!sinMensajes && !enviando && restantes.length > 0 ? (
          <View style={estilos.sugerencias}>
            <Ceja>También puedes preguntar</Ceja>
            {restantes.map((sugerencia) => (
              <BotonTexto key={sugerencia.titulo} titulo={sugerencia.titulo} icono="flecha" iconoAlFinal
                onPress={() => usarSugerencia(sugerencia)} />
            ))}
          </View>
        ) : null}
      </ScrollView>

      {/* Compositor: fuera del desplazable, al final de la columna; sube con el teclado (marco). */}
      <View
        testID="compositor"
        style={[
          estilos.barra,
          { paddingBottom: solapamiento > 0 ? 12 : Math.max(bottom, 12) + 4 },
        ]}
      >
        <View style={estilos.filaCompositor}>
          <TextInput
            ref={campo}
            accessibilityLabel="Escribe tu pregunta"
            placeholder={mensajes.length > 0 ? 'Escribe otra pregunta…' : 'Escribe tu pregunta…'}
            placeholderTextColor={v5.colores.texto}
            value={texto}
            onChangeText={escribir}
            maxLength={LARGO_MAXIMO_CAMPO}
            multiline
            autoCapitalize="sentences"
            textAlignVertical="top"
            testID="campo-pregunta"
            style={estilos.campo}
          />
          <Boton
            testID="enviar-pregunta"
            titulo="Enviar"
            accessibilityLabel="Enviar pregunta"
            tituloCargando="Enviando…"
            cargando={enviando}
            deshabilitado={vacio}
            variante={rol === 'inquilino' ? 'ambar' : 'tinta'}
            onPress={() => mandar(texto)}
          />
        </View>
        {texto === '' ? (
          <Text style={estilos.notaCampo}>También puedes dictar con el micrófono del teclado.</Text>
        ) : null}
        <Text style={estilos.notaCampo}>No escribas cédulas ni teléfonos.</Text>
      </View>
    </View>
  );
}

/** Índice del último mensaje de la persona (donde empieza la página actual), o -1 sin mensajes. */
function ultimoIndiceDePersona(mensajes: readonly MensajeChat[]): number {
  for (let i = mensajes.length - 1; i >= 0; i--) if (mensajes[i].autor === 'USUARIO') return i;
  return -1;
}

type Ejecutar = (accion: DestinoEjecutable & { clave: string }) => void;

interface PropsTurno {
  mensaje: MensajeChat;
  /** Su borrador ya no vale: hay uno más reciente del mismo tipo. */
  reemplazado: boolean;
  abriendo: string | null;
  onEjecutar: Ejecutar;
}

function Turno(props: PropsTurno) {
  const { mensaje } = props;
  if (mensaje.autor === 'USUARIO') {
    return (
      <View testID="burbuja-persona" accessible accessibilityRole="header"
        accessibilityLabel={`Tú: ${mensaje.texto}`} style={estilos.pregunta}>
        <TextoV2 variante="filaTitulo">{mensaje.texto}</TextoV2>
      </View>
    );
  }
  return <FichaRespuesta {...props} />;
}

function FichaRespuesta({ mensaje, reemplazado, abriendo, onEjecutar }: PropsTurno) {
  // Al pintarse la ficha (y otra vez al volver a la pantalla): decide si «a las…» necesita la fecha.
  const [ahora] = useState(() => new Date(Date.now()));
  const [verTodo, setVerTodo] = useState(false);
  const { borrador } = mensaje;
  const { resumen, hayMas } = borrador
    ? resumenDeTexto(mensaje.texto, borrador)
    : { resumen: mensaje.texto, hayMas: false };
  const texto = verTodo ? mensaje.texto : resumen;
  const emergencia =
    (borrador?.tipo === 'ARREGLO' && borrador.emergencia) || mencionaEmergencia(mensaje.texto);
  return (
    <Papel style={estilos.ficha} estiloContenido={estilos.respuesta}>
      {emergencia ? <AvisoEmergencia conLlamadas /> : null}
      <View testID="burbuja-asistente" accessible accessibilityLabel={`Asistente: ${texto}`}>
        <TextoV2 variante="cuerpo">{texto}</TextoV2>
      </View>
      {borrador?.tipo === 'CONTRATO' ? (
        <BorradorContratoChat mensaje={mensaje} borrador={borrador} reemplazado={reemplazado} />
      ) : null}
      {borrador?.tipo === 'COBROS' ? (
        <BorradorCobrosChat mensaje={mensaje} borrador={borrador} reemplazado={reemplazado} />
      ) : null}
      {borrador?.tipo === 'ARREGLO' ? (
        <BorradorArregloChat mensaje={mensaje} borrador={borrador} reemplazado={reemplazado} />
      ) : null}
      {hayMas ? (
        <BotonTexto
          titulo={verTodo ? 'Ver menos' : 'Ver todo'}
          accessibilityLabel={verTodo ? 'Ver menos de la respuesta' : 'Ver toda la respuesta'}
          onPress={() => setVerTodo(!verTodo)}
        />
      ) : null}
      {mensaje.tarjetas?.map((tarjeta, i) => (
        <TarjetaRespuesta key={i} tarjeta={tarjeta} onAbrir={onEjecutar} />
      ))}
      {mensaje.fuentes?.length ? <FuentesLegales fuentes={mensaje.fuentes} /> : null}
      {mensaje.calculadoEn ? <Ceja>{textoConsultado(mensaje.calculadoEn, ahora)}</Ceja> : null}
      {mensaje.acciones.length > 0 ? (
        <View testID="acciones-asistente">
          {mensaje.acciones.map((accion) => (
            <BotonTexto key={accion.clave}
              titulo={abriendo === accion.clave ? accion.etiqueta + '…' : accion.etiqueta}
              accessibilityLabel={accion.etiqueta}
              deshabilitado={abriendo === accion.clave}
              icono="flecha"
              iconoAlFinal
              onPress={() => onEjecutar(accion)} />
          ))}
        </View>
      ) : null}
    </Papel>
  );
}

const estilos = StyleSheet.create({
  marco: { flex: 1, backgroundColor: v5.colores.crema },
  lista: { flex: 1 },
  contenido: { paddingHorizontal: 22, paddingTop: 8, paddingBottom: 24, gap: 12 },
  encabezado: { paddingHorizontal: 22, paddingBottom: 8 },
  sugerencias: { gap: 6 },
  orientacion: { marginTop: 12, color: v5.colores.texto },
  pregunta: { marginTop: 12 },
  respuesta: { gap: 10 },
  ficha: { marginBottom: 8 },
  barra: {
    paddingHorizontal: 22,
    paddingTop: 8,
    backgroundColor: v5.colores.crema,
    borderTopWidth: 1,
    borderTopColor: v5.colores.divisor,
  },
  filaCompositor: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    marginBottom: 6,
  },
  notaCampo: { fontFamily: fuentes.media, fontSize: 13, lineHeight: 18, color: v5.colores.texto },
  campo: {
    flex: 1,
    minHeight: ALTO_MINIMO_CAMPO,
    maxHeight: ALTO_MAXIMO_CAMPO,
    paddingTop: RELLENO_VERTICAL_CAMPO,
    paddingBottom: RELLENO_VERTICAL_CAMPO,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: v5.colores.divisor,
    borderRadius: 14,
    backgroundColor: v5.colores.papel,
    fontFamily: fuentes.media,
    fontSize: 16,
    lineHeight: LINEA_COMPOSITOR,
    color: v5.colores.tinta,
  },
});
