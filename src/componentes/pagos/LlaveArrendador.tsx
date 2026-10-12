import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { ArrendadorContrato } from '../../api/inquilino';
import { colores, espaciado } from '../../tema';
import { Aviso } from '../Aviso';
import { Texto } from '../Texto';

export const AVISO_SIN_LLAVE =
  'Tu arrendador aún no registró su llave Bre-B; usa los datos de recaudo.';

/**
 * A quién pagarle: el nombre del arrendador y su llave Bre-B con "Copiar" (B-84, B-89). Sin llave dice
 * que se usen los datos de recaudo. La llave solo llega cuando el recaudo es visible (regla 11): aquí
 * no se decide eso, solo se muestra lo que manda el servidor y no se guarda ni se registra.
 */
export function LlaveArrendador({
  arrendador,
}: {
  arrendador: Pick<ArrendadorContrato, 'nombre' | 'llave_breb'>;
}) {
  const [copia, setCopia] = useState<'copiado' | 'error' | null>(null);
  const llave = arrendador.llave_breb;

  async function copiar() {
    try {
      await Clipboard.setStringAsync(llave ?? '');
      setCopia('copiado');
    } catch {
      setCopia('error');
    }
  }

  return (
    <View testID="llave-arrendador" style={estilos.contenedor}>
      <View>
        <Texto variante="secundario" color={colores.textoSecundario}>
          Págale a
        </Texto>
        <Texto variante="cuerpoFuerte">{arrendador.nombre}</Texto>
      </View>
      {llave ? (
        <View style={estilos.fila}>
          <View style={estilos.flex}>
            <Texto variante="secundario" color={colores.textoSecundario}>
              Llave Bre-B
            </Texto>
            <Texto variante="cuerpoFuerte" selectable>
              {llave}
            </Texto>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Copiar llave Bre-B"
            onPress={() => void copiar()}
            style={estilos.copiar}
          >
            <Texto variante="etiqueta" color={colores.tintaCapa}>
              Copiar
            </Texto>
          </Pressable>
        </View>
      ) : (
        <Aviso tono="informacion" mensaje={AVISO_SIN_LLAVE} />
      )}
      {copia === 'copiado' ? <Aviso tono="exito" mensaje="Llave copiada" /> : null}
      {copia === 'error' ? <Aviso mensaje="No pudimos copiar la llave." /> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: { gap: espaciado.sm },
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
