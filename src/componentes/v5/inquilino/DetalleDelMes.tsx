// Lo que se ve al abrir un mes en «Mis pagos», según su estado. El estado y los montos salen del estado de
// cuenta; quien lo usa ya decidió si ese mes admite comprobante (periodosReportables).
import type { UseQueryResult } from '@tanstack/react-query';
import { Text } from 'react-native';

import type { PeriodoCuenta } from '../../../api/contratos';
import type { PagoRespuesta } from '../../../api/pagos';
import type { PagoConReciboVista } from '../../../api/recibos';
import { pagosDelMes } from '../../../inquilino/mesQueManda';
import { textoFechaLimite } from '../../../inquilino/miPanel';
import { diaDePeriodo, montoSugerido } from '../../../pagos/reglas';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { EsqueletoCarga } from '../../EsqueletoCarga';
import { ErrorConReintento } from '../ErrorConReintento';
import { NOTA_REFERENCIA } from '../../pagos/ReferenciaPago';
import { Boton } from '../Boton';
import { estilosInquilino } from './estilos';
import { LoEnviadoEnRevision } from './LoEnviadoEnRevision';
import { MotivoRechazo } from './MotivoRechazo';
import { ReciboDeMisPagos } from './ReciboDeMisPagos';
import { ReferenciaDelMes } from './ReferenciaDelMes';

interface Props {
  contratoId: string;
  periodo: PeriodoCuenta;
  /** undefined mientras no hayan llegado. */
  pagos: readonly PagoRespuesta[] | undefined;
  recibos: UseQueryResult<PagoConReciboVista[]>;
  /** Primer nombre del arrendador, si el detalle lo trae. */
  arrendador: string | null;
  puedeEnviar: boolean;
  onEnviar: () => void;
  obtenerFresco: (pagoId: string) => Promise<PagoRespuesta | undefined>;
}

export function DetalleDelMes({
  contratoId,
  periodo,
  pagos,
  recibos,
  arrendador,
  puedeEnviar,
  onEnviar,
  obtenerFresco,
}: Props) {
  const { estado } = periodo;
  const delMes = pagosDelMes(pagos ?? [], periodo.periodo);
  const ultimo = delMes[0];
  const enRevision = delMes.find((p) => p.estado === 'PENDIENTE');
  const porPagar = estado === 'VENCIDO' || estado === 'PENDIENTE' || estado === 'PARCIAL';
  const dia = diaDePeriodo(periodo.periodo);
  const recibosDelMes = (recibos.data ?? []).filter((r) => diaDePeriodo(r.periodo) === dia);

  return (
    <>
      {porPagar && ultimo?.estado === 'RECHAZADO' ? (
        <MotivoRechazo pago={ultimo} nombre={arrendador ?? 'tu arrendador'} />
      ) : null}

      {estado === 'EN_REVISION' ? (
        enRevision ? (
          <LoEnviadoEnRevision
            pago={enRevision}
            nombre={arrendador ?? 'Tu arrendador'}
            obtenerFresco={() => obtenerFresco(enRevision.id)}
          />
        ) : (
          <Text style={estilosInquilino.parrafo}>Este mes tiene un comprobante en revisión.</Text>
        )
      ) : null}

      {estado !== 'PAGADO' && periodo.montoAprobadoCentavos > 0 ? (
        <>
          <Text style={estilosInquilino.parrafo}>
            {`Aprobado: ${centavosAPesosTexto(periodo.montoAprobadoCentavos)} de ${centavosAPesosTexto(periodo.canonVigenteCentavos)}`}
          </Text>
          {porPagar ? (
            <Text style={estilosInquilino.fuerte}>
              {`Falta: ${centavosAPesosTexto(montoSugerido(periodo))}`}
            </Text>
          ) : null}
        </>
      ) : null}

      {estado === 'PAGADO' && recibos.data === undefined ? (
        recibos.isPending ? (
          <EsqueletoCarga filas={2} />
        ) : (
          <ErrorConReintento error={recibos.error} onReintentar={() => void recibos.refetch()} />
        )
      ) : null}
      {estado === 'PAGADO' && recibos.data !== undefined && recibosDelMes.length === 0 ? (
        <ReciboDeMisPagos
          contratoId={contratoId}
          periodo={periodo.periodo}
          montoCentavos={periodo.montoAprobadoCentavos}
          sello="pagado"
        />
      ) : null}
      {recibosDelMes.map((r, i) => (
        <ReciboDeMisPagos
          key={r.pago_id}
          contratoId={contratoId}
          periodo={periodo.periodo}
          montoCentavos={r.monto_centavos}
          recibo={r}
          sello={
            i > 0 ? null : estado === 'PAGADO' ? 'pagado' : estado === 'PARCIAL' ? 'abono' : null
          }
        />
      ))}

      {estado === 'VENCIDO' || estado === 'PENDIENTE' ? (
        <Text style={estilosInquilino.parrafo}>{textoFechaLimite(periodo.fechaLimite)}</Text>
      ) : null}
      {porPagar && puedeEnviar && periodo.referencia ? (
        <ReferenciaDelMes referencia={periodo.referencia} nota={NOTA_REFERENCIA} />
      ) : null}
      {puedeEnviar ? (
        <Boton
          titulo={estado === 'EN_REVISION' ? 'Reemplazar comprobante' : 'Enviar comprobante'}
          variante={estado === 'EN_REVISION' ? 'linea' : 'ambar'}
          onPress={onEnviar}
        />
      ) : null}
    </>
  );
}
