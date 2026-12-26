import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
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
import { esEmergencia, resumenDeTexto, textoConsultado } from '@/asistente/textos';
import { useConversacion } from '@/asistente/useConversacion';
import { Aviso } from '@/componentes/Aviso';
import { useReducirMovimiento } from '@/componentes/v6/useReducirMovimiento';
import { useSolapamientoTeclado } from '@/componentes/v6/useSolapamientoTeclado';
import { conexionDeLaApp } from '@/api/conexion';
import { useConectando, useSinInternet } from '@/consultas/conexion';
import type { RolSesion } from '@/sesion/tipos';
import { fuentes, v6 } from '@/tema';
import { ErrorDescarga } from '@/utilidades/documentos';

import { AvisoEmergencia } from '../AvisoEmergencia';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace, Pildora } from '../Acciones';
import { Boton } from '../Boton';
import { Burbuja } from '../Burbuja';
import { CabeceraTitulo } from '../Cabeceras';
import { Icono } from '../Icono';
import { Fila } from '../Listas';
import { fraseDeEspera, PROBAR_OTRA_VEZ } from '../MensajeConexion';
import { Apoyo, Cuerpo, Seccion } from '../Textos';
import { BorradorArregloChat } from './BorradorArregloChat';
import { BorradorCobrosChat } from './BorradorCobrosChat';
import { BorradorContratoChat } from './BorradorContratoChat';
import { BotonReintentar } from './BotonReintentar';
import { FuentesLegales } from './FuentesLegales';
import { TarjetaRespuesta } from './TarjetaRespuesta';

export const LARGO_MAXIMO_CAMPO = LARGO_MAXIMO_MENSAJE;
/** Una línea del compositor, en px (letra de 18 con interlineado 24). */
export const LINEA_COMPOSITOR = 24;
/** El compositor crece hasta 4 líneas y, de ahí, se desplaza por dentro. */
export const LINEAS_MAXIMAS_COMPOSITOR = 4;
const RELLENO_VERTICAL_CAMPO = 14;
const BORDE_CAMPO = 2;
export const ALTO_MAXIMO_CAMPO =
  LINEA_COMPOSITOR * LINEAS_MAXIMAS_COMPOSITOR + (RELLENO_VERTICAL_CAMPO + BORDE_CAMPO) * 2 - 2;
const ALTO_MINIMO_CAMPO = LINEA_COMPOSITOR + (RELLENO_VERTICAL_CAMPO + BORDE_CAMPO) * 2;

const BAJADA: Record<RolSesion, string> = {
  arrendador: 'Te prepara cosas. Tú confirmas.',
  inquilino: 'Pregunta lo que quieras de tu arriendo',
};

interface Props {
  /** El rol activo: el del grupo de rutas desde el que se abrió (arrendador o inquilino). */
  rol: RolSesion;
  /** Los roles de la sesión (hoy uno solo); con ambos, el rol se manda al servidor. */
  rolesDeLaSesion?: readonly RolSesion[];
}

