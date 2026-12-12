// El comprobante sobre la mesa de decisión (MesaCaptura). La lógica es la de ComprobantePago: la URL firmada
// es sensible y caduca, así que ANTES de ampliar o abrir se vuelve a pedir el pago y se usa la URL nueva;
// solo vive en memoria, la imagen no se guarda en disco y ningún error repite la URL.
import { type ReactNode, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  compartirComprobante,
  MENSAJE_COMPROBANTE_NO_SE_PUDO,
  type TipoArchivoComprobante,
} from '../../../pagos/comprobante';
import { fuentes, v5 } from '../../../tema';
import { MesaCaptura } from '../MesaCaptura';

export interface ComprobanteFresco {
  comprobante_url: string | null;
  comprobante_tipo: TipoArchivoComprobante;
}

interface Props {
  pagoId: string;
  tipo: TipoArchivoComprobante;
  url: string | null;
  /** Vuelve a pedir el pago y entrega su comprobante con la URL FRESCA (null si ya no existe). */
  obtenerFresco: () => Promise<ComprobanteFresco | null | undefined>;
  /** Línea bajo la hoja. */
  pie?: string;
  /** Lo que va encima del comprobante (el sello). */
  children?: ReactNode;
}

const DESCRIPCION = 'Comprobante del pago';

export function ComprobanteMesa({ pagoId, tipo, url, obtenerFresco, pie, children }: Props) {
  const [abriendo, setAbriendo] = useState(false);
  const [error, setError] = useState(false);
  const [noDisponible, setNoDisponible] = useState(false);
  const enCurso = useRef(false);

  async function abrirArchivo() {
    // Un toque a la vez: pedir el pago y descargar tardan.
    if (enCurso.current) return;
    enCurso.current = true;
    setAbriendo(true);
    setError(false);
    try {
      const fresco = await obtenerFresco();
      if (!fresco?.comprobante_url) {
        setNoDisponible(true);
        return;
      }
      await compartirComprobante(pagoId, fresco.comprobante_url, fresco.comprobante_tipo);
    } catch {
      // El error nativo puede traer la URL en su texto: siempre el mismo mensaje.
      setError(true);
    } finally {
      enCurso.current = false;
      setAbriendo(false);
    }
  }

  if (!url || noDisponible) {
    return <MesaCaptura uri={null} descripcion={DESCRIPCION} pie={pie} />;
  }

  if (tipo === 'IMAGEN') {
    return (
      <MesaCaptura
        uri={url}
        descripcion={DESCRIPCION}
        pie={pie}
        obtenerUri={async () => (await obtenerFresco())?.comprobante_url ?? null}
      >
        {children}
      </MesaCaptura>
    );
  }

  // PDF o tipo desconocido: se abre como archivo, sin suponer el tipo.
  return (
    <View style={estilos.fondo}>
      <MesaCaptura
        tipo="PDF"
        descripcion={DESCRIPCION}
        pie={pie}
        abriendo={abriendo}
        onAbrirPdf={() => void abrirArchivo()}
      >
        {children}
      </MesaCaptura>
      {error ? (
        <Text accessibilityRole="alert" style={estilos.error}>
          {MENSAJE_COMPROBANTE_NO_SE_PUDO}
        </Text>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  fondo: { backgroundColor: v5.colores.tinta, paddingBottom: 12 },
  error: {
    fontFamily: fuentes.media,
    fontSize: 14,
    textAlign: 'center',
    color: v5.colores.tintaSuave,
    paddingHorizontal: 20,
  },
});
