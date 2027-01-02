import { Fragment } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Filtros } from '../../../api/portal';
import type { ParteDeBusqueda } from '../../../portal/busqueda';
import { fraseDe } from '../../../portal/frase';
import { fuentes, v6 } from '../../../tema';

/** Ya es grande, como un título. */
const TOPE = 1.3;

interface Props {
  filtros: Filtros;
  /** Cada parte abre los filtros en ese punto. */
  onTocar: (parte: ParteDeBusqueda) => void;
  /** Dentro del contenido, sobre su propia tarjeta ámbar. Sin esto va sobre la cabecera. */
  enTarjeta?: boolean;
  testID?: string;
}

/**
 * La búsqueda como una frase que se corrige tocándola. Con lector de pantalla se oye en orden («Busco apartamento», «en
 * Chapinero»…) y cada parte dice que se puede cambiar.
 */
export function FraseDeBusqueda({ filtros, onTocar, enTarjeta = false, testID = 'frase-de-busqueda' }: Props) {
  const letra = enTarjeta ? estilos.chica : estilos.grande;
  return (
    <View testID={testID} style={[estilos.frase, enTarjeta && estilos.tarjeta]}>
      {fraseDe(filtros).map(({ parte, antes, texto, despues, puesto }) => (
        <Fragment key={parte}>
          {antes ? <Suelta texto={antes} letra={letra} /> : null}
          <Pressable
            testID={`frase-${parte}`}
            accessibilityRole="button"
            accessibilityLabel={[antes, texto, despues].filter(Boolean).join(' ')}
            accessibilityHint="Se puede cambiar"
            onPress={() => onTocar(parte)}
            hitSlop={enTarjeta ? 3 : undefined}
            style={({ pressed }) => [estilos.parte, enTarjeta && estilos.parteChica, pressed && estilos.presionada]}
          >
            <Text maxFontSizeMultiplier={TOPE} style={[letra, puesto ? estilos.puesto : estilos.abierto]}>{texto}</Text>
          </Pressable>
          {despues ? <Suelta texto={despues} letra={letra} /> : null}
        </Fragment>
      ))}
    </View>
  );
}

/** Lo que no se toca: el lector ya lo dice con su parte. */
function Suelta({ texto, letra }: { texto: string; letra: object }) {
  return (
    <Text accessibilityElementsHidden importantForAccessibility="no" maxFontSizeMultiplier={TOPE} style={[letra, estilos.suelta]}>
      {texto}
    </Text>
  );
}

const c = v6.colores;
const estilos = StyleSheet.create({
  frase: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 7, rowGap: 2 },
  tarjeta: { padding: 18, borderRadius: 24, backgroundColor: c.ambar },
  grande: { fontSize: 26, lineHeight: 32, letterSpacing: -0.4 },
  chica: { fontSize: 22, lineHeight: 28, letterSpacing: -0.3 },
  suelta: { fontFamily: fuentes.regular, color: c.tinta },
  parte: {
    maxWidth: '100%',
    minHeight: v6.medidas.areaTactil,
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: c.fondo,
  },
  parteChica: { minHeight: 42, paddingVertical: 5 },
  presionada: { opacity: 0.6 },
  puesto: { fontFamily: fuentes.extranegrita, color: c.tinta },
  // Lo que da igual se lee distinto de lo que se escogió.
  abierto: { fontFamily: fuentes.seminegrita, color: c.apoyo },
});
