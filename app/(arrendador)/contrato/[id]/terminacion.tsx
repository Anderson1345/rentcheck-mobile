import { useLocalSearchParams } from 'expo-router';

import { confirmarTerminacion, type ContratoDetalle, solicitarTerminacion } from '@/api/contratos';
import { AccionNoDisponible, CargaContrato } from '@/componentes/contratos/AccionesContrato';
import {
  ConfirmarTerminacion,
  SolicitarTerminacion,
  textoConfirmada,
} from '@/componentes/v6/contratos/AccionesLegales';
import { LineaResultado, ResultadoAccion } from '@/componentes/v6/contratos/ResultadoAccion';
import { puedeSolicitarTerminacion } from '@/contratos/acciones';
import { opcionesContrato } from '@/contratos/opcionesContrato';
import { useAccionContrato } from '@/contratos/useAccionContrato';
import { primerNombre } from '@/pagos/presentacion';

// Terminación anticipada (v6, pantallas 48 y 50). Con el contrato ACTIVO y sin solicitud se pide la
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
    <CargaContrato id={id} titulo="Terminar antes de tiempo">
      {(contrato) => {
        if (solicitud.fase === 'exito') {
          return (
            <ResultadoAccion dibujo="sobre" titulo="Solicitud enviada">
              <LineaResultado>
                {`El contrato sigue igual hasta que ${primerNombre(contrato.inquilino.nombre)} acepte.`}
              </LineaResultado>
            </ResultadoAccion>
          );
        }
        if (confirmacion.fase === 'exito') {
          return (
            <ResultadoAccion dibujo="caja" titulo="Aceptaste la solicitud">
              <LineaResultado>
                {textoConfirmada(
                  confirmacion.resultado as Partial<ContratoDetalle> | null,
                  confirmacion.despues,
                  contrato,
                )}
              </LineaResultado>
            </ResultadoAccion>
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
    </CargaContrato>
  );
}
