// El cuaderno de pagos (rediseño v5): una fila por período, del más reciente al más antiguo, que se
// expande en el sitio. No hace consultas propias: recibe los períodos del estado de cuenta y una función
// que dibuja el detalle de cada fila, así sirve para los dos roles (arrendador aquí; «Mis pagos» del
// inquilino después). Un solo mes abierto a la vez. Si `detalle` devuelve null, esa fila no se expande.
import { type ReactNode, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { PeriodoCuenta } from '../../../api/contratos';
import { mesDePeriodo } from '../../../contratos/acciones';
import { diaDePeriodo } from '../../../pagos/reglas';
import { estadoEnTexto, ventanaDePeriodo } from '../../../pagos/presentacion';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { Cifra } from '../Cifra';
import { EstadoVacio } from '../EstadoVacio';
import { FilaLibro } from '../FilaLibro';
import { Titular } from '../Titular';

interface Props {
  periodos: readonly PeriodoCuenta[];
  /** El detalle de un período abierto (recibo, lo que falta, la fecha límite…). null: la fila no se expande. */
  detalle: (periodo: PeriodoCuenta) => ReactNode;
  titulo?: string;
  testID?: string;
}

export function CuadernoPagos({
  periodos,
  detalle,
  titulo = 'Cuaderno de pagos',
  testID = 'cuaderno-pagos',
}: Props) {
  const [abierto, setAbierto] = useState<string | null>(null);

  if (periodos.length === 0) {
    return (
      <View testID={testID} style={estilos.bloque}>
        <Titular nivel="seccion">{titulo}</Titular>
        <EstadoVacio
          titulo="Este contrato aún no tiene períodos"
          detalle="Cuando el contrato tenga períodos de pago, verás aquí cada mes con su monto, su fecha límite y su estado."
        />
      </View>
    );
  }

  // Del más reciente al más antiguo (los períodos llegan ordenados del servidor, pero no se depende de eso).
  const ordenados = [...periodos].sort((a, b) => b.periodo.localeCompare(a.periodo));
  const anio = ordenados[0].periodo.slice(0, 4);

  return (
    <View testID={testID} style={estilos.bloque}>
      <View style={estilos.encabezado}>
        <Titular nivel="seccion" style={estilos.titulo}>
          {titulo}
        </Titular>
        <Cifra tamano={13}>{anio}</Cifra>
      </View>
      <View>
        {ordenados.map((p) => {
          const dia = diaDePeriodo(p.periodo);
          return (
            <FilaLibro
              key={dia}
              testID={`fila-libro-${dia}`}
              ventana={ventanaDePeriodo(p.estado)}
              animarCambio
              mes={mesDePeriodo(p.periodo)}
              estado={estadoEnTexto(p.estado)}
              monto={centavosAPesosTexto(p.canonVigenteCentavos)}
              abierta={abierto === dia}
              onCambiar={(abrir) => setAbierto(abrir ? dia : null)}
            >
              {detalle(p)}
            </FilaLibro>
          );
        })}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  bloque: { gap: 6 },
  encabezado: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  titulo: { flexShrink: 1 },
});
