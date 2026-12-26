// Las puertas de una sección: el objeto es el botón y debajo va su nombre. Máximo cuatro, siempre en el mismo orden.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { tipografiaV6, v6 } from '../../tema';
import { cabenLasPalabras } from './cabenEnBarra';
import { Dibujo } from './Dibujo';
import type { NombreDibujo } from './dibujos';
import { Icono } from './Icono';
import { COLOR_TONO, type TonoV6 } from './Listas';
import { useEspacioJusto } from './useEspacioJusto';

export interface DatosPuerta {
  clave: string;
  titulo: string;
  dibujo: NombreDibujo;
  /** Solo algo que falta, un valor o una fecha. Nunca explica el nombre. */
  dato?: string;
  /** El color del dato: siempre acompaña palabras. */
  tono?: TonoV6;
  /** Una cifra entre el nombre y el dato (lo que vale un servicio ese mes). */
  valor?: string;
  /** Sin él solo informa. */
  onPress?: () => void;
  accessibilityLabel?: string;
}

/** Cómo se acomoda: de a dos, de a tres, o ella sola con la figura al lado. */
type Forma = 2 | 3 | 'fila';

const FIGURA: Record<Forma, { ancho: '100%' | number; alto: number }> = {
  2: { ancho: '100%', alto: 112 },
  3: { ancho: '100%', alto: 78 },
  fila: { ancho: 150, alto: 128 },
};
/** Con letra grande la figura cede el ancho para que el nombre no se parta. */
const FIGURA_JUSTA = { ancho: 72, alto: 72 };

interface PropsPuerta extends Omit<DatosPuerta, 'clave'> {
  forma?: Forma;
  /** En `fila`, con el nombre en gris y el valor grande (el arriendo de un mes). */
  destacarValor?: boolean;
  testID?: string;
}

