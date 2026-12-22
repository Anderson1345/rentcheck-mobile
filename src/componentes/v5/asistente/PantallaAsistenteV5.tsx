import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { mensajeDeError } from '@/api/errores';
import {
  abrirDocumentoDelContrato,
  MENSAJE_DOCUMENTO_NO_ABRIO,
  MENSAJE_DOCUMENTO_NO_DISPONIBLE,
} from '@/asistente/abrirDocumento';
import type { AccionPreparada } from '@/asistente/acciones';
import { LARGO_MAXIMO_MENSAJE, type MensajeChat } from '@/asistente/conversacion';
import { SUGERENCIAS_ASISTENTE } from '@/asistente/sugerencias';
import { useConversacion } from '@/asistente/useConversacion';
import type { RolSesion } from '@/sesion/tipos';
import { fuentes, v5 } from '@/tema';
import { ErrorDescarga } from '@/utilidades/documentos';
import { Aviso } from '@/componentes/Aviso';
import { BotonReintentar } from '@/componentes/asistente/BotonReintentar';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import { useReducirMovimiento } from '@/componentes/v2/useReducirMovimiento';
import { useSolapamientoTeclado } from '@/componentes/v2/useSolapamientoTeclado';

import { Boton } from '../Boton';
import { BotonTexto } from '../BotonTexto';
import { Ceja } from '../Ceja';
import { CabeceraPantalla } from '../PantallaV5';
import { FilaCola } from '../FilaCola';
import { Papel } from '../Papel';
import { Titular } from '../Titular';

const NOTAS = {
  arrendador: ['Saldo vencido por persona', 'Comprobantes pendientes de revisión', 'Próximos vencimientos'],
  inquilino: ['Saldo de tu arriendo', 'Fecha límite del próximo pago', 'Recibo de tu último pago aprobado'],
};

