// Lo que se abre al tocar un mes del cuaderno de pagos del arrendador. Cada detalle pide lo suyo solo cuando
// se monta (es decir, al expandir): el recibo de un mes PAGADO y los comprobantes por revisar de un mes en
// revisión salen de las listas de pagos del arrendador, que el servidor no filtra por contrato: la app
// los filtra por contrato y período (G-13).
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import type { PeriodoCuenta } from '../../../api/contratos';
import { usePagos } from '../../../consultas/pagos';
import { pagosAprobadosDelPeriodo, pagosPorRevisarDelPeriodo } from '../../../pagos/presentacion';
import { fuentes, v5 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { ErrorConReintento } from '../ErrorConReintento';
import { EsqueletoV2 } from '../../v2/EsqueletoV2';
import { Boton } from '../Boton';
import { Cifra } from '../Cifra';
import { ReciboEnPapel } from './ReciboEnPapel';

interface Props {
  periodo: PeriodoCuenta;
  contratoId: string;
}

export function DetallePeriodo({ periodo, contratoId }: Props) {
  switch (periodo.estado) {
    case 'PAGADO':
      return <DetallePagado periodo={periodo} contratoId={contratoId} />;
    case 'PARCIAL':
      return <DetalleParcial periodo={periodo} />;
    case 'EN_REVISION':
      return <DetalleEnRevision periodo={periodo} contratoId={contratoId} />;
    default:
      return <DetalleConFechaLimite periodo={periodo} />;
  }
}

function FechaLimite({ periodo }: { periodo: PeriodoCuenta }) {
  return (
    <Text style={estilos.texto}>{`Fecha límite: ${formatearFechaLarga(periodo.fechaLimite)}`}</Text>
  );
}

/** PENDIENTE y VENCIDO: nada que decidir, solo hasta cuándo era. */
function DetalleConFechaLimite({ periodo }: { periodo: PeriodoCuenta }) {
  return (
    <View style={estilos.bloque}>
      <FechaLimite periodo={periodo} />
    </View>
  );
}

/** PARCIAL: lo aprobado de lo que vale el período, y lo que falta. */
function DetalleParcial({ periodo }: { periodo: PeriodoCuenta }) {
  const falta = Math.max(0, periodo.canonVigenteCentavos - periodo.montoAprobadoCentavos);
  return (
    <View style={estilos.bloque}>
      <Cifra tamano={15} fuerte>
        {`Aprobado ${centavosAPesosTexto(periodo.montoAprobadoCentavos)} de ${centavosAPesosTexto(periodo.canonVigenteCentavos)}`}
      </Cifra>
      <Text style={estilos.destacado}>{`Falta ${centavosAPesosTexto(falta)}`}</Text>
      <FechaLimite periodo={periodo} />
    </View>
  );
}

/** PAGADO: el recibo (o los recibos, si el mes se pagó en varios abonos) en papel. */
function DetallePagado({ periodo, contratoId }: Props) {
  const aprobados = usePagos('APROBADO');
  if (aprobados.data === undefined) {
    return aprobados.isPending ? (
      <EsqueletoV2 filas={2} />
    ) : (
      <ErrorConReintento error={aprobados.error} onReintentar={() => void aprobados.refetch()} />
    );
  }
  const pagos = pagosAprobadosDelPeriodo(aprobados.data, contratoId, periodo.periodo);
  if (pagos.length === 0) {
    return (
      <View style={estilos.bloque}>
        <Text style={estilos.texto}>No encontramos el pago aprobado de este mes.</Text>
      </View>
    );
  }
  return (
    <View style={estilos.bloque}>
      {pagos.map((p) => (
        <ReciboEnPapel
          key={p.id}
          pagoId={p.id}
          montoCentavos={p.monto_centavos}
          inquilino={p.contrato.inquilino.nombre}
          periodo={p.periodo}
        />
      ))}
    </View>
  );
}

/** EN_REVISION: lleva a revisar el comprobante que espera. */
function DetalleEnRevision({ periodo, contratoId }: Props) {
  const router = useRouter();
  const pendientes = usePagos('PENDIENTE');
  if (pendientes.data === undefined) {
    return pendientes.isPending ? (
      <EsqueletoV2 filas={1} />
    ) : (
      <ErrorConReintento error={pendientes.error} onReintentar={() => void pendientes.refetch()} />
    );
  }
  const porRevisar = pagosPorRevisarDelPeriodo(pendientes.data, contratoId, periodo.periodo)[0];
  if (!porRevisar) {
    return (
      <View style={estilos.bloque}>
        <Text style={estilos.texto}>No encontramos el comprobante por revisar de este mes.</Text>
      </View>
    );
  }
  return (
    <View style={estilos.bloque}>
      <Boton
        titulo="Revisar comprobante"
        onPress={() => router.push({ pathname: '/pago/[id]', params: { id: porRevisar.id } })}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  bloque: { gap: 8, paddingBottom: 6 },
  texto: { fontFamily: fuentes.media, fontSize: 15, lineHeight: 22, color: v5.colores.texto },
  destacado: {
    fontFamily: fuentes.negrita,
    fontSize: 15,
    lineHeight: 22,
    color: v5.colores.ladrilloTexto,
  },
});
