// Lo que se ve al tocar un mes en «Mis pagos», según su estado. El estado y los montos salen del estado de cuenta;
// quien lo usa ya decidió si ese mes admite comprobante (periodosReportables).
import type { UseQueryResult } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';

import type { PeriodoCuenta } from '../../../api/contratos';
import type { PagoRespuesta } from '../../../api/pagos';
import type { PagoConReciboVista } from '../../../api/recibos';
import {
  efectivoPorConfirmar,
  pagoEnDesacuerdo,
  pagosDelMes,
} from '../../../inquilino/mesQueManda';
import { textoFechaLimite } from '../../../inquilino/miPanel';
import { diaDePeriodo, montoSugerido, textoMotivoRechazo } from '../../../pagos/reglas';
import { esperaRespuesta, esSaldoAnterior } from '../../../pagos/situacion';
import { v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { Esqueleto } from '../Esqueleto';
import { ErrorConReintento } from '../ErrorConReintento';
import { Boton } from '../Boton';
import { Fila } from '../Listas';
import { Grupo } from '../Pantalla';
import { Apoyo, Cuerpo, Monto, Seccion } from '../Textos';
import { diaYMes, nombreDelMes } from './formato';

interface Props {
  contratoId: string;
  periodo: PeriodoCuenta;
  pagos: UseQueryResult<PagoRespuesta[]>;
  recibos: UseQueryResult<PagoConReciboVista[]>;
  puedeEnviar: boolean;
}

const c = v6.colores;

export function DetalleDelMes({ contratoId, periodo, pagos, recibos, puedeEnviar }: Props) {
  const router = useRouter();
  const { estado } = periodo;
  const Mes = nombreDelMes(periodo.periodo);
  const mes = Mes.toLowerCase();
  const dia = diaDePeriodo(periodo.periodo);
  const delMes = pagosDelMes(pagos.data ?? [], periodo.periodo);
  const falta = centavosAPesosTexto(montoSugerido(periodo));
  const aprobado = centavosAPesosTexto(periodo.montoAprobadoCentavos);
  const verPago = (id: string) =>
    router.push({ pathname: '/enviado/[id]', params: { id, contratoId } } as unknown as Href);
  const sinPagos =
    pagos.data === undefined && !pagos.isPending ? (
      <ErrorConReintento que="tus pagos del mes" error={pagos.error} onReintentar={() => void pagos.refetch()} />
    ) : null;

  const enDesacuerdo = pagoEnDesacuerdo(delMes);
  const noCoinciden = enDesacuerdo ? (
    <Fila
      testID="mes-no-coincide"
      dibujo="balanza"
      titulo={`No coinciden en un pago de ${mes}`}
      detalle="Mira las dos versiones"
      onPress={() => verPago(enDesacuerdo.id)}
    />
  ) : null;

  if (estado === 'PAGADO') {
    const porResponder = delMes.find(esperaRespuesta);
    return (
      <Grupo testID="detalle-mes">
        <Seccion color={enDesacuerdo ? c.tinta : c.verde}>
          {enDesacuerdo ? `${Mes} cuenta como pagado, pero no coinciden` : `${Mes} está pagado`}
        </Seccion>
        <Monto>{aprobado}</Monto>
        {noCoinciden}
        {porResponder ? (
          <Fila
            testID="mes-por-responder"
            dibujo="billetes"
            titulo="Te anotaron este pago"
            detalle="Di si está bien"
            tono="azul"
            onPress={() => verPago(porResponder.id)}
          />
        ) : null}
        <RecibosDelMes contratoId={contratoId} dia={dia} recibos={recibos} />
      </Grupo>
    );
  }

  if (estado === 'EN_REVISION') {
    const enviado = delMes.find((p) => p.estado === 'PENDIENTE');
    return (
      <Grupo testID="detalle-mes">
        <Seccion color={c.azul}>{`${Mes} está por revisar`}</Seccion>
        {enviado ? <Monto>{centavosAPesosTexto(enviado.monto_centavos)}</Monto> : null}
        <Cuerpo>
          {enviado
            ? `Lo enviaste el ${diaYMes(enviado.creado_en)}. Todavía no lo revisan.`
            : 'Este mes tiene un comprobante por revisar.'}
        </Cuerpo>
        {periodo.montoAprobadoCentavos > 0 ? <Apoyo>{`Ya te aprobaron ${aprobado}.`}</Apoyo> : null}
        {sinPagos}
        {enviado ? (
          <Boton
            variante="secundario"
            titulo="Ver lo que envié"
            onPress={() => verPago(enviado.id)}
          />
        ) : null}
        <RecibosDelMes contratoId={contratoId} dia={dia} recibos={recibos} soloSiHay />
      </Grupo>
    );
  }

  const porConfirmar = efectivoPorConfirmar(delMes);
  const rechazado =
    !enDesacuerdo && delMes[0]?.estado === 'RECHAZADO' ? delMes[0] : undefined;
  const motivo = rechazado
    ? textoMotivoRechazo(rechazado.motivo_rechazo, rechazado.mensaje_rechazo)
    : null;
  const debe = estado === 'VENCIDO' || estado === 'PARCIAL';
  return (
    <Grupo testID="detalle-mes">
      <Seccion color={debe ? c.rojo : c.tinta}>
        {estado === 'PARCIAL'
          ? `De ${mes} te faltan`
          : estado === 'VENCIDO'
            ? `Debes ${mes}`
            : `${Mes} aún no se ha pagado`}
      </Seccion>
      <Monto>{falta}</Monto>
      {periodo.montoAprobadoCentavos > 0 ? (
        <Cuerpo>
          {`Ya te aprobaron ${aprobado} de ${centavosAPesosTexto(periodo.canonVigenteCentavos)}.`}
        </Cuerpo>
      ) : null}
      <Apoyo>{textoFechaLimite(periodo.fechaLimite)}</Apoyo>
      {sinPagos}
      {noCoinciden}
      {porConfirmar ? (
        <Fila
          testID="mes-por-confirmar"
          dibujo="reloj"
          titulo={`Anotaste ${centavosAPesosTexto(porConfirmar.monto_centavos)} en efectivo`}
          detalle="Falta que lo confirmen"
          tono="azul"
          onPress={() => verPago(porConfirmar.id)}
        />
      ) : null}
      {rechazado ? (
        <Fila
          dibujo="calendario_x"
          titulo="No aprobaron tu último envío"
          detalle={motivo?.motivo ?? motivo?.mensaje ?? 'Mira qué pasó'}
          tono="rojo"
          onPress={() => verPago(rechazado.id)}
        />
      ) : null}
      {puedeEnviar ? (
        <Boton
          titulo={`Pagar ${mes}`}
          detalle="En efectivo o por transferencia"
          onPress={() =>
            router.push({
              pathname: '/como-pagar',
              params: { contratoId, periodo: dia },
            } as unknown as Href)
          }
        />
      ) : null}
      <RecibosDelMes contratoId={contratoId} dia={dia} recibos={recibos} soloSiHay />
    </Grupo>
  );
}

/** El recibo del mes, o uno por cada abono. Todo pago aprobado tiene el suyo (regla 35). */
function RecibosDelMes({
  contratoId,
  dia,
  recibos,
  soloSiHay = false,
}: {
  contratoId: string;
  dia: string;
  recibos: UseQueryResult<PagoConReciboVista[]>;
  /** En un mes sin terminar de pagar, no se dice nada si no hay recibos. */
  soloSiHay?: boolean;
}) {
  const router = useRouter();
  if (recibos.data === undefined) {
    if (soloSiHay) return null;
    return recibos.isPending ? (
      <Esqueleto filas={1} />
    ) : (
      <ErrorConReintento que="tus recibos" error={recibos.error} onReintentar={() => void recibos.refetch()} />
    );
  }
  const delMes = recibos.data.filter((r) => diaDePeriodo(r.periodo) === dia && !esSaldoAnterior(r));
  if (delMes.length === 0) {
    return soloSiHay ? null : <Cuerpo>Todavía no encontramos el recibo de este mes.</Cuerpo>;
  }
  return delMes.map((r) => (
    <Boton
      key={r.pago_id}
      testID="ver-recibo"
      variante="secundario"
      titulo={
        delMes.length === 1 && !soloSiHay
          ? 'Ver el recibo'
          : `Ver el recibo de ${centavosAPesosTexto(r.monto_centavos)}`
      }
      onPress={() =>
        router.push({
          pathname: '/mi-contrato/[id]/recibo',
          params: { id: contratoId, pagoId: r.pago_id },
        } as unknown as Href)
      }
    />
  ));
}
