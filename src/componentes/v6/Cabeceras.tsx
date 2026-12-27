// Las cabeceras de la v6 según a qué se viene (LEEME §3): Título (formularios y listas), Cifra (plata, sin ningún
// dibujo al lado), Lugar (inmueble o unidad, con su foto) y Momento (color y objeto). La Escena de ventanas usa
// Momento con el edificio de Escena.tsx como contenido.
import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type TemaV6, tipografiaV6, v6 } from '../../tema';
import { Pildora } from './Acciones';
import { Dibujo } from './Dibujo';
import { useSalida } from './escrito';
import type { NombreDibujo } from './dibujos';
import { Lugar } from './Lugar';
import { Monto } from './Textos';
import { useEspacioJusto } from './useEspacioJusto';
import { type RenovarFoto, useFotoConRelevo } from './useFotoConRelevo';

const c = v6.colores;

export interface PropsBarra {
  /** «Volver», escrito. */
  onVolver?: () => void;
  etiquetaVolver?: string;
  /** En las pestañas, en lugar de «Volver»: «Hola, Rodrigo», «Pagos». */
  raiz?: string;
  /** A la derecha: una píldora («Avisos») o una etiqueta («1 de 2»). */
  derecha?: ReactNode;
}

export function Barra({
  onVolver,
  etiquetaVolver = 'Volver',
  raiz,
  derecha,
  sobreColor = false,
}: PropsBarra & { sobreColor?: boolean }) {
  const salir = useSalida(onVolver);
  if (!onVolver && !raiz && !derecha) return null;
  return (
    <View style={estilos.barra}>
      {onVolver ? (
        <Pildora titulo={etiquetaVolver} icono="atras" sobreColor={sobreColor} onPress={salir} />
      ) : raiz ? (
        <Text accessibilityRole="header" numberOfLines={2} style={estilos.raiz}>
          {raiz}
        </Text>
      ) : (
        <View />
      )}
      {derecha}
    </View>
  );
}

export const useArriba = () => useSafeAreaInsets().top + 12;

interface PropsTitulo extends PropsBarra {
  titulo: string;
  bajada?: string;
}

/** Formularios y listas: blanca y sin dibujo. */
export function CabeceraTitulo({ titulo, bajada, ...barra }: PropsTitulo) {
  const paddingTop = useArriba();
  return (
    <View style={[estilos.blanca, { paddingTop }]}>
      <Barra {...barra} />
      <Text
        accessibilityRole="header"
        maxFontSizeMultiplier={conPalabraLarga(titulo) ? 1.4 : undefined}
        style={estilos.titulo}
      >
        {titulo}
      </Text>
      {bajada ? <Text style={estilos.bajada}>{bajada}</Text> : null}
    </View>
  );
}

/** Una palabra tan larga como «administración» no cabe en un renglón de 360 con la letra muy grande, y se partiría. */
const conPalabraLarga = (titulo: string) => /\S{14,}/.test(titulo);

interface PropsCifra extends PropsBarra {
  /** «Te deben». */
  frase: string;
  /** Ya con formato («$10.723.950»). */
  cifra: string;
  explicacion?: ReactNode;
  children?: ReactNode;
}

/** Todo lo de plata. */
export function CabeceraCifra({ frase, cifra, explicacion, children, ...barra }: PropsCifra) {
  const paddingTop = useArriba();
  return (
    <View style={[estilos.blanca, { paddingTop }]}>
      <Barra {...barra} />
      <View accessible accessibilityRole="header" accessibilityLabel={`${frase} ${cifra}`}>
        <Text style={estilos.bajada}>{frase}</Text>
        {/* La plata nunca se parte; «Te dieron 1 de 2» sí puede bajar de renglón. */}
        {cifra.startsWith('$') ? <Monto>{cifra}</Monto> : <Text maxFontSizeMultiplier={1.3} style={estilos.frase}>{cifra}</Text>}
      </View>
      {typeof explicacion === 'string' ? (
        <Text style={estilos.bajada}>{explicacion}</Text>
      ) : (
        explicacion
      )}
      {children}
    </View>
  );
}

interface PropsMomento extends PropsBarra {
  tema: TemaV6;
  /** Encima del título, chico: cómo está («Urgente, hace 19 días»). Lo `fuerte` va en rojo. */
  ceja?: { fuerte?: string; texto: string };
  /** Sin título cuando la franja lleva una cifra (`children`). */
  titulo?: string;
  bajada?: string;
  /** Lo que falta, en negrilla debajo de la bajada («Falta la luz»). */
  destacado?: string | null;
  /** Nunca con una cifra en la misma franja. */
  dibujo?: NombreDibujo;
  /** En el puesto del dibujo: la foto del lugar. */
  foto?: ReactNode;
  children?: ReactNode;
  /** Escena de ventanas: sin esquinas redondas y pegada a lo que sigue. */
  recta?: boolean;
  testID?: string;
}

