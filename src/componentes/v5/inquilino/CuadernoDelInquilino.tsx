// «Tu cuaderno de pagos»: los últimos 4 meses del estado de cuenta, sin consultas propias.
import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';

import type { PeriodoCuenta } from '../../../api/contratos';
import { montoSugerido } from '../../../pagos/reglas';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaCorta } from '../../../utilidades/fechas';
import { BotonTexto } from '../BotonTexto';
import { CuadernoPagos } from '../pagos/CuadernoPagos';
import { estilosInquilino } from './estilos';

const MESES = 4;

export function CuadernoDelInquilino({ periodos }: { periodos: readonly PeriodoCuenta[] }) {
  const router = useRouter();
  const recientes = [...periodos].sort((a, b) => a.periodo.localeCompare(b.periodo)).slice(-MESES);
  return (
    <View style={estilosInquilino.seccion}>
      <CuadernoPagos
        titulo="Tu cuaderno de pagos"
        periodos={recientes}
        detalle={(p) => (
          <>
            <Text style={estilosInquilino.nota}>
              {`Fecha límite: ${formatearFechaCorta(p.fechaLimite)}`}
            </Text>
            {p.montoAprobadoCentavos > 0 ? (
              <Text style={estilosInquilino.nota}>
                {`Aprobado: ${centavosAPesosTexto(p.montoAprobadoCentavos)}`}
              </Text>
            ) : null}
            {p.estado === 'PARCIAL' || p.estado === 'VENCIDO' ? (
              <Text style={estilosInquilino.alerta}>
                {`Falta: ${centavosAPesosTexto(montoSugerido(p))}`}
              </Text>
            ) : null}
          </>
        )}
      />
      <BotonTexto
        titulo="Ver todo"
        icono="adelante"
        iconoAlFinal
        accessibilityLabel="Ver todos mis pagos"
        onPress={() => router.push('/pagos')}
      />
    </View>
  );
}
