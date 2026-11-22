// Recibos en la app (N1-A): el bloque "Recibo" del detalle de un pago aprobado (arrendador) y la hoja del
// inquilino. Ambos comparten el panel con la etiqueta, la fecha, la huella (primeros 12 caracteres, con
// "Copiar huella"), "Descargar y compartir" y "Verificar autenticidad". La URL firmada caduca: cada
// descarga vuelve a pedir el recibo justo antes y nunca se guarda, ni se registra.

import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorApi } from '../../api/cliente';
import { mensajeDeError } from '../../api/errores';
import {
  obtenerRecibo,
  obtenerReciboInquilino,
  type Recibo,
  type ReciboVista,
  sinUrlRecibo,
} from '../../api/recibos';
import { useRecibo } from '../../consultas/recibos';
import { colores, espaciado, tintaAlfa } from '../../tema';
import { descargarYCompartir, ErrorDescarga } from '../../utilidades/documentos';
import { formatearFechaCorta } from '../../utilidades/fechas';
import { Aviso } from '../Aviso';
import { Boton } from '../Boton';
import { EncabezadoSeccion } from '../EncabezadoSeccion';
import { EsqueletoCarga } from '../EsqueletoCarga';
import { Superficie } from '../Superficie';
import { Texto } from '../Texto';

export const MENSAJE_SIN_ARCHIVO =
  'Archivo no disponible por ahora. Intenta de nuevo en unos minutos.';
const MENSAJE_DESCARGA_FALLIDA = 'No pudimos descargar el documento. Inténtalo de nuevo.';
const MENSAJE_ENLACE_FALLIDO = 'No pudimos abrir el enlace de verificación.';

/** Los primeros 12 caracteres de la huella SHA-256: lo que se ve; la huella completa se copia. */
export const huellaCorta = (huella: string) => `${huella.slice(0, 12)}…`;

/** Abre el enlace público de verificación (el del código QR) en el navegador. */
export async function abrirVerificacion(url: string): Promise<string | null> {
  try {
    await Linking.openURL(url);
    return null;
  } catch {
    return MENSAJE_ENLACE_FALLIDO;
  }
}

/**
 * Descargar y compartir un documento emitido. `pedir` vuelve a pedir el recurso justo antes (la URL
 * firmada es temporal): una descarga a la vez; sin URL, un mensaje claro; cualquier fallo es el mismo
 * mensaje (el error nativo puede traer la URL en su texto y no se muestra).
 */
export function useDescarga() {
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const enVuelo = useRef(false);

  async function descargar<T extends { url_firmada: string | null }>(
    pedir: () => Promise<T>,
    nombreArchivo: (fresco: T) => string,
    titulo: 'Compartir recibo' | 'Compartir paz y salvo',
  ): Promise<void> {
    if (enVuelo.current) return;
    enVuelo.current = true;
    setOcupado(true);
    setMensaje(null);
    try {
      const fresco = await pedir();
      if (!fresco.url_firmada) {
        setMensaje(MENSAJE_SIN_ARCHIVO);
        return;
      }
      await descargarYCompartir(fresco.url_firmada, nombreArchivo(fresco), { titulo });
    } catch (falla) {
      setMensaje(falla instanceof ErrorDescarga ? MENSAJE_DESCARGA_FALLIDA : mensajeDeError(falla));
    } finally {
      enVuelo.current = false;
      setOcupado(false);
    }
  }

  return { ocupado, mensaje, descargar };
}

/** `recibo-R-000123.pdf` */
export const nombreArchivoRecibo = (etiqueta: string) => `recibo-${etiqueta}.pdf`;

/**
 * Etiqueta, fecha de emisión, huella y las tres acciones. `obtenerFresco` pide el recibo otra vez para
 * descargar; los datos que se ven pueden venir de antes (no llevan URL).
 */
export function PanelRecibo({
  recibo,
  obtenerFresco,
}: {
  recibo: ReciboVista;
  obtenerFresco: () => Promise<Recibo>;
}) {
  const descarga = useDescarga();
  const [aviso, setAviso] = useState<{ tono: 'exito' | 'peligro'; texto: string } | null>(null);

  async function copiar() {
    try {
      await Clipboard.setStringAsync(recibo.hash_sha256);
      setAviso({ tono: 'exito', texto: 'Huella copiada' });
    } catch {
      setAviso({ tono: 'peligro', texto: 'No pudimos copiar la huella.' });
    }
  }

  async function verificar() {
    const fallo = await abrirVerificacion(recibo.url_verificacion);
    setAviso(fallo ? { tono: 'peligro', texto: fallo } : null);
  }

  return (
    <View testID="panel-recibo" style={estilos.grupo}>
      <View style={estilos.datos}>
        <Texto variante="tituloSeccion">{recibo.etiqueta}</Texto>
        <Texto variante="secundario" color={colores.textoSecundario}>
          {`Emitido el ${formatearFechaCorta(recibo.emitido_en)}`}
        </Texto>
        <Texto variante="secundario" color={colores.textoSecundario} cifras selectable>
          {`Huella ${huellaCorta(recibo.hash_sha256)}`}
        </Texto>
      </View>
      <Boton
        titulo="Descargar y compartir"
        tituloCargando="Descargando…"
        variante="acento"
        ancho="completo"
        cargando={descarga.ocupado}
        onPress={() =>
          void descarga.descargar(
            obtenerFresco,
            (fresco) => nombreArchivoRecibo(fresco.etiqueta),
            'Compartir recibo',
          )
        }
      />
      <Boton
        titulo="Verificar autenticidad"
        variante="secundario"
        ancho="completo"
        onPress={() => void verificar()}
      />
      <Boton
        titulo="Copiar huella"
        variante="secundario"
        ancho="completo"
        onPress={() => void copiar()}
      />
      {descarga.mensaje ? <Aviso mensaje={descarga.mensaje} /> : null}
      {aviso ? <Aviso tono={aviso.tono} mensaje={aviso.texto} /> : null}
    </View>
  );
}

