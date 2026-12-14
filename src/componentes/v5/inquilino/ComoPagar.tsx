// «Cómo pagar» al final de «Mis pagos»: la llave del arrendador y sus datos de recaudo, con «Copiar».
// Solo existe cuando el servidor manda datos de recaudo (regla 11); nada se guarda.
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { ArrendadorContrato } from '../../../api/inquilino';
import { AVISO_SIN_LLAVE } from '../../pagos/LlaveArrendador';
import { BotonTexto } from '../BotonTexto';
import { TarjetaLlave } from '../TarjetaLlave';
import { Titular } from '../Titular';
import { estilosInquilino } from './estilos';

export function ComoPagar({
  datos,
  arrendador,
}: {
  datos: string;
  arrendador: ArrendadorContrato | undefined;
}) {
  const [copia, setCopia] = useState<'copiado' | 'error' | null>(null);

  async function copiar() {
    try {
      await Clipboard.setStringAsync(datos);
      setCopia('copiado');
    } catch {
      setCopia('error');
    }
  }

  return (
    <View testID="como-pagar-pagos" style={estilos.bloque}>
      <Titular nivel="seccion">Cómo pagar</Titular>
      {arrendador?.llave_breb ? (
        <TarjetaLlave llave={arrendador.llave_breb} titular={arrendador.nombre} />
      ) : arrendador ? (
        <Text style={estilosInquilino.nota}>{AVISO_SIN_LLAVE}</Text>
      ) : null}
      <View style={estilos.fila}>
        <Text
          numberOfLines={1}
          accessibilityLabel={`Datos de pago: ${datos}`}
          style={[estilosInquilino.fuerte, estilos.flex]}
        >
          {datos}
        </Text>
        <BotonTexto
          titulo="Copiar"
          icono="copiar"
          accessibilityLabel="Copiar datos de pago"
          onPress={() => void copiar()}
        />
      </View>
      {copia ? (
        <Text accessibilityLiveRegion="polite" style={estilosInquilino.nota}>
          {copia === 'copiado' ? 'Copiado' : 'No pudimos copiar los datos.'}
        </Text>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  bloque: { gap: 10 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1, minWidth: 0 },
});
