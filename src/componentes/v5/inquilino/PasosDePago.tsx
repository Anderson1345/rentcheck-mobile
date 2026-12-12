// Por pagar, vencido o parcial: 1) a dónde transferir y 2) enviar el comprobante. Quien lo usa ya
// comprobó la regla 11 (solo con contrato activo, o cerrado con períodos vencidos).
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { ArrendadorContrato } from '../../../api/inquilino';
import { NOTA_REFERENCIA } from '../../pagos/ReferenciaPago';
import { Boton } from '../Boton';
import { BotonTexto } from '../BotonTexto';
import { Cifra } from '../Cifra';
import { TarjetaLlave } from '../TarjetaLlave';
import { estilosInquilino } from './estilos';
import { ReferenciaDelMes } from './ReferenciaDelMes';

interface Props {
  arrendador: ArrendadorContrato | undefined;
  nombre: string;
  datosRecaudo: string | null | undefined;
  referencia: string | null | undefined;
  onEnviar: () => void;
}

export function PasosDePago({ arrendador, nombre, datosRecaudo, referencia, onEnviar }: Props) {
  const llave = arrendador?.llave_breb ?? null;
  const hayDatos = llave !== null || !!datosRecaudo;
  return (
    <View style={estilos.pasos}>
      {hayDatos ? (
        <View style={estilos.paso}>
          <Paso numero={1} titulo={`Transfiere a ${nombre}`} />
          {llave ? (
            <TarjetaLlave llave={llave} titular={arrendador?.nombre ?? nombre} />
          ) : arrendador ? (
            <Text style={estilosInquilino.nota}>
              Tu arrendador aún no registró su llave Bre-B; usa los datos de recaudo.
            </Text>
          ) : null}
          {datosRecaudo ? <DatosRecaudo datos={datosRecaudo} /> : null}
          {referencia ? (
            <ReferenciaDelMes referencia={referencia} nota={NOTA_REFERENCIA} />
          ) : null}
        </View>
      ) : null}
      <View style={estilos.paso}>
        <Paso
          numero={hayDatos ? 2 : null}
          titulo={hayDatos ? 'Después, envía la foto del comprobante' : 'Envía la foto del comprobante'}
        />
        <Boton titulo="Enviar comprobante" variante="ambar" onPress={onEnviar} />
      </View>
    </View>
  );
}

function Paso({ numero, titulo }: { numero: number | null; titulo: string }) {
  return (
    <View style={estilos.encabezado}>
      {numero === null ? null : <Cifra tamano={13}>{String(numero)}</Cifra>}
      <Text accessibilityRole="header" style={[estilosInquilino.fuerte, estilos.flex]}>
        {titulo}
      </Text>
    </View>
  );
}

function DatosRecaudo({ datos }: { datos: string }) {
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
    <View testID="como-pagar" style={estilosInquilino.caja}>
      <Text style={estilosInquilino.nota}>Datos de recaudo</Text>
      <Text selectable style={estilosInquilino.fuerte}>
        {datos}
      </Text>
      <BotonTexto
        titulo="Copiar datos de pago"
        icono="copiar"
        onPress={() => void copiar()}
      />
      {copia ? (
        <Text accessibilityLiveRegion="polite" style={estilosInquilino.nota}>
          {copia === 'copiado' ? 'Datos copiados' : 'No pudimos copiar los datos.'}
        </Text>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  pasos: { gap: 20 },
  paso: { gap: 10 },
  encabezado: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  flex: { flex: 1 },
});
