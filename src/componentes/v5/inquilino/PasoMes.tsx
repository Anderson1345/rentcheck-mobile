// Paso 1: el mes que se va a reportar. Se ve el que propone el servidor; «Cambiar» abre los demás
// períodos reportables.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { PeriodoCuenta } from '../../../api/contratos';
import { mesDePeriodo } from '../../../contratos/acciones';
import { ventanaDePeriodo } from '../../../pagos/presentacion';
import { diaDePeriodo, montoSugerido } from '../../../pagos/reglas';
import { v5 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { diaDeNegocio } from '../../../utilidades/fechas';
import { NOTA_REFERENCIA_COMPROBANTE } from '../../pagos/ReferenciaPago';
import { Ventana } from '../../v2/Ventana';
import { BotonTexto } from '../BotonTexto';
import { Cifra } from '../Cifra';
import { Titular } from '../Titular';
import { estilosInquilino } from './estilos';
import { diaYMes } from './formato';
import { ReferenciaDelMes } from './ReferenciaDelMes';

/** «Se pagaba el 5 de septiembre», «Por adelantado · se paga el 5 de noviembre»… */
function lineaDelMes(p: PeriodoCuenta, hoy: string): string {
  const limite = diaYMes(p.fechaLimite);
  if (p.estado === 'EN_REVISION') return `En revisión · fecha límite ${limite}`;
  if (diaDePeriodo(p.periodo).slice(0, 7) > hoy.slice(0, 7)) {
    return `Por adelantado · se paga el ${limite}`;
  }
  return diaDeNegocio(p.fechaLimite) < hoy ? `Se pagaba el ${limite}` : `Se paga el ${limite}`;
}

interface Props {
  periodos: readonly PeriodoCuenta[];
  periodo: PeriodoCuenta;
  hoy: string;
  onCambiar: (clave: string) => void;
}

export function PasoMes({ periodos, periodo, hoy, onCambiar }: Props) {
  const [abierto, setAbierto] = useState(false);
  const visibles = abierto ? periodos : [periodo];
  return (
    <View testID="resumen-periodo" style={estilos.bloque}>
      <Titular nivel="seccion">¿Qué mes pagas?</Titular>
      <View accessibilityRole={abierto ? 'radiogroup' : undefined} style={estilos.tarjetas}>
        {visibles.map((p) => {
          const elegido = p.periodo === periodo.periodo;
          const mes = mesDePeriodo(p.periodo);
          const contenido = (
            <>
              <Ventana estado={ventanaDePeriodo(p.estado)} tamano="libro" marca />
              <View style={estilos.textos}>
                <Text style={estilosInquilino.fuerte}>{mes}</Text>
                <Text style={estilosInquilino.nota}>{lineaDelMes(p, hoy)}</Text>
              </View>
              <Cifra tamano={16} fuerte>
                {centavosAPesosTexto(montoSugerido(p))}
              </Cifra>
            </>
          );
          return abierto ? (
            <Pressable
              key={p.periodo}
              accessibilityRole="radio"
              accessibilityState={{ checked: elegido }}
              accessibilityLabel={mes}
              onPress={() => {
                setAbierto(false);
                if (!elegido) onCambiar(p.periodo);
              }}
              style={[estilos.tarjeta, elegido && estilos.elegida]}
            >
              {contenido}
            </Pressable>
          ) : (
            <View key={p.periodo} style={[estilos.tarjeta, estilos.elegida]}>
              {contenido}
            </View>
          );
        })}
      </View>
      {periodos.length > 1 && !abierto ? (
        <BotonTexto titulo="Cambiar" onPress={() => setAbierto(true)} />
      ) : null}
      {periodo.referencia ? (
        <ReferenciaDelMes
          key={periodo.referencia}
          referencia={periodo.referencia}
          nota={NOTA_REFERENCIA_COMPROBANTE}
        />
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  bloque: { gap: 10 },
  tarjetas: { gap: 10 },
  tarjeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 72,
    padding: 14,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: v5.colores.segmentoFondo,
  },
  elegida: { borderColor: v5.colores.tinta, backgroundColor: v5.colores.resaltado },
  textos: { flex: 1, minWidth: 0, gap: 2 },
});
