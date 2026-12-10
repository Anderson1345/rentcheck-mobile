// La mesa de decisión: el comprobante como la captura que mandó el inquilino, inclinada sobre tinta.
// La URL firmada es sensible y caduca: solo vive en memoria, la imagen no se guarda en disco, ningún
// error la repite y, si quien la usa da `obtenerUri`, se vuelve a pedir antes de ampliar (AGENTS.md).
import { Image } from 'expo-image';
import { type ReactNode, useRef, useState } from 'react';
import { Pressable, type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { fuentes, v5 } from '../../tema';
import { VisorImagen } from '../VisorImagen';
import { Boton } from './Boton';
import { Cifra } from './Cifra';
import { IconoV5 } from './iconos/IconoV5';

interface Comun {
  /** Lo que lee el lector de pantalla («Comprobante de diciembre»). */
  descripcion: string;
  /** Línea bajo la hoja («Foto de … · 4 dic»). */
  pie?: string;
  /** Lo que va encima del comprobante (el sello RECHAZADO). */
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

interface DeImagen extends Comun {
  tipo?: 'IMAGEN';
  uri: string | null;
  /** Vuelve a pedir el recurso y entrega la URL fresca (null si ya no hay comprobante). */
  obtenerUri?: () => Promise<string | null | undefined>;
  /** Alto de la hoja. */
  alto?: number;
}

interface DePdf extends Comun {
  tipo: 'PDF';
  onAbrirPdf: () => void;
  abriendo?: boolean;
}

export type PropsMesaCaptura = DeImagen | DePdf;

const NO_SE_PUDO = 'No pudimos abrir el comprobante. Inténtalo de nuevo.';

export function MesaCaptura(props: PropsMesaCaptura) {
  const { pie, children, style, testID = 'mesa-captura' } = props;
  if (props.tipo === 'PDF') {
    return (
      <View testID={testID} style={[estilos.mesa, style]}>
        <View testID={`${testID}-hoja`} style={[estilos.hoja, estilos.hojaPdf]}>
          <IconoV5 nombre="documento" tamano={48} grosor={1.65} />
          <Text style={estilos.tituloPdf}>Comprobante en PDF</Text>
          <Boton
            titulo="Abrir PDF"
            tituloCargando="Abriendo…"
            cargando={props.abriendo}
            onPress={props.onAbrirPdf}
          />
          {children}
        </View>
        {pie ? (
          <Cifra tamano={13} color={v5.colores.navTexto}>
            {pie}
          </Cifra>
        ) : null}
      </View>
    );
  }
  return <MesaImagen {...props} testID={testID} />;
}

function MesaImagen({
  uri,
  obtenerUri,
  alto = 360,
  descripcion,
  pie,
  children,
  style,
  testID,
}: DeImagen & { testID: string }) {
  // La URL renovada solo vale mientras quien usa la pieza siga pasando la misma URL de partida.
  const [renovada, setRenovada] = useState<{ de: string | null; uri: string | null } | null>(null);
  const [ampliada, setAmpliada] = useState(false);
  const [error, setError] = useState(false);
  const enCurso = useRef(false);
  const reintentada = useRef(false);
  const mostrada = renovada && renovada.de === uri ? renovada.uri : uri;

  async function pedirFresca(): Promise<string | null> {
    if (!obtenerUri) return mostrada;
    const fresca = (await obtenerUri()) ?? null;
    setRenovada({ de: uri, uri: fresca });
    return fresca;
  }

  async function ampliar() {
    // Un toque a la vez: pedir el recurso puede tardar.
    if (enCurso.current) return;
    enCurso.current = true;
    setError(false);
    try {
      if (await pedirFresca()) setAmpliada(true);
    } catch {
      setError(true);
    } finally {
      enCurso.current = false;
    }
  }

  async function alFallarImagen() {
    if (!obtenerUri || reintentada.current) {
      setError(true);
      return;
    }
    reintentada.current = true;
    try {
      await pedirFresca();
    } catch {
      setError(true);
    }
  }

  return (
    <View testID={testID} style={[estilos.mesa, style]}>
      {mostrada ? (
        <View testID={`${testID}-hoja`} style={[estilos.hoja, { height: alto }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Ampliar ${descripcion}`}
            onPress={() => void ampliar()}
            style={estilos.llenar}
          >
            <Image
              source={{ uri: mostrada }}
              contentFit="contain"
              cachePolicy="memory"
              accessible
              accessibilityLabel={descripcion}
              onError={() => void alFallarImagen()}
              style={estilos.llenar}
            />
          </Pressable>
          {children}
        </View>
      ) : (
        <Text style={estilos.aviso}>Comprobante no disponible</Text>
      )}
      {error ? (
        <Text accessibilityRole="alert" style={estilos.aviso}>
          {NO_SE_PUDO}
        </Text>
      ) : null}
      {mostrada ? (
        <View style={estilos.pie}>
          {pie ? (
            <Cifra tamano={13} color={v5.colores.navTexto} style={estilos.textoPie}>
              {pie}
            </Cifra>
          ) : null}
          <Pressable
            testID={`${testID}-ampliar`}
            accessibilityRole="button"
            accessibilityLabel="Ampliar"
            onPress={() => void ampliar()}
            style={estilos.ampliar}
          >
            <IconoV5 nombre="ampliar" tamano={15} color={v5.colores.crema} />
            <Text style={estilos.textoAmpliar}>Ampliar</Text>
          </Pressable>
        </View>
      ) : null}
      <VisorImagen
        visible={ampliada}
        uri={mostrada}
        descripcion={descripcion}
        cachePolicy="memory"
        onCerrar={() => setAmpliada(false)}
        onError={() => void alFallarImagen()}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  mesa: {
    backgroundColor: v5.colores.tinta,
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  hoja: {
    width: '78%',
    maxWidth: 300,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    transform: [{ rotate: '-2deg' }],
    boxShadow: '0 28px 40px -22px rgba(0,0,0,0.85), 0 2px 6px rgba(0,0,0,0.25)',
    padding: 8,
  },
  hojaPdf: { alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 28 },
  tituloPdf: { fontFamily: fuentes.extranegrita, fontSize: 16, color: v5.colores.tinta },
  llenar: { flex: 1, width: '100%' },
  pie: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  textoPie: { flexShrink: 1 },
  ampliar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: v5.medidas.areaTactil,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(244,238,228,0.12)',
  },
  textoAmpliar: { fontFamily: fuentes.negrita, fontSize: 14, color: v5.colores.crema },
  aviso: {
    fontFamily: fuentes.media,
    fontSize: 14,
    textAlign: 'center',
    color: v5.colores.tintaSuave,
  },
});