const HORA_BOGOTA = new Intl.DateTimeFormat('es-CO', {
  timeZone: 'America/Bogota',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

function horaConsulta(instante: number) {
  return HORA_BOGOTA.format(instante).replace(/[\u00a0\u202f]/g, ' ');
}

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
  const { mensajes, enviando, error, reintento, textoFallido, enviar, reintentar, nuevaConversacion } =
    useConversacion({ rol, rolesDeLaSesion });
  const [texto, setTexto] = useState('');
  const { top, bottom } = useSafeAreaInsets();
  const { ref, solapamiento, alMedir } = useSolapamientoTeclado();
  const [abriendo, setAbriendo] = useState<string | null>(null);
  const [avisoAccion, setAvisoAccion] = useState<string | null>(null);
  const desplazamiento = useRef<ScrollViewInstance>(null);
  const inicioUltimoTurno = useRef(0);
  const documentoEnCurso = useRef(false);

  const reducirMovimiento = useReducirMovimiento();
  const generacion = useRef(0);
  const sugerencias = SUGERENCIAS_ASISTENTE[rol];
  const usadas = new Set(
    mensajes.filter((mensaje) => mensaje.autor === 'USUARIO').map((mensaje) => mensaje.texto),
  );
  const restantes = sugerencias.filter((pregunta) => !usadas.has(pregunta));

  const vacio = texto.trim() === '';

  /** Envía lo escrito (o una sugerencia). Si falla, lo escrito vuelve al campo para no perderlo. */
  async function mandar(textoAEnviar: string) {
    const limpio = textoAEnviar.trim();
    if (limpio === '' || enviando) return;
    setTexto('');
    setAvisoAccion(null);
    const actual = generacion.current;
    const respondio = await enviar(limpio);
    if (!respondio && actual === generacion.current) {
      setTexto((borrador) => (borrador === '' ? limpio : borrador));
    }
  }

  /** "Reintentar": reenvía el último mensaje fallido sin que la persona lo reescriba. */
  async function reintentarUltimo() {
    const texto = textoFallido;
    if (texto === null || enviando) return;
    setAvisoAccion(null);
    // El campo tenía el texto devuelto por el fallo: se vacía para que no quede repetido.
    setTexto((actual) => (actual === texto ? '' : actual));
    const actual = generacion.current;
    const respondio = await reintentar();
    if (!respondio && actual === generacion.current) {
      setTexto((borrador) => (borrador === '' ? texto : borrador));
    }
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
    generacion.current += 1;
    inicioUltimoTurno.current = 0;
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
      <View style={[estilos.encabezado, { paddingTop: top + 8 }]}>
        <CabeceraPantalla
          titulo="Asistente"
          ceja="Solo consulta, no cambia nada"
          respaldo={rol === 'arrendador' ? '/mas-arrendador' : '/mas'}
          accion={
            mensajes.length > 0 || error || !vacio ? (
              <BotonTexto titulo="Nueva consulta" onPress={reiniciar} />
            ) : null
          }
        />
      </View>
      <ScrollView
        ref={desplazamiento}
        style={estilos.lista}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        // La página nueva empieza en su pregunta (no al final): la respuesta se lee desde arriba.
        onContentSizeChange={() =>
          desplazamiento.current?.scrollTo({ y: inicioUltimoTurno.current, animated: !reducirMovimiento })
        }
        contentContainerStyle={estilos.contenido}
        testID="conversacion"
      >
        {sinMensajes ? (
          <View style={estilos.sugerencias} testID="sugerencias">
            <Titular nivel="seccion">
              {rol === 'arrendador' ? 'Pregunta sobre tus arriendos' : 'Pregunta sobre tu arriendo'}
            </Titular>
            {sugerencias.map((pregunta, indice) => (
              <FilaCola
                key={pregunta}
                numero={indice + 1}
                titulo={pregunta}
                subtitulo={NOTAS[rol][indice]}
                accessibilityLabel={pregunta}
                onPress={() => void mandar(pregunta)}
              />
            ))}
            <TextoV2 variante="filaSubtitulo" style={estilos.orientacion} testID="texto-fijo-asistente">
              Responde con los datos que ya tienes en RentCheck. Lo que diga de la ley orienta; no reemplaza a un abogado.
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
            onReintentar={() => void reintentarUltimo()}
          />
        ) : null}
        {avisoAccion ? <Aviso mensaje={avisoAccion} /> : null}
        {!sinMensajes && !enviando && restantes.length > 0 ? (
          <View style={estilos.sugerencias}>
            <Ceja>También puedes preguntar</Ceja>
            {restantes.map((pregunta) => (
              <BotonTexto key={pregunta} titulo={pregunta} icono="flecha" iconoAlFinal
                onPress={() => void mandar(pregunta)} />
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
            accessibilityLabel="Escribe tu pregunta"
            placeholder={mensajes.length > 0 ? 'Escribe otra pregunta…' : 'Escribe tu pregunta…'}
            placeholderTextColor={v5.colores.texto}
            value={texto}
            onChangeText={setTexto}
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
            onPress={() => void mandar(texto)}
          />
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

function Turno({ mensaje, abriendo, onEjecutar }: {
  mensaje: MensajeChat;
  abriendo: string | null;
  onEjecutar: (accion: AccionPreparada) => void;
}) {
  if (mensaje.autor === 'USUARIO') {
    return (
      <View testID="burbuja-persona" accessible accessibilityRole="header"
        accessibilityLabel={`Tú: ${mensaje.texto}`} style={estilos.pregunta}>
        <TextoV2 variante="filaTitulo">{mensaje.texto}</TextoV2>
      </View>
    );
  }
  return <FichaRespuesta mensaje={mensaje} abriendo={abriendo} onEjecutar={onEjecutar} />;
}

function FichaRespuesta({ mensaje, abriendo, onEjecutar }: {
  mensaje: MensajeChat;
  abriendo: string | null;
  onEjecutar: (accion: AccionPreparada) => void;
}) {
  // La ficha se monta cuando useConversacion incorpora la respuesta al hilo.
  const [hora] = useState(() => horaConsulta(Date.now()));
  return (
    <Papel style={estilos.ficha} estiloContenido={estilos.respuesta}>
      <View testID="burbuja-asistente" accessible accessibilityLabel={`Asistente: ${mensaje.texto}`}>
        <TextoV2 variante="cuerpo">{mensaje.texto}</TextoV2>
      </View>
      <Ceja>{'Consultado a las ' + hora}</Ceja>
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

  },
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
