// Recibos en la app (N1-A): la hoja del inquilino con su recibo en papel (número, fecha, huella: primeros 12
// caracteres, con "Copiar huella"), "Descargar y compartir" y "Verificar autenticidad"; y la descarga que
// comparten los dos roles. La URL firmada caduca: cada descarga vuelve a pedir el recibo justo antes y nunca se
// guarda, ni se registra. El recibo del arrendador es v5/pagos/ReciboEnPapel.

import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { mensajeDeError } from '../../api/errores';
import {
  obtenerReciboInquilino,
  type Recibo,
  type ReciboVista,
  sinUrlRecibo,
} from '../../api/recibos';
import { mesDePeriodo } from '../../contratos/acciones';
import { fuentes, v5 } from '../../tema';
import { centavosAPesosTexto } from '../../utilidades/dinero';
import { descargarYCompartir, ErrorDescarga } from '../../utilidades/documentos';
import { formatearFechaCorta } from '../../utilidades/fechas';
import { Aviso } from '../Aviso';
import { EsqueletoCarga } from '../EsqueletoCarga';
import { HojaInferior } from '../v2/HojaInferior';
import { Boton } from '../v5/Boton';
import { BotonTexto } from '../v5/BotonTexto';
import { Ceja } from '../v5/Ceja';
import { Cifra } from '../v5/Cifra';
import { Papel } from '../v5/Papel';
import { Sello } from '../v5/Sello';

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

/** Lo que se sabe del pago antes de que llegue el recibo. */
interface PagoDelRecibo {
  periodo: string;
  monto_centavos: number;
}

/**
 * El recibo en papel: mes y valor del pago, número, fecha de emisión y huella, con las tres acciones debajo.
 * `obtenerFresco` pide el recibo otra vez para descargar; los datos que se ven pueden venir de antes (no
 * llevan URL).
 */
function PanelRecibo({
  recibo,
  pago,
  sello,
  obtenerFresco,
}: {
  recibo: ReciboVista;
  pago?: PagoDelRecibo;
  sello?: 'pagado' | 'abono' | null;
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
      <Papel estiloContenido={estilos.papel}>
        <Ceja>Recibo de arriendo</Ceja>
        <Cifra tamano={16} fuerte>
          {recibo.etiqueta}
        </Cifra>
        {pago ? (
          <>
            <Cifra tamano={24} fuerte>
              {centavosAPesosTexto(pago.monto_centavos)}
            </Cifra>
            <Text style={estilos.concepto}>
              {`Arriendo de ${mesDePeriodo(pago.periodo).toLowerCase()}`}
            </Text>
          </>
        ) : null}
        <Text style={estilos.nota}>{`Emitido el ${formatearFechaCorta(recibo.emitido_en)}`}</Text>
        <Cifra tamano={13} selectable>
          {`Huella ${huellaCorta(recibo.hash_sha256)}`}
        </Cifra>
        {sello ? <Sello tipo={sello} style={estilos.sello} /> : null}
      </Papel>
      <Boton
        titulo="Descargar y compartir"
        tituloCargando="Descargando…"
        icono="descarga"
        cargando={descarga.ocupado}
        onPress={() =>
          void descarga.descargar(
            obtenerFresco,
            (fresco) => nombreArchivoRecibo(fresco.etiqueta),
            'Compartir recibo',
          )
        }
      />
      {descarga.mensaje ? <Aviso mensaje={descarga.mensaje} /> : null}
      <View style={estilos.acciones}>
        <BotonTexto titulo="Verificar autenticidad" onPress={() => void verificar()} />
        <BotonTexto titulo="Copiar huella" icono="copiar" onPress={() => void copiar()} />
      </View>
      {aviso ? <Aviso tono={aviso.tono} mensaje={aviso.texto} /> : null}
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
  pago,
  sello,
  alCerrar,
}: {
  contratoId: string;
  pagoId: string;
  /** El mes y el valor, si quien la abre los tiene. */
  pago?: PagoDelRecibo;
  sello?: 'pagado' | 'abono' | null;
  alCerrar: () => void;
}) {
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
    <HojaInferior testID="hoja-recibo" visible onCerrar={alCerrar} accessibilityLabel="Recibo">
      <View style={estilos.grupo}>
        {estado.tipo === 'cargando' ? <EsqueletoCarga filas={2} /> : null}
        {estado.tipo === 'error' ? <Aviso mensaje={estado.mensaje} /> : null}
        {estado.tipo === 'listo' ? (
          <PanelRecibo
            recibo={estado.recibo}
            pago={pago}
            sello={sello}
            obtenerFresco={() => obtenerReciboInquilino(contratoId, pagoId)}
          />
        ) : null}
        <Boton titulo="Cerrar" variante="linea" onPress={alCerrar} />
      </View>
    </HojaInferior>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 12 },
  papel: { gap: 6 },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20 },
  concepto: { fontFamily: fuentes.extranegrita, fontSize: 16, color: v5.colores.tinta },
  nota: { fontFamily: fuentes.media, fontSize: 14, lineHeight: 20, color: v5.colores.texto },
  sello: { alignSelf: 'flex-end', marginTop: 4 },
});
