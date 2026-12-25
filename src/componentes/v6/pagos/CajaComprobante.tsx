// El comprobante que mandó la persona, sobre menta. La URL firmada es sensible y caduca: solo vive en memoria, la
// imagen no se guarda en disco, ANTES de verla grande, descargarla o abrirla se vuelve a pedir el pago, y ningún
// error la repite.
import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  compartirComprobante,
  MENSAJE_COMPROBANTE_NO_SE_PUDO,
  type TipoArchivoComprobante,
} from '../../../pagos/comprobante';
import { tipografiaV6, v6 } from '../../../tema';
import { VisorImagen } from '../../VisorImagen';
import { Pildora } from '../Acciones';
import { Dibujo } from '../Dibujo';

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
  /** Qué es: «Recibo de la luz». */
  descripcion?: string;
  /** Con qué palabra se nombra el archivo. */
  que?: string;
}

export function CajaComprobante({
  pagoId,
  tipo,
  url,
  obtenerFresco,
  descripcion = 'Comprobante del pago',
  que = 'Comprobante',
}: Props) {
  // La URL renovada solo vale mientras el pago siga trayendo la misma URL de partida.
  const [renovada, setRenovada] = useState<{ de: string | null; url: string | null } | null>(null);
  const [grande, setGrande] = useState(false);
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState(false);
  // Un toque a la vez: pedir el pago y descargar tardan.
  const enCurso = useRef(false);
  const reintentada = useRef(false);
  const mostrada = renovada && renovada.de === url ? renovada.url : url;

  async function pedirFresco(): Promise<ComprobanteFresco | null> {
    const fresco = (await obtenerFresco()) ?? null;
    setRenovada({ de: url, url: fresco?.comprobante_url ?? null });
    return fresco?.comprobante_url ? fresco : null;
  }

  async function accion(trabajo: () => Promise<void>) {
    if (enCurso.current) return;
    enCurso.current = true;
    setTrabajando(true);
    setError(false);
    try {
      await trabajo();
    } catch {
      // El error nativo puede traer la URL en su texto: siempre el mismo mensaje.
      setError(true);
    } finally {
      enCurso.current = false;
      setTrabajando(false);
    }
  }

  const verGrande = () =>
    accion(async () => {
      if (await pedirFresco()) setGrande(true);
    });

  const abrirArchivo = () =>
    accion(async () => {
      const fresco = await pedirFresco();
      if (!fresco?.comprobante_url) return;
      await compartirComprobante(pagoId, fresco.comprobante_url, fresco.comprobante_tipo);
    });

  async function alFallarImagen() {
    if (reintentada.current) {
      setError(true);
      return;
    }
    reintentada.current = true;
    try {
      await pedirFresco();
    } catch {
      setError(true);
    }
  }

  const mensaje = error ? (
    <Text accessibilityRole="alert" style={estilos.aviso}>
      {MENSAJE_COMPROBANTE_NO_SE_PUDO}
    </Text>
  ) : null;

  if (!mostrada) {
    return (
      <View testID="caja-comprobante" style={[estilos.caja, estilos.centrada]}>
        <Text style={estilos.aviso}>{`${que} no disponible`}</Text>
      </View>
    );
  }

  // PDF o tipo desconocido: se abre como archivo, sin suponer el tipo.
  if (tipo !== 'IMAGEN') {
    return (
      <View testID="caja-comprobante" style={[estilos.caja, estilos.centrada]}>
        <Dibujo nombre="recibosolo" tamano={100} />
        <Text style={estilos.aviso}>{`${que} en PDF`}</Text>
        {mensaje}
        <Pildora
          titulo={trabajando ? 'Abriendo…' : 'Abrir PDF'}
          icono="ver"
          sobreColor
          deshabilitado={trabajando}
          onPress={() => void abrirArchivo()}
        />
      </View>
    );
  }

  return (
    <View testID="caja-comprobante" style={estilos.caja}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Ver grande: ${descripcion}`}
        disabled={trabajando}
        onPress={() => void verGrande()}
        style={estilos.hoja}
      >
        <Image
          source={{ uri: mostrada }}
          contentFit="contain"
          cachePolicy="memory"
          accessible
          accessibilityLabel={descripcion}
          onError={() => void alFallarImagen()}
          style={estilos.imagen}
        />
      </Pressable>
      {mensaje}
      <Pildora
        titulo="Ver grande"
        icono="ver"
        sobreColor
        deshabilitado={trabajando}
        onPress={() => void verGrande()}
        style={estilos.ver}
      />
      <VisorImagen
        visible={grande}
        uri={mostrada}
        descripcion={descripcion}
        cachePolicy="memory"
        onCerrar={() => {
          setGrande(false);
          setError(false);
        }}
        onError={() => void alFallarImagen()}
        onDescargar={() => void abrirArchivo()}
        descargando={trabajando}
        aviso={error ? MENSAJE_COMPROBANTE_NO_SE_PUDO : null}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: {
    borderRadius: 26,
    paddingTop: 24,
    paddingBottom: 14,
    paddingHorizontal: 14,
    gap: 14,
    backgroundColor: v6.colores.menta,
  },
  centrada: { alignItems: 'center', justifyContent: 'center', minHeight: 180, paddingBottom: 24 },
  hoja: {
    alignSelf: 'center',
    width: '74%',
    height: 280,
    padding: 8,
    borderRadius: 18,
    backgroundColor: v6.colores.fondo,
    transform: [{ rotate: '-2deg' }],
    boxShadow: '0 12px 24px -10px rgba(15,26,23,0.35)',
  },
  imagen: { flex: 1, width: '100%' },
  ver: { alignSelf: 'flex-end' },
  aviso: { ...tipografiaV6.etiqueta, textAlign: 'center', color: v6.colores.tinta },
});
