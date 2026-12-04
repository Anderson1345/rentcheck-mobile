import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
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
import type { MensajeChat } from '@/asistente/conversacion';
import { SUGERENCIAS_ASISTENTE, TEXTO_FIJO_ASISTENTE } from '@/asistente/sugerencias';
import { useConversacion } from '@/asistente/useConversacion';
import type { RolSesion } from '@/sesion/tipos';
import { colores, espaciado, radios, sombras, tintaAlfa, v2 } from '@/tema';
import { ErrorDescarga } from '@/utilidades/documentos';
import { Aviso } from '@/componentes/Aviso';
import { BotonInquilino as Boton, TextoInquilino as Texto } from '@/componentes/v2/inquilino/BaseInquilino';
import { BotonReintentar } from '@/componentes/asistente/BotonReintentar';
import { CampoTexto } from '@/componentes/CampoTexto';
import { Indicador } from '@/componentes/Indicador';

const LARGO_MAXIMO_CAMPO = 1000;

interface Props {
  /** El rol activo: el del grupo de rutas desde el que se abrió (arrendador o inquilino). */
  rol: RolSesion;
  /** Los roles de la sesión (hoy uno solo); con ambos, el rol se manda al servidor. */
  rolesDeLaSesion?: readonly RolSesion[];
}

/**
 * Chat del asistente (ASIS-A1, D-35): consulta y orienta; NUNCA hace cambios ni aprueba pagos. Los botones
 * bajo cada respuesta los arma el servidor y la app solo los ejecuta con pantallas y endpoints que ya
 * existen. El texto del asistente se muestra tal cual, como texto plano: ningún enlace del texto se abre.
 * La conversación vive solo en memoria (ver useConversacion).
 */