export function Puerta({
  titulo,
  dibujo,
  dato,
  tono = 'apoyo',
  valor,
  onPress,
  accessibilityLabel,
  forma = 2,
  destacarValor = false,
  testID,
}: PropsPuerta) {
  const etiqueta = accessibilityLabel ?? [titulo, valor, dato].filter(Boolean).join(', ');
  const enFila = forma === 'fila';
  const justo = useEspacioJusto();
  const figura = enFila && justo ? FIGURA_JUSTA : FIGURA[forma];
  const alinear = enFila ? null : estilos.centrado;
  const contenido = (
    <>
      <Dibujo nombre={dibujo} tamano={figura.ancho} alto={figura.alto} />
      <View style={[estilos.textos, enFila ? estilos.textosFila : estilos.textosColumna]}>
        <Text style={[estilos.titulo, forma === 3 && estilos.tituloChico, alinear]}>{titulo}</Text>
        {valor && destacarValor ? (
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            maxFontSizeMultiplier={1.3}
            style={estilos.valorGrande}
          >
            {valor}
          </Text>
        ) : valor ? (
          <Text style={[estilos.valor, alinear]}>{valor}</Text>
        ) : null}
        {dato ? (
          <View style={[estilos.dato, enFila ? null : estilos.datoCentrado]}>
            {tono === 'verde' ? <Icono nombre="visto" tamano={16} color={COLOR_TONO.verde} /> : null}
            <Text
              style={[
                estilos.textoDato,
                forma === 3 && estilos.datoChico,
                tono !== 'apoyo' && estilos.datoFuerte,
                { color: COLOR_TONO[tono] },
                alinear,
              ]}
            >
              {dato}
            </Text>
          </View>
        ) : null}
      </View>
    </>
  );
  const caja = [estilos.puerta, enFila && estilos.enFila];
  if (!onPress) {
    return (
      <View testID={testID} accessible accessibilityLabel={etiqueta} style={caja}>
        {contenido}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      onPress={onPress}
      style={({ pressed }) => [caja, pressed && estilos.presionada]}
    >
      {contenido}
    </Pressable>
  );
}

const SEPARACION = 8;

interface PropsPuertas {
  /** Las que no aplican llegan como `null` y no dejan hueco. */
  puertas: readonly (DatosPuerta | null | false | undefined)[];
  porFila?: 2 | 3;
  /** Una lista que crece (los arreglos): las sueltas quedan a la izquierda y no al centro. */
  alInicio?: boolean;
  testID?: string;
}

/**
 * De a dos o de a tres. Si queda una suelta, va al centro. Con letra grande, o si un nombre no cabe en su columna, las
 * de a tres pasan a dos por fila; y si tampoco cabe, cada puerta va en una fila con la figura al lado.
 */
export function Puertas({ puertas, porFila = 2, alInicio = false, testID = 'puertas' }: PropsPuertas) {
  const { width, fontScale } = useWindowDimensions();
  const justo = useEspacioJusto();
  const visibles = puertas.filter((p): p is DatosPuerta => Boolean(p));
  if (visibles.length === 0) return null;
  const caben = (columnas: 2 | 3) => {
    const ancho = (width - v6.medidas.margen * 2 - SEPARACION * (columnas - 1)) / columnas - 4;
    const escala = fontScale * (columnas === 3 ? 1 : 1.12);
    return (
      cabenLasPalabras(visibles.map((p) => p.titulo), ancho, escala) &&
      visibles.every((p) => p.titulo.length * LETRA_DE_NOMBRE * escala <= ancho * 1.8)
    );
  };
  const columnas = porFila === 3 && !justo && caben(3) ? 3 : 2;
  const forma: Forma = caben(columnas) ? columnas : 'fila';
  return (
    <View testID={testID} style={[estilos.puertas, alInicio && estilos.alInicio, forma === 'fila' && estilos.apiladas]}>
      {visibles.map(({ clave, ...puerta }) => (
        <View key={clave} style={forma === 'fila' ? null : { width: `${100 / columnas}%`, paddingHorizontal: 4 }}>
          <Puerta testID={`puerta-${clave}`} {...puerta} forma={forma} />
        </View>
      ))}
    </View>
  );
}

/** Lo que ocupa en promedio una letra del nombre de a tres (17 en negrilla); de a dos es 19. */
const LETRA_DE_NOMBRE = 9.1;

/** Puestas una al lado de la otra o sola: el arriendo de un mes, con su valor en grande. */
export function PuertaAncha({ children, ...puerta }: Omit<PropsPuerta, 'forma'> & { children?: ReactNode }) {
  return (
    <View>
      <Puerta {...puerta} forma="fila" destacarValor />
      {children}
    </View>
  );
}

const c = v6.colores;
const estilos = StyleSheet.create({
  puertas: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginHorizontal: -4, rowGap: 26 },
  alInicio: { justifyContent: 'flex-start' },
  apiladas: { flexDirection: 'column', flexWrap: 'nowrap', marginHorizontal: 0, rowGap: 14 },
  puerta: { minHeight: v6.medidas.areaTactil, paddingHorizontal: 2, paddingTop: 2, paddingBottom: 6 },
  enFila: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  presionada: { opacity: 0.6 },
  textos: { gap: 2 },
  textosColumna: { marginTop: 7 },
  textosFila: { flex: 1, minWidth: 0 },
  centrado: { textAlign: 'center' },
  titulo: { ...tipografiaV6.fila, lineHeight: 23, color: c.tinta },
  tituloChico: { fontSize: 17, lineHeight: 21 },
  valor: { ...tipografiaV6.cuerpo, fontVariant: ['tabular-nums'], color: c.tinta },
  valorGrande: { ...tipografiaV6.pendiente, fontVariant: ['tabular-nums'], color: c.tinta },
  dato: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  datoCentrado: { justifyContent: 'center' },
  textoDato: { ...tipografiaV6.apoyo, flexShrink: 1, lineHeight: 20, fontFamily: tipografiaV6.chica.fontFamily },
  datoChico: { fontSize: 15, lineHeight: 19 },
  datoFuerte: { fontFamily: tipografiaV6.fila.fontFamily },
});
