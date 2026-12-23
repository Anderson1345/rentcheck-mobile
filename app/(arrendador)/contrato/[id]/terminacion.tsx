import { useLocalSearchParams } from 'expo-router';

import { confirmarTerminacion, type ContratoDetalle, solicitarTerminacion } from '@/api/contratos';
import { AccionNoDisponible } from '@/componentes/contratos/AccionesContrato';
import {
  ConfirmarTerminacion,
  SolicitarTerminacion,
  textoConfirmada,
} from '@/componentes/v5/contratos/AccionesLegales';
import { CargaDecision } from '@/componentes/v5/contratos/MesaDecision';
import { LineaResultado, ResultadoAccion } from '@/componentes/v5/contratos/ResultadoAccion';
import { puedeSolicitarTerminacion } from '@/contratos/acciones';
import { opcionesContrato } from '@/contratos/opcionesV5';
import { useAccionContrato } from '@/contratos/useAccionContrato';

// Terminación anticipada (v5, mesa de decisión). Con el contrato ACTIVO y sin solicitud se pide la
// terminación (puedeSolicitarTerminacion): es una SOLICITUD, la otra parte la confirma. Si la pidió la otra
// parte y el servidor lo permite (puede_confirmar), esta misma pantalla la confirma.
export default function TerminacionAnticipada() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const solicitud = useAccionContrato(id, 'solicitarTerminacion');
  const confirmacion = useAccionContrato<Awaited<ReturnType<typeof confirmarTerminacion>>>(
    id,
    'confirmarTerminacion',
  );

  return (
    <CargaDecision id={id}>
      {(contrato) => {
        if (solicitud.fase === 'exito') {
          return (
            <ResultadoAccion titulo="Solicitud enviada">
              <LineaResultado>
                {`${contrato.inquilino.nombre} debe confirmarla. Hasta entonces el contrato sigue igual.`}
              </LineaResultado>
            </ResultadoAccion>
          );
        }
        if (confirmacion.fase === 'exito') {
          return (
            <ResultadoAccion
              sello
              titulo={textoConfirmada(
                confirmacion.resultado as Partial<ContratoDetalle> | null,
                confirmacion.despues,
                contrato,
              )}
            />
          );
        }

        // Una vez intentada, la confirmación se queda a la vista aunque el detalle cambie: hay que leer
        // el error del servidor.
        const porConfirmar =
          confirmacion.fase !== 'inactivo' ||
          confirmacion.error !== null ||
          opcionesContrato(contrato).some((o) => o.clave === 'confirmarTerminacion');
        if (porConfirmar && solicitud.fase === 'inactivo') {
          return (
            <ConfirmarTerminacion
              contrato={contrato}
              terminacion={contrato.terminacion_anticipada}
              accion={confirmacion}
              onConfirmar={() => void confirmacion.iniciar(() => confirmarTerminacion(id))}
            />
          );
        }

        // Antes de actuar, la pantalla solo se ofrece cuando el detalle la ofrecería.
        if (solicitud.fase === 'inactivo' && !puedeSolicitarTerminacion(contrato)) {
          return <AccionNoDisponible />;
        }
        return (
          <SolicitarTerminacion
            contrato={contrato}
            accion={solicitud}
            onEnviar={(motivo, fecha) =>
              void solicitud.iniciar(() => solicitarTerminacion(id, motivo, fecha))
            }
          />
        );
      }}
    </CargaDecision>
  );
}
