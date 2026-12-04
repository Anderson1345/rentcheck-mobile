import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { mensajeDeError } from '@/api/errores';
import {
  abrirDocumentoDelContrato,
  MENSAJE_DOCUMENTO_NO_ABRIO,
  MENSAJE_DOCUMENTO_NO_DISPONIBLE,
} from '@/asistente/abrirDocumento';
import type { AccionPreparada } from '@/asistente/acciones';
import type { MensajeChat } from '@/asistente/conversacion';
import { SUGERENCIAS_ASISTENTE, TEXTO_FIJO_ASISTENTE } from '@/asistente/sugerencias';
import { useConversacion } from '@/asistente/useConversacion';
import type { RolSesion } from '@/sesion/tipos';
import { fuentes, v2 } from '@/tema';
import { ErrorDescarga } from '@/utilidades/documentos';
import { Aviso } from '@/componentes/Aviso';
import { BotonReintentar } from '@/componentes/asistente/BotonReintentar';
import { AccionTexto } from '@/componentes/v2/AccionTexto';
import { EtiquetaGrupo } from '@/componentes/v2/EtiquetaGrupo';
import { Flecha } from '@/componentes/v2/Flecha';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import { useSolapamientoTeclado } from '@/componentes/v2/useSolapamientoTeclado';

export const LARGO_MAXIMO_CAMPO = 1000;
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

/**
 * Asistente v2 (RD3-3, Pregunta.html): la respuesta es una PÁGINA, no un chat. Cada pregunta es un título
 * con una chispa y una línea gruesa; debajo, la respuesta en texto grande y los botones como filas con flecha.
 * Consulta y orienta; NUNCA hace cambios ni aprueba pagos. Los botones bajo cada respuesta los arma el
 * servidor y la app solo los ejecuta con pantallas y endpoints que ya existen. El texto del asistente se
 * muestra tal cual, como texto plano: ningún enlace del texto se abre. La conversación vive solo en memoria
 * (ver useConversacion). Sirve a los dos roles.
 *
 * El compositor va ABAJO, fuera del área desplazable y pegado encima del teclado (se mide cuánto lo tapa,
 * ver useSolapamientoTeclado): una línea que crece hasta 4 y luego se desplaza por dentro; «Enviar» siempre a
 * la vista, y la respuesta queda visible y desplazable arriba.
 */
