// El mes del que se habla primero: una ventana grande con el estado REAL del período y una frase.
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { v5 } from '../../../tema';
import { type EstadoVentana, Ventana } from '../../v2/Ventana';
import { Titular } from '../Titular';
import { estilosInquilino } from './estilos';

interface Props {
  ventana: EstadoVentana;
  frase: string;
  /** La frase va en ladrillo (vencido o comprobante rechazado). */
  alerta?: boolean;
  children?: ReactNode;
}

export function BloqueMes({ ventana, frase, alerta = false, children }: Props) {
  return (
    <View testID="bloque-mes" style={estilosInquilino.seccion}>
      <View style={estilos.fila}>
        <Ventana estado={ventana} tamano="libro" marca />
        <Titular tamano={31} color={alerta ? v5.colores.ladrilloTexto : undefined} style={estilos.frase}>
          {frase}
        </Titular>
      </View>
      {children}
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  frase: { flex: 1, minWidth: 0 },
});
