import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { blancoAlfa, colores, espaciado } from '../../tema';
import { Texto } from '../Texto';

export const NOTA_REFERENCIA = 'Escríbela en la descripción de tu transferencia.';
export const NOTA_REFERENCIA_COMPROBANTE = 'Debe verse en tu comprobante.';

interface Props {
  /** "REF-XXXXX-XXXXX" del servidor. Sin referencia no se dibuja nada. */
  referencia: string | null | undefined;
  /** La línea de abajo: qué hacer con la referencia. */
  nota?: string;
  /** Sobre el bloque de tinta del formulario de reporte (texto claro). */
  sobreTinta?: boolean;
}

/**
 * La referencia de pago de un período (P1-B1, B-84) con "Copiar": el inquilino la escribe en la
 * descripción de su transferencia y el arrendador la cruza con el comprobante. Es un valor del servidor;
 * aquí solo se muestra y se copia, nunca se calcula ni se guarda.
 */
export function ReferenciaPago({ referencia, nota = NOTA_REFERENCIA, sobreTinta = false }: Props) {
  const [copia, setCopia] = useState<'copiado' | 'error' | null>(null);
  if (!referencia) return null;

  async function copiar() {
    try {
      await Clipboard.setStringAsync(referencia ?? '');
      setCopia('copiado');
    } catch {
      setCopia('error');
    }
  }

  const tenue = sobreTinta ? blancoAlfa(0.65) : colores.textoSecundario;
  const fuerte = sobreTinta ? colores.sobreTinta : colores.texto;
  return (
    <View testID="referencia-pago" style={estilos.contenedor}>
      <View style={estilos.fila}>
        <View style={estilos.flex}>
          <Texto variante="secundario" color={tenue}>
            Referencia de pago
          </Texto>
          <Texto variante="cuerpoFuerte" color={fuerte} cifras selectable>
            {referencia}
          </Texto>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Copiar referencia de pago"
          onPress={() => void copiar()}
          style={estilos.copiar}
        >
          <Texto variante="etiqueta" color={sobreTinta ? colores.sobreTinta : colores.tintaCapa}>
            Copiar
          </Texto>
        </Pressable>
      </View>
      <Texto variante="secundario" color={tenue}>
        {nota}
      </Texto>
      {copia === 'copiado' ? (
        <Texto variante="secundario" color={fuerte}>
          Referencia copiada
        </Texto>
      ) : null}
      {copia === 'error' ? (
        <Texto variante="secundario" color={fuerte}>
          No pudimos copiar la referencia.
        </Texto>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: { gap: espaciado.xxs },
  fila: { flexDirection: 'row', alignItems: 'center', gap: espaciado.xs },
  flex: { flex: 1, minWidth: 0 },
  copiar: {
    minHeight: 44,
    minWidth: 44,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: espaciado.sm,
  },
});