export function PantallaAsistente({ rol, rolesDeLaSesion }: Props) {
  const router = useRouter();
  const volver = useVolver(rol === 'arrendador' ? '/mas-arrendador' : '/mas');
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
  const conectando = useConectando();
  const sinInternet = useSinInternet();
  const { bottom } = useSafeAreaInsets();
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
      <CabeceraTitulo
        titulo="Asistente"
        bajada={BAJADA[rol]}
        onVolver={volver}
        derecha={
          mensajes.length > 0 || error || !vacio ? (
            <Pildora titulo="Empezar de nuevo" onPress={reiniciar} />
          ) : null
        }
      />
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
            <Seccion>¿En qué te ayudo?</Seccion>
            {sugerencias.map((sugerencia) => (
              <FilaSugerencia
                key={sugerencia.titulo}
                sugerencia={sugerencia}
                conNota
                onPress={() => usarSugerencia(sugerencia)}
              />
            ))}
            <Apoyo style={estilos.orientacion} testID="texto-fijo-asistente">
              Prepara borradores que tú confirmas. No envía ni aprueba nada solo. En temas legales orienta; no reemplaza a un abogado.
            </Apoyo>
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
          <Burbuja testID="escribiendo">
            <Cuerpo accessibilityLiveRegion="polite">
              {conectando ? fraseDeEspera(sinInternet) : 'Revisando tus datos…'}
            </Cuerpo>
            {conectando && sinInternet ? (
              <Enlace titulo={PROBAR_OTRA_VEZ} alInicio onPress={conexionDeLaApp.insistir} />
            ) : null}
          </Burbuja>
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
            <Seccion>También puedo</Seccion>
            {restantes.map((sugerencia) => (
              <FilaSugerencia
                key={sugerencia.titulo}
                sugerencia={sugerencia}
                onPress={() => usarSugerencia(sugerencia)}
              />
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
            placeholder="Escribe aquí…"
            placeholderTextColor={v6.colores.apoyo}
            cursorColor={v6.colores.tinta}
            selectionColor={v6.colores.ambar}
            value={texto}
            onChangeText={escribir}
            maxLength={LARGO_MAXIMO_CAMPO}
            multiline
            autoCapitalize="sentences"
            textAlignVertical="top"
            testID="campo-pregunta"
            style={estilos.campo}
          />
          <BotonEnviar enviando={enviando} deshabilitado={vacio} onPress={() => mandar(texto)} />
        </View>
        {texto === '' ? <Apoyo style={estilos.nota}>También puedes dictar con el micrófono del teclado.</Apoyo> : null}
        <Apoyo style={estilos.nota}>No escribas cédulas ni teléfonos.</Apoyo>
      </View>
    </View>
  );
}

function FilaSugerencia({
  sugerencia: { titulo, nota, dibujo },
  conNota = false,
  onPress,
}: {
  sugerencia: Sugerencia;
  conNota?: boolean;
  onPress: () => void;
}) {
  return (
    <Fila
      testID="sugerencia"
      titulo={titulo}
      detalle={conNota ? nota : undefined}
      dibujo={dibujo}
      accessibilityLabel={titulo}
      onPress={onPress}
    />
  );
}

/** El círculo con la flecha hacia arriba; mientras responde, gira. */
function BotonEnviar({
  enviando,
  deshabilitado,
  onPress,
}: {
  enviando: boolean;
  deshabilitado: boolean;
  onPress: () => void;
}) {
  const inactivo = enviando || deshabilitado;
  return (
    <Pressable
      testID="enviar-pregunta"
      accessibilityRole="button"
      accessibilityLabel={enviando ? 'Enviando…' : 'Enviar pregunta'}
      accessibilityState={{ disabled: inactivo, busy: enviando }}
      disabled={inactivo}
      onPress={onPress}
      style={({ pressed }) => [estilos.enviar, inactivo && estilos.inactivo, pressed && estilos.presionado]}
    >
      {enviando ? (
        <ActivityIndicator color={v6.colores.sobreTinta} />
      ) : (
        <Icono nombre="arriba" tamano={26} color={v6.colores.sobreTinta} />
      )}
    </Pressable>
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
      <View
        testID="burbuja-persona"
        accessible
        accessibilityRole="header"
        accessibilityLabel={`Tú: ${mensaje.texto}`}
      >
        <Burbuja propia>
          <Cuerpo>{mensaje.texto}</Cuerpo>
        </Burbuja>
      </View>
    );
  }
  return <Respuesta {...props} />;
}

function Respuesta({ mensaje, reemplazado, abriendo, onEjecutar }: PropsTurno) {
  // Al pintarse la ficha (y otra vez al volver a la pantalla): decide si «a las…» necesita la fecha.
  const [ahora] = useState(() => new Date(Date.now()));
  const [verTodo, setVerTodo] = useState(false);
  const { borrador } = mensaje;
  const { resumen, hayMas } = borrador
    ? resumenDeTexto(mensaje.texto, borrador)
    : { resumen: mensaje.texto, hayMas: false };
  const texto = verTodo ? mensaje.texto : resumen;
  return (
    <View style={estilos.respuesta}>
      {esEmergencia(mensaje) ? <AvisoEmergencia conLlamadas /> : null}
      <View testID="burbuja-asistente" accessible accessibilityLabel={`Asistente: ${texto}`}>
        <Burbuja>
          <Cuerpo>{texto}</Cuerpo>
        </Burbuja>
      </View>
      {hayMas ? (
        <Enlace
          titulo={verTodo ? 'Ver menos' : 'Ver todo'}
          accessibilityLabel={verTodo ? 'Ver menos de la respuesta' : 'Ver toda la respuesta'}
          alInicio
          onPress={() => setVerTodo(!verTodo)}
        />
      ) : null}
      {borrador?.tipo === 'CONTRATO' ? (
        <BorradorContratoChat mensaje={mensaje} borrador={borrador} reemplazado={reemplazado} />
      ) : null}
      {borrador?.tipo === 'COBROS' ? (
        <BorradorCobrosChat mensaje={mensaje} borrador={borrador} reemplazado={reemplazado} />
      ) : null}
      {borrador?.tipo === 'ARREGLO' ? (
        <BorradorArregloChat mensaje={mensaje} borrador={borrador} reemplazado={reemplazado} />
      ) : null}
      {mensaje.tarjetas?.map((tarjeta, i) => (
        <TarjetaRespuesta key={i} tarjeta={tarjeta} onAbrir={onEjecutar} />
      ))}
      {mensaje.fuentes?.length ? <FuentesLegales fuentes={mensaje.fuentes} /> : null}
      {mensaje.calculadoEn ? <Apoyo>{textoConsultado(mensaje.calculadoEn, ahora)}</Apoyo> : null}
      {mensaje.acciones.length > 0 ? (
        <View testID="acciones-asistente" style={estilos.acciones}>
          {mensaje.acciones.map((accion) => (
            <Boton
              key={accion.clave}
              titulo={accion.etiqueta}
              tituloCargando={`${accion.etiqueta}…`}
              accessibilityLabel={accion.etiqueta}
              cargando={abriendo === accion.clave}
              variante="secundario"
              onPress={() => onEjecutar(accion)}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const c = v6.colores;
const estilos = StyleSheet.create({
  marco: { flex: 1, backgroundColor: c.fondo },
  lista: { flex: 1 },
  contenido: { paddingHorizontal: v6.medidas.margen, paddingTop: 20, paddingBottom: 24, gap: 18 },
  sugerencias: { gap: 6 },
  orientacion: { marginTop: 12 },
  respuesta: { gap: 14 },
  acciones: { gap: 8 },
  barra: { gap: 4, paddingHorizontal: v6.medidas.margen, paddingTop: 10, backgroundColor: c.fondo },
  filaCompositor: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginBottom: 2 },
  nota: { fontSize: 15, lineHeight: 20 },
  campo: {
    flex: 1,
    minHeight: ALTO_MINIMO_CAMPO,
    maxHeight: ALTO_MAXIMO_CAMPO,
    paddingVertical: RELLENO_VERTICAL_CAMPO,
    paddingHorizontal: 18,
    borderWidth: BORDE_CAMPO,
    borderColor: c.bordeCampo,
    borderRadius: 28,
    backgroundColor: c.fondo,
    fontFamily: fuentes.regular,
    fontSize: 18,
    lineHeight: LINEA_COMPOSITOR,
    color: c.tinta,
  },
  enviar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.tinta,
  },
  inactivo: { opacity: 0.45 },
  presionado: { opacity: 0.8 },
});
