// Los datos de un pago, uno por renglón: cuándo, cómo, quién lo entregó y lo recibió, dónde y a quién llamar.
import { View } from 'react-native';

import type { PagoRespuesta } from '../../../api/pagos';
import { compararReportadoEsperado } from '../../../pagos/presentacion';
import { deLoQueCubre, esEfectivo, esSaldoAnterior, textoMedio } from '../../../pagos/situacion';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { Dato } from '../Listas';
import { Grupo } from '../Pantalla';
import { Apoyo } from '../Textos';

/** Lo que hay que comparar con el banco: fecha, referencia, dónde, teléfono y cuánto falta del mes. */
export function DatosDelPago({ pago }: { pago: PagoRespuesta }) {
  const { inquilino, unidad } = pago.contrato;
  const { esperado } = compararReportadoEsperado(pago);
  const pendiente = pago.estado === 'PENDIENTE';
  const loAnotasteTu = pago.quien_anoto === 'ARRENDADOR';
  const medio = textoMedio(pago.medio);
  // En efectivo nadie escribe la referencia. Y por decidir, lo de efectivo ya se dijo arriba.
  const efectivo = esEfectivo(pago);
  const repetido = pendiente && efectivo;
  return (
    <Grupo testID="datos-pago">
      {pendiente && esperado !== null && !esSaldoAnterior(pago) ? (
        <Dato
          testID="falta-del-mes"
          nombre={`Lo que falta ${deLoQueCubre(pago)}`}
          valor={centavosAPesosTexto(esperado)}
        />
      ) : null}
      {repetido ? null : (
        <Dato
          nombre={loAnotasteTu ? 'Pagó el' : 'Dice que pagó el'}
          valor={formatearFechaLarga(pago.fecha_reportada)}
        />
      )}
      {medio && !repetido ? <Dato nombre="Cómo" valor={medio} /> : null}
      {pago.entregado_por && !repetido ? (
        <Dato nombre="La entregó" valor={pago.entregado_por} />
      ) : null}
      {pago.recibido_por && !repetido ? (
        <Dato nombre="La recibió" valor={pago.recibido_por} />
      ) : null}
      {pago.quien_anoto ? (
        <Dato nombre="Lo anotó" valor={loAnotasteTu ? 'Tú' : inquilino.nombre} />
      ) : null}
      {pago.referencia && !efectivo && !loAnotasteTu ? (
        <View>
          <Dato nombre="Referencia" valor={pago.referencia} />
          {pendiente ? <Apoyo>Debe aparecer en el comprobante.</Apoyo> : null}
        </View>
      ) : null}
      <Dato nombre="Lugar" valor={`${unidad.nombre}, ${unidad.inmueble.direccion}`} />
      <Dato nombre="Teléfono" valor={inquilino.telefono} />
    </Grupo>
  );
}
