// Dos versiones de lo mismo (v6, pantallas 143 y 147): dos papeles iguales y la balanza en la mitad. Sin color de
// culpa: la app guarda lo que contó cada quien y no dice quién tiene la razón.
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { tipografiaV6, v6 } from '../../tema';
import { Dibujo } from './Dibujo';
import { Apoyo } from './Textos';

const c = v6.colores;

export interface PapelVersion {
  /** «Tú dices», «Andrés dice». */
  quien: string;
  cuando?: string;
  texto: string;
  /** Lo que agregó después: textos y fotos. */
  children?: ReactNode;
}

export const FRASE_DOS_VERSIONES =
  'RentCheck guarda las dos versiones y no decide quién tiene la razón.';

export function DosVersiones({ papeles }: { papeles: readonly [PapelVersion, PapelVersion] }) {
  return (
    <View testID="dos-versiones" style={estilos.grupo}>
      {papeles.map((p, i) => (
        <View key={p.quien} style={i === 1 && estilos.segundo}>
          {i === 1 ? (
            <View style={estilos.circulo}>
              <Dibujo nombre="balanza" tamano={46} />
            </View>
          ) : null}
          <View
            style={[
              estilos.papel,
              { transform: [{ rotate: i === 0 ? '-0.8deg' : '0.8deg' }] },
            ]}
          >
            <Text style={estilos.quien}>{p.quien}</Text>
            <Text style={estilos.texto}>{p.texto}</Text>
            {p.cuando ? <Apoyo>{p.cuando}</Apoyo> : null}
            {p.children}
          </View>
        </View>
      ))}
      <Apoyo style={estilos.frase}>{FRASE_DOS_VERSIONES}</Apoyo>
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 0, paddingHorizontal: 4 },
  segundo: { marginTop: -10 },
  circulo: {
    zIndex: 1,
    alignSelf: 'center',
    marginBottom: -16,
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.fondo,
    boxShadow: '0 2px 10px rgba(15,26,23,0.18)',
  },
  papel: {
    gap: 6,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 26,
    borderRadius: 6,
    backgroundColor: c.fondo,
    boxShadow: '0 8px 20px -10px rgba(15,26,23,0.3), 0 0 2px rgba(15,26,23,0.14)',
  },
  quien: { ...tipografiaV6.etiqueta, color: c.apoyo },
  texto: { ...tipografiaV6.fila, color: c.tinta },
  frase: { marginTop: 18 },
});
