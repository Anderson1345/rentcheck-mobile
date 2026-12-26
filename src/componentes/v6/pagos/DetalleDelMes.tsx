// Lo que se ve al tocar un mes en los pagos de una persona. Los recibos y los comprobantes por revisar se piden solo
// cuando el mes elegido los necesita, ya filtrados por contrato (G-13), y aquí se busca el del mes.
import { type Href, useRouter } from 'expo-router';

import type { PeriodoCuenta } from '../../../api/contratos';
import { usePagosDeContrato } from '../../../consultas/pagos';
import { useRecibosDeContrato } from '../../../consultas/recibos';
import {
  conMayuscula,
  mesDelPeriodo,
  pagosPorRevisarDelPeriodo,
  saldoDe,
} from '../../../pagos/presentacion';
import { diaDePeriodo } from '../../../pagos/reglas';
import { esSaldoAnterior, situacionDe } from '../../../pagos/situacion';
import { v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { Esqueleto } from '../Esqueleto';
import { ErrorConReintento } from '../ErrorConReintento';
import { Boton } from '../Boton';
import { Fila } from '../Listas';
import { Grupo } from '../Pantalla';
import { Apoyo, Cuerpo, Monto, Seccion } from '../Textos';

interface Props {
  periodo: PeriodoCuenta;
  contratoId: string;
  /** Ya hay un botón principal abajo (Cobrar). */
  conPrincipal: boolean;
}

const c = v6.colores;

export function DetalleDelMes({ periodo, contratoId, conPrincipal }: Props) {
  const mes = conMayuscula(mesDelPeriodo(periodo.periodo));
  const limite = `Fecha límite: ${formatearFechaLarga(periodo.fechaLimite)}`;
  switch (periodo.estado) {
    case 'PAGADO':
      return (
        <Pagado periodo={periodo} contratoId={contratoId} mes={mes} />
      );
    case 'PARCIAL':
      return (
        <Grupo testID="detalle-mes">
          <Seccion color={c.rojo}>{`De ${mes.toLowerCase()} faltan`}</Seccion>
          <Monto>{centavosAPesosTexto(saldoDe(periodo))}</Monto>
          <Cuerpo>
            {`Ya aprobaste ${centavosAPesosTexto(periodo.montoAprobadoCentavos)} de ${centavosAPesosTexto(periodo.canonVigenteCentavos)}.`}
          </Cuerpo>
          <Apoyo>{limite}</Apoyo>
          <YaMePago periodo={periodo} contratoId={contratoId} />
          <RecibosDelMes periodo={periodo} contratoId={contratoId} />
        </Grupo>
      );
    case 'EN_REVISION':
      return (
        <Grupo testID="detalle-mes">
          <Seccion color={c.azul}>{`${mes} está por revisar`}</Seccion>
          <PorRevisarDelMes periodo={periodo} contratoId={contratoId} conPrincipal={conPrincipal} />
        </Grupo>
      );
    default: {
      const debe = periodo.estado === 'VENCIDO';
      return (
        <Grupo testID="detalle-mes">
          <Seccion color={debe ? c.rojo : c.tinta}>
            {debe ? `Debe ${mes.toLowerCase()}` : `${mes} aún no se ha pagado`}
          </Seccion>
          <Monto>{centavosAPesosTexto(saldoDe(periodo))}</Monto>
          <Apoyo>{limite}</Apoyo>
          <YaMePago periodo={periodo} contratoId={contratoId} />
        </Grupo>
      );
    }
  }
}

/** Un mes pagado. Si uno de sus pagos no coincide se dice: cuenta, pero no está conforme. */
function Pagado({ periodo, contratoId, mes }: Pick<Props, 'periodo' | 'contratoId'> & { mes: string }) {
  const router = useRouter();
  const aprobados = usePagosDeContrato(contratoId, 'APROBADO');
  const dia = diaDePeriodo(periodo.periodo);
  const enDesacuerdo = aprobados.data?.find(
    (p) =>
      diaDePeriodo(p.periodo) === dia &&
      !esSaldoAnterior(p) &&
      situacionDe(p) === 'EN_DESACUERDO',
  );
  return (
    <Grupo testID="detalle-mes">
      <Seccion color={enDesacuerdo ? c.tinta : c.verde}>
        {enDesacuerdo ? `${mes} cuenta como pagado, pero no coinciden` : `${mes} está pagado`}
      </Seccion>
      <Monto>{centavosAPesosTexto(periodo.montoAprobadoCentavos)}</Monto>
      {enDesacuerdo ? (
        <Fila
          testID="mes-no-coincide"
          dibujo="balanza"
          titulo={`No coinciden en un pago de ${mes.toLowerCase()}`}
          detalle="Mira las dos versiones"
          onPress={() => router.push({ pathname: '/pago/[id]', params: { id: enDesacuerdo.id } })}
        />
      ) : null}
      <RecibosDelMes periodo={periodo} contratoId={contratoId} />
    </Grupo>
  );
}

/** Anotar lo que ya le pagaron de este mes. */
function YaMePago({ periodo, contratoId }: Pick<Props, 'periodo' | 'contratoId'>) {
  const router = useRouter();
  return (
    <Boton
      testID="ya-me-pago"
      variante="secundario"
      titulo="Ya me pagó"
      detalle="Lo anotas y sale el recibo"
      onPress={() =>
        router.push({
          pathname: '/me-pago',
          params: { contratoId, periodo: diaDePeriodo(periodo.periodo) },
        } as unknown as Href)
      }
    />
  );
}

/** El recibo del mes, o uno por cada abono si se pagó en partes. */
function RecibosDelMes({ periodo, contratoId }: Pick<Props, 'periodo' | 'contratoId'>) {
  const router = useRouter();
  const aprobados = useRecibosDeContrato(contratoId);
  if (aprobados.data === undefined) {
    return aprobados.isPending ? (
      <Esqueleto filas={1} />
    ) : (
      <ErrorConReintento que="los recibos del mes" error={aprobados.error} onReintentar={() => void aprobados.refetch()} />
    );
  }
  const dia = diaDePeriodo(periodo.periodo);
  // Un abono al saldo de antes trae un período, pero no es de ningún mes.
  const pagos = aprobados.data.filter(
    (p) => diaDePeriodo(p.periodo) === dia && !esSaldoAnterior(p),
  );
  if (pagos.length === 0) return <Cuerpo>No encontramos el pago aprobado de este mes.</Cuerpo>;
  return pagos.map((p) => (
    <Boton
      key={p.pago_id}
      testID="ver-recibo"
      variante="secundario"
      titulo={
        pagos.length === 1
          ? 'Ver el recibo'
          : `Ver el recibo de ${centavosAPesosTexto(p.monto_centavos)}`
      }
      onPress={() =>
        router.push({
          pathname: '/pago/[id]/recibo',
          params: { id: p.pago_id },
        } as unknown as Href)
      }
    />
  ));
}

function PorRevisarDelMes({ periodo, contratoId, conPrincipal }: Props) {
  const router = useRouter();
  const pendientes = usePagosDeContrato(contratoId, 'PENDIENTE');
  if (pendientes.data === undefined) {
    return pendientes.isPending ? (
      <Esqueleto filas={1} />
    ) : (
      <ErrorConReintento que="el pago por revisar" error={pendientes.error} onReintentar={() => void pendientes.refetch()} />
    );
  }
  const porRevisar = pagosPorRevisarDelPeriodo(pendientes.data, contratoId, periodo.periodo)[0];
  if (!porRevisar) return <Cuerpo>No encontramos el comprobante por revisar de este mes.</Cuerpo>;
  return (
    <>
      <Monto>{centavosAPesosTexto(porRevisar.monto_centavos)}</Monto>
      <Boton
        variante={conPrincipal ? 'secundario' : 'principal'}
        titulo="Revisar el pago"
        onPress={() => router.push({ pathname: '/pago/[id]', params: { id: porRevisar.id } })}
      />
    </>
  );
}