/**
 * Bloque "Recibo" del detalle de un pago APROBADO del arrendador. "Ver recibo" lo pide (si el pago
 * aprobado aún no tiene recibo, el servidor lo crea). 409 PAGO_NO_APROBADO: el pago cambió; se refresca.
 */
export function BloqueRecibo({
  pagoId,
  alNoAprobado,
}: {
  pagoId: string;
  alNoAprobado: () => void;
}) {
  const [pedido, setPedido] = useState(false);
  const consulta = useRecibo(pagoId, pedido);
  const { data, error, isPending, isFetching, refetch } = consulta;

  useEffect(() => {
    if (error instanceof ErrorApi && error.codigo === 'PAGO_NO_APROBADO') alNoAprobado();
    // Solo cuando llega un error nuevo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error]);

  function ver() {
    if (!pedido) setPedido(true);
    else void refetch();
  }

  return (
    <View testID="bloque-recibo" style={estilos.seccion}>
      <EncabezadoSeccion titulo="Recibo" />
      <Superficie style={estilos.grupo}>
        {data ? (
          <PanelRecibo recibo={data} obtenerFresco={() => obtenerRecibo(pagoId)} />
        ) : pedido && isPending && isFetching ? (
          <EsqueletoCarga filas={2} />
        ) : (
          <>
            {error ? <Aviso mensaje={mensajeDeError(error)} /> : null}
            <Boton titulo="Ver recibo" variante="secundario" ancho="completo" onPress={ver} />
          </>
        )}
      </Superficie>
    </View>
  );
}

type EstadoHoja =
  | { tipo: 'cargando' }
  | { tipo: 'listo'; recibo: ReciboVista }
  | { tipo: 'error'; mensaje: string };

/**
 * Hoja del inquilino con un recibo: al abrirla pide el recibo de nuevo (si no existía, el servidor lo
 * crea) y ofrece descargar, verificar y copiar la huella. Los datos viven solo en el estado de la hoja.
 */
export function HojaRecibo({
  contratoId,
  pagoId,
  alCerrar,
}: {
  contratoId: string;
  pagoId: string;
  alCerrar: () => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const [estado, setEstado] = useState<EstadoHoja>({ tipo: 'cargando' });

  useEffect(() => {
    let vigente = true;
    obtenerReciboInquilino(contratoId, pagoId)
      .then((recibo) => {
        if (vigente) setEstado({ tipo: 'listo', recibo: sinUrlRecibo(recibo) });
      })
      .catch((falla: unknown) => {
        if (vigente) setEstado({ tipo: 'error', mensaje: mensajeDeError(falla) });
      });
    return () => {
      vigente = false;
    };
  }, [contratoId, pagoId]);

  return (
    <Modal visible transparent animationType="slide" onRequestClose={alCerrar}>
      <View style={estilos.cubierta}>
        <Pressable
          accessibilityLabel="Cerrar recibo"
          accessibilityRole="button"
          style={estilos.fondo}
          onPress={alCerrar}
        />
        <View
          testID="hoja-recibo"
          style={[estilos.hoja, { paddingBottom: Math.max(bottom, espaciado.md) + espaciado.md }]}
        >
        <Texto variante="tituloSeccion" accessibilityRole="header">
          Recibo
        </Texto>
        {estado.tipo === 'cargando' ? <EsqueletoCarga filas={2} /> : null}
        {estado.tipo === 'error' ? <Aviso mensaje={estado.mensaje} /> : null}
        {estado.tipo === 'listo' ? (
          <PanelRecibo
            recibo={estado.recibo}
            obtenerFresco={() => obtenerReciboInquilino(contratoId, pagoId)}
          />
        ) : null}
          <Boton titulo="Cerrar" variante="secundario" ancho="completo" onPress={alCerrar} />
        </View>
      </View>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  seccion: { gap: espaciado.xs },
  grupo: { gap: espaciado.sm },
  datos: { gap: 2 },
  cubierta: { flex: 1 },
  fondo: { flex: 1, backgroundColor: tintaAlfa(0.45) },
  hoja: {
    gap: espaciado.sm,
    padding: espaciado.lg,
    backgroundColor: colores.superficie,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
});