/** Inicio, Cuenta, arreglos y lo que tiene efecto legal: franja de color con un objeto. */
export function CabeceraMomento({
  tema,
  ceja,
  titulo,
  bajada,
  destacado,
  dibujo,
  foto,
  children,
  recta = false,
  testID,
  ...barra
}: PropsMomento) {
  const paddingTop = useArriba();
  const justo = useEspacioJusto();
  return (
    <View
      testID={testID}
      style={[estilos.banda, recta && estilos.recta, { paddingTop, backgroundColor: c[tema] }]}
    >
      <Barra {...barra} sobreColor />
      {titulo ? (
        <View style={[estilos.conDibujo, dibujo || foto ? estilos.altoDibujo : null]}>
          <View style={estilos.textos}>
            <Ceja ceja={ceja} />
            <Text
              accessibilityRole="header"
              maxFontSizeMultiplier={conPalabraLarga(titulo) ? 1 : 1.3}
              style={estilos.titulo}
            >
              {titulo}
            </Text>
            {bajada ? <Text style={[estilos.bajada, estilos.sobreColor]}>{bajada}</Text> : null}
            {destacado ? <Text style={[estilos.bajada, estilos.destacado]}>{destacado}</Text> : null}
          </View>
          {foto ? (
            foto
          ) : dibujo ? (
            <Dibujo
              nombre={dibujo}
              tamano={justo ? 96 : 154}
              alto={justo ? 84 : 134}
              style={estilos.dibujo}
            />
          ) : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

function Ceja({ ceja }: Pick<PropsMomento, 'ceja'>) {
  if (!ceja) return null;
  return (
    <Text style={[estilos.bajada, estilos.sobreColor]}>
      {ceja.fuerte ? <Text style={estilos.urgente}>{ceja.fuerte}</Text> : null}
      {ceja.fuerte ? `, ${ceja.texto}` : ceja.texto}
    </Text>
  );
}

interface PropsLugar extends Omit<PropsMomento, 'recta' | 'titulo' | 'dibujo'> {
  titulo: string;
  uri: string | null | undefined;
  dibujo: NombreDibujo;
  renovar?: RenovarFoto;
  claveCache?: string | null;
  /** Lo que muestra la foto, para el lector de pantalla. */
  descripcion?: string;
  /** La foto va pequeña, al lado del título (el contrato de una persona). */
  chica?: boolean;
}

/** Un inmueble o una unidad: con foto, de lado a lado y la franja encima; sin foto, su dibujo en la franja. */
export function CabeceraLugar({
  uri,
  dibujo,
  renovar,
  claveCache,
  descripcion,
  chica = false,
  titulo,
  ceja,
  bajada,
  tema,
  children,
  testID,
  ...barra
}: PropsLugar) {
  const paddingTop = useArriba();
  const { mostrada, alFallar } = useFotoConRelevo(uri, renovar);
  const justo = useEspacioJusto();
  if (!mostrada || chica) {
    return (
      <CabeceraMomento
        testID={testID}
        tema={tema}
        ceja={ceja}
        titulo={titulo}
        bajada={bajada}
        dibujo={dibujo}
        foto={
          uri && chica ? (
            <Lugar
              testID="cabecera"
              uri={uri}
              dibujo={dibujo}
              renovar={renovar}
              claveCache={claveCache}
              tamano={justo ? 72 : 118}
            />
          ) : undefined
        }
        {...barra}
      >
        {children}
      </CabeceraMomento>
    );
  }
  return (
    <View testID={testID}>
      <View style={[estilos.portada, { height: v6.medidas.portada + paddingTop - 12 }]}>
        <Image
          testID="cabecera-foto"
          source={claveCache ? { uri: mostrada, cacheKey: claveCache } : { uri: mostrada }}
          contentFit="cover"
          cachePolicy="memory"
          accessible={descripcion !== undefined}
          accessibilityLabel={descripcion}
          onError={alFallar}
          style={StyleSheet.absoluteFill}
        />
        <View style={{ paddingTop, paddingHorizontal: v6.medidas.margen }}>
          <Barra {...barra} sobreColor />
        </View>
      </View>
      <View style={[estilos.banda, estilos.bajoFoto, { backgroundColor: c[tema] }]}>
        <View style={estilos.textos}>
          <Ceja ceja={ceja} />
          <Text accessibilityRole="header" style={estilos.lugar}>
            {titulo}
          </Text>
          {bajada ? <Text style={[estilos.bajada, estilos.sobreColor]}>{bajada}</Text> : null}
        </View>
        {children}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  frase: { ...tipografiaV6.cifra, color: v6.colores.tinta },
  barra: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minHeight: v6.medidas.areaTactil,
    marginBottom: 8,
  },
  raiz: { ...tipografiaV6.raiz, flexShrink: 1, color: c.tinta },
  blanca: { paddingHorizontal: v6.medidas.margen, gap: 5, backgroundColor: c.fondo },
  titulo: { ...tipografiaV6.titulo, color: c.tinta },
  lugar: { ...tipografiaV6.lugar, color: c.tinta },
  bajada: { ...tipografiaV6.bajada, color: c.apoyo },
  sobreColor: { color: c.tinta },
  urgente: { fontFamily: tipografiaV6.fila.fontFamily, color: c.rojo },
  destacado: { fontFamily: tipografiaV6.fila.fontFamily, color: c.tinta },
  banda: {
    paddingHorizontal: v6.medidas.margen,
    paddingBottom: 24,
    gap: 8,
    borderBottomLeftRadius: v6.medidas.radioBanda,
    borderBottomRightRadius: v6.medidas.radioBanda,
  },
  recta: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0, paddingBottom: 0 },
  conDibujo: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  altoDibujo: { minHeight: 118 },
  textos: { flex: 1, minWidth: 0, gap: 5 },
  dibujo: { marginRight: -10, marginVertical: -10 },
  portada: { backgroundColor: c.gris },
  bajoFoto: { marginTop: -28, paddingTop: 22, borderRadius: v6.medidas.radioBanda },
});