export function PantallaAsistente({ rol, rolesDeLaSesion }: Props) {
  const router = useRouter();
  const { mensajes, enviando, error, reintento, textoFallido, enviar, reintentar, nuevaConversacion } =
    useConversacion({ rol, rolesDeLaSesion });
  const [texto, setTexto] = useState('');
  const { bottom } = useSafeAreaInsets();
  const { ref, solapamiento, alMedir } = useSolapamientoTeclado();
  const [abriendo, setAbriendo] = useState<string | null>(null);
  const [avisoAccion, setAvisoAccion] = useState<string | null>(null);
  const desplazamiento = useRef<ScrollViewInstance>(null);
  const inicioUltimoTurno = useRef(0);
  const documentoEnCurso = useRef(false);

  const vacio = texto.trim() === '';

  /** Envía lo escrito (o una sugerencia). Si falla, lo escrito vuelve al campo para no perderlo. */
  async function mandar(textoAEnviar: string) {
    const limpio = textoAEnviar.trim();
    if (limpio === '' || enviando) return;
    setTexto('');
    setAvisoAccion(null);
    const respondio = await enviar(limpio);
    if (!respondio) setTexto((actual) => (actual === '' ? limpio : actual));
  }

  /** "Reintentar": reenvía el último mensaje fallido sin que la persona lo reescriba. */
  async function reintentarUltimo() {
    const texto = textoFallido;
    if (texto === null || enviando) return;
    setAvisoAccion(null);
    // El campo tenía el texto devuelto por el fallo: se vacía para que no quede repetido.
    setTexto((actual) => (actual === texto ? '' : actual));
    const respondio = await reintentar();
    if (!respondio) setTexto((actual) => (actual === '' ? texto : actual));
  }

  async function ejecutar(accion: AccionPreparada) {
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
    nuevaConversacion();
    setTexto('');
    setAvisoAccion(null);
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
      <ScrollView
        ref={desplazamiento}
        style={estilos.lista}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        // La página nueva empieza en su pregunta (no al final): la respuesta se lee desde arriba.
        onContentSizeChange={() =>
          desplazamiento.current?.scrollTo({ y: inicioUltimoTurno.current, animated: true })
        }
        contentContainerStyle={estilos.contenido}
        testID="conversacion"
      >
        <View style={estilos.encabezado}>
          <EtiquetaGrupo accessibilityRole="text">Solo consulta · no cambia nada</EtiquetaGrupo>
          <TextoV2
            variante="filaSubtitulo"
            color={v2.colores.textoTer}
            testID="texto-fijo-asistente"
          >
            {TEXTO_FIJO_ASISTENTE}
          </TextoV2>
          {mensajes.length > 0 ? (
            <AccionTexto
              titulo="Nueva conversación"
              variante="subrayado"
              accessibilityRole="button"
              onPress={reiniciar}
            />
          ) : null}
        </View>

        {sinMensajes ? (
          <View style={estilos.sugerencias} testID="sugerencias">
            <EtiquetaGrupo>Prueba preguntando</EtiquetaGrupo>
            {SUGERENCIAS_ASISTENTE[rol].map((pregunta) => (
              <Pressable
                key={pregunta}
                accessibilityRole="button"
                accessibilityLabel={pregunta}
                onPress={() => void mandar(pregunta)}
                style={({ pressed }) => [estilos.sugerencia, pressed && estilos.presionada]}
              >
                <TextoV2 variante="cuerpoMedio" style={estilos.textoSugerencia}>
                  {pregunta}
                </TextoV2>
                <TextoV2 variante="filaTitulo" color={v2.colores.textoTer} accessible={false}>
                  →
                </TextoV2>
              </Pressable>
            ))}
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
              actual={indice >= ultimaPregunta}
              abriendo={abriendo}
              onEjecutar={(accion) => void ejecutar(accion)}
            />
          </View>
        ))}

        {enviando ? (
          <View
            style={estilos.escribiendo}
            accessibilityLiveRegion="polite"
            accessibilityLabel="El asistente está escribiendo"
            testID="escribiendo"
          >
            <TextoV2 variante="etiquetaGrupo" mayusculas color={v2.colores.textoTer}>
              Escribiendo…
            </TextoV2>
            <View style={estilos.cursor} />
          </View>
        ) : null}

        {error ? <Aviso mensaje={error} /> : null}
        {error && reintento ? (
          <BotonReintentar
            key={reintento.fallo}
            segundos={reintento.segundos}
            ocupado={enviando}
            onReintentar={() => void reintentarUltimo()}
          />
        ) : null}
        {avisoAccion ? <Aviso mensaje={avisoAccion} /> : null}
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
            accessibilityLabel="Escribe tu pregunta"
            placeholder={mensajes.length > 0 ? 'Escribe otra pregunta…' : 'Escribe tu pregunta…'}
            placeholderTextColor={v2.colores.textoTer}
            value={texto}
            onChangeText={setTexto}
            maxLength={LARGO_MAXIMO_CAMPO}
            multiline
            autoCapitalize="sentences"
            textAlignVertical="top"
            testID="campo-pregunta"
            style={estilos.campo}
          />
          <Pressable
            testID="enviar-pregunta"
            accessibilityRole="button"
            accessibilityState={{ disabled: vacio || enviando, busy: enviando }}
            disabled={vacio || enviando}
            onPress={() => void mandar(texto)}
            style={({ pressed }) => [estilos.enviar, pressed && estilos.presionada]}
          >
            <TextoV2
              variante="accionFila"
              color={vacio || enviando ? v2.colores.textoTer : v2.colores.tinta}
            >
              {enviando ? 'Enviando…' : 'Enviar'}
            </TextoV2>
            {!enviando ? (
              <Flecha color={vacio ? v2.colores.textoTer : v2.colores.tinta} tamano={18} />
            ) : null}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/** Índice del último mensaje de la persona (donde empieza la página actual), o -1 sin mensajes. */
function ultimoIndiceDePersona(mensajes: readonly MensajeChat[]): number {
  for (let i = mensajes.length - 1; i >= 0; i--) if (mensajes[i].autor === 'USUARIO') return i;
  return -1;
}

/** La chispa de la pregunta (ladrillo, 22 px). */
function Chispa() {
  return (
    <Svg width={22} height={22} viewBox="0 0 22 22" accessibilityElementsHidden style={estilos.chispa}>
      <Path d="M11 2l2 6.5L19.5 11 13 13l-2 7-2-7-6.5-2L9 8.5z" fill={v2.colores.ladrillo} />
    </Svg>
  );
}

/**
 * Un mensaje como página: la pregunta es un título con chispa y línea gruesa; la respuesta, texto grande
 * con sus botones como filas. El texto se pinta tal cual, como texto plano (sin enlaces ni formato): lo que
 * llegue en él nunca se abre ni se interpreta. Lo anterior a la última pregunta va en tamaño menor.
 */
function Turno({
  mensaje,
  actual,
  abriendo,
  onEjecutar,
}: {
  mensaje: MensajeChat;
  actual: boolean;
  abriendo: string | null;
  onEjecutar: (accion: AccionPreparada) => void;
}) {
  const pregunta = mensaje.autor === 'USUARIO';
  if (pregunta) {
    return (
      <View
        testID="burbuja-persona"
        accessible
        accessibilityRole="header"
        accessibilityLabel={`Tú: ${mensaje.texto}`}
        style={estilos.pregunta}
      >
        <Chispa />
        <TextoV2
          variante="tituloPantalla"
          style={[estilos.textoPregunta, !actual && estilos.textoPreguntaAnterior]}
        >
          {mensaje.texto}
        </TextoV2>
      </View>
    );
  }
  return (
    <View style={estilos.respuesta}>
      <EtiquetaGrupo accessibilityRole="text">Respuesta</EtiquetaGrupo>
      <View
        testID="burbuja-asistente"
        accessible
        accessibilityLabel={`Asistente: ${mensaje.texto}`}
      >
        <TextoV2
          variante="cuerpo"
          style={[estilos.textoRespuesta, !actual && estilos.textoRespuestaAnterior]}
        >
          {mensaje.texto}
        </TextoV2>
      </View>
      {mensaje.acciones.length > 0 ? (
        <View style={estilos.acciones} testID="acciones-asistente">
          {mensaje.acciones.map((accion) => (
            <Pressable
              key={accion.clave}
              accessibilityRole="button"
              accessibilityState={{ busy: abriendo === accion.clave, disabled: abriendo === accion.clave }}
              disabled={abriendo === accion.clave}
              onPress={() => onEjecutar(accion)}
              style={({ pressed }) => [estilos.accion, pressed && estilos.presionada]}
            >
              <TextoV2 variante="filaTitulo" style={estilos.textoAccion}>
                {accion.etiqueta}
              </TextoV2>
              <TextoV2 variante="filaTitulo" color={v2.colores.textoTer} accessible={false}>
                {abriendo === accion.clave ? '…' : '→'}
              </TextoV2>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  marco: { flex: 1, backgroundColor: v2.colores.yeso },
  lista: { flex: 1 },
  contenido: { paddingHorizontal: 22, paddingTop: 8, paddingBottom: 24, gap: 6 },
  encabezado: { gap: 4, marginBottom: 8 },
  sugerencias: { marginTop: 12 },
  sugerencia: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 52,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: v2.colores.lineaFuerte,
  },
  textoSugerencia: { flex: 1, fontFamily: fuentes.negrita, fontSize: 16 },
  presionada: { opacity: 0.7 },
  pregunta: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    marginTop: 18,
    paddingBottom: 10,
    borderBottomWidth: 2,
    borderBottomColor: v2.colores.tinta,
  },
  chispa: { marginBottom: 6 },
  textoPregunta: { flex: 1, fontSize: 28, lineHeight: 30, letterSpacing: -0.9 },
  textoPreguntaAnterior: { fontSize: 20, lineHeight: 23, letterSpacing: -0.5 },
  respuesta: { gap: 8, marginTop: 10 },
  textoRespuesta: { fontSize: 20, lineHeight: 27 },
  textoRespuestaAnterior: { fontSize: 16, lineHeight: 23, color: v2.colores.textoSec },
  acciones: { marginTop: 8, borderTopWidth: v2.medidas.lineaGruesa, borderTopColor: v2.colores.tinta },
  accion: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: v2.medidas.areaTactilMinima,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: v2.colores.linea,
  },
  textoAccion: { flex: 1 },
  escribiendo: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  cursor: { width: 3, height: 22, backgroundColor: v2.colores.ladrillo },
  barra: {
    paddingHorizontal: 22,
    paddingTop: 8,
    backgroundColor: v2.colores.yeso,
    borderTopWidth: 1,
    borderTopColor: v2.colores.linea,
  },
  filaCompositor: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    borderBottomWidth: 2,
    borderBottomColor: v2.colores.tinta,
  },
  campo: {
    flex: 1,
    minHeight: ALTO_MINIMO_CAMPO,
    maxHeight: ALTO_MAXIMO_CAMPO,
    paddingTop: RELLENO_VERTICAL_CAMPO,
    paddingBottom: RELLENO_VERTICAL_CAMPO,
    paddingHorizontal: 0,
    fontFamily: fuentes.media,
    fontSize: 16,
    lineHeight: LINEA_COMPOSITOR,
    color: v2.colores.tinta,
  },
  enviar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: v2.medidas.areaTactilMinima,
    paddingHorizontal: 4,
    paddingBottom: 0,
    justifyContent: 'center',
  },
});