export function PantallaAsistente({ rol, rolesDeLaSesion }: Props) {
  const router = useRouter();
  const { mensajes, enviando, error, reintento, textoFallido, enviar, reintentar, nuevaConversacion } =
    useConversacion({
    rol,
    rolesDeLaSesion,
  });
  const [texto, setTexto] = useState('');
  const { bottom } = useSafeAreaInsets();
  const [abriendo, setAbriendo] = useState<string | null>(null);
  const [avisoAccion, setAvisoAccion] = useState<string | null>(null);
  const desplazamiento = useRef<ScrollViewInstance>(null);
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

  return (
    <KeyboardAvoidingView style={estilos.marco} behavior="padding">
      <View style={estilos.encabezado}>
        <Texto variante="secundario" color={colores.textoSecundario} testID="texto-fijo-asistente">
          {TEXTO_FIJO_ASISTENTE}
        </Texto>
        {mensajes.length > 0 ? (
          <Boton
            titulo="Nueva conversación"
            variante="secundario"
            onPress={reiniciar}
            style={estilos.botonNueva}
          />
        ) : null}
      </View>

      <ScrollView
        ref={desplazamiento}
        style={estilos.lista}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => desplazamiento.current?.scrollToEnd({ animated: true })}
        contentContainerStyle={estilos.contenido}
        testID="conversacion"
      >
        {sinMensajes ? (
          <View style={estilos.sugerencias} testID="sugerencias">
            <Texto variante="etiqueta" color={colores.textoFuerte}>
              Prueba preguntando
            </Texto>
            {SUGERENCIAS_ASISTENTE[rol].map((pregunta) => (
              <Pressable
                key={pregunta}
                accessibilityRole="button"
                accessibilityLabel={pregunta}
                onPress={() => void mandar(pregunta)}
                style={({ pressed }) => [estilos.chip, pressed && estilos.chipPresionado]}
              >
                <Texto variante="cuerpoFuerte" color={colores.tinta}>
                  {pregunta}
                </Texto>
              </Pressable>
            ))}
          </View>
        ) : null}

        {mensajes.map((mensaje) => (
          <Burbuja key={mensaje.id} mensaje={mensaje}>
            {mensaje.acciones.length > 0 ? (
              <View style={estilos.acciones} testID="acciones-asistente">
                {mensaje.acciones.map((accion) => (
                  <Boton
                    key={accion.clave}
                    titulo={accion.etiqueta}
                    variante="secundario"
                    ancho="completo"
                    cargando={abriendo === accion.clave}
                    onPress={() => void ejecutar(accion)}
                  />
                ))}
              </View>
            ) : null}
          </Burbuja>
        ))}

        {enviando ? (
          <View
            style={[estilos.fila, estilos.filaAsistente]}
            accessibilityLiveRegion="polite"
            accessibilityLabel="El asistente está escribiendo"
            testID="escribiendo"
          >
            <View style={[estilos.burbuja, estilos.burbujaAsistente, estilos.escribiendo]}>
              <Indicador tamano={14} color={colores.tintaCapa} colorPista={tintaAlfa(0.15)} />
              <Texto variante="secundario" color={colores.textoSecundario}>
                Escribiendo…
              </Texto>
            </View>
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

      {/* Barra del compositor al final de la columna (no flotante): al abrir el teclado, el
          KeyboardAvoidingView sube la columna entera y la barra queda sobre el teclado. */}
      <View
        testID="compositor"
        style={[estilos.barra, { paddingBottom: Math.max(bottom, espaciado.md) + espaciado.xs }]}
      >
        <View style={estilos.compositor}>
          <CampoTexto
            etiqueta="Escribe tu pregunta"
            valor={texto}
            onCambio={setTexto}
            maxLength={LARGO_MAXIMO_CAMPO}
            returnKeyType="send"
            onSubmitEditing={() => void mandar(texto)}
            autoCapitalize="sentences"
          />
          <Boton
            titulo="Enviar"
            tituloCargando="Enviando…"
            ancho="completo"
            deshabilitado={vacio}
            cargando={enviando}
            onPress={() => void mandar(texto)}
          />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

/**
 * Una burbuja: la persona a la derecha, el asistente a la izquierda. El texto se pinta tal cual, como
 * texto plano (sin enlaces, sin formato): lo que llegue en él nunca se abre ni se interpreta.
 */
function Burbuja({
  mensaje,
  children,
}: {
  mensaje: MensajeChat;
  children?: React.ReactNode;
}) {
  const mia = mensaje.autor === 'USUARIO';
  return (
    <View style={[estilos.fila, mia ? estilos.filaPersona : estilos.filaAsistente]}>
      <View
        testID={mia ? 'burbuja-persona' : 'burbuja-asistente'}
        accessible
        accessibilityLabel={`${mia ? 'Tú' : 'Asistente'}: ${mensaje.texto}`}
        style={[estilos.burbuja, mia ? estilos.burbujaPersona : estilos.burbujaAsistente]}
      >
        <Texto variante="cuerpo" color={mia ? colores.sobreTinta : colores.texto}>
          {mensaje.texto}
        </Texto>
      </View>
      {children}
    </View>
  );
}

const estilos = StyleSheet.create({
  marco: { flex: 1, backgroundColor: v2.colores.yeso },
  encabezado: { gap: espaciado.sm, paddingHorizontal: espaciado.md, paddingTop: espaciado.xs },
  botonNueva: { alignSelf: 'flex-start' },
  lista: { flex: 1 },
  contenido: { gap: espaciado.sm, padding: espaciado.md },
  sugerencias: { gap: espaciado.xs },
  chip: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: espaciado.md,
    paddingVertical: espaciado.xs,
    borderRadius: radios.medio,
    backgroundColor: v2.colores.yeso,
    boxShadow: `0 0 0 1px ${tintaAlfa(0.14)}`,
  },
  chipPresionado: { backgroundColor: colores.deshabilitado },
  fila: { gap: espaciado.xs },
  filaPersona: { alignItems: 'flex-end' },
  filaAsistente: { alignItems: 'flex-start' },
  burbuja: {
    maxWidth: '88%',
    paddingHorizontal: espaciado.md,
    paddingVertical: espaciado.sm,
    borderRadius: radios.medio,
  },
  burbujaPersona: { backgroundColor: colores.tinta, borderBottomRightRadius: radios.pequeno },
  burbujaAsistente: {
    backgroundColor: v2.colores.yeso,
    borderBottomLeftRadius: radios.pequeno,
    boxShadow: sombras.tarjeta,
  },
  escribiendo: { flexDirection: 'row', alignItems: 'center', gap: espaciado.xs },
  acciones: { alignSelf: 'stretch', gap: espaciado.xs },
  barra: {
    backgroundColor: v2.colores.yeso,
    paddingHorizontal: espaciado.xl,
    paddingTop: 14,
    boxShadow: sombras.barraAccion,
  },
  compositor: { gap: espaciado.sm },
});
