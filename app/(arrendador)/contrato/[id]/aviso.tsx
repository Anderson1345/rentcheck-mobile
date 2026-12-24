import { useLocalSearchParams } from 'expo-router';

import { type ContratoDetalle, darAvisoNoRenovacion } from '@/api/contratos';
import { AccionNoDisponible, CargaContrato } from '@/componentes/contratos/AccionesContrato';
import { DarAviso } from '@/componentes/v6/contratos/AccionesLegales';
import { LineaResultado, ResultadoAccion } from '@/componentes/v6/contratos/ResultadoAccion';
import { accionesDisponibles } from '@/contratos/acciones';
import { useAccionContrato } from '@/contratos/useAccionContrato';
import { formatearFechaLarga } from '@/utilidades/fechas';

// Aviso de no renovación (v6, pantalla 49): lo que pasa al llegar la fecha final, el motivo opcional y el pie fijo.
// Solo cuando el servidor lo permite (puede_dar), como en el detalle.
export default function AvisoNoRenovacion() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const accion = useAccionContrato(id, 'darAviso');

  return (
    <CargaContrato id={id} titulo="No renovar">
      {(contrato) => {
        if (accion.fase === 'exito') {
          const respuesta = accion.resultado as Partial<ContratoDetalle> | null;
          const dadoEn = (respuesta?.aviso_no_renovacion ?? accion.despues?.aviso_no_renovacion)
            ?.dado_en;
          return (
            <ResultadoAccion dibujo="campana" titulo="Aviso de no renovación dado">
              {dadoEn ? (
                <LineaResultado>{`Quedó con fecha del ${formatearFechaLarga(dadoEn)}.`}</LineaResultado>
              ) : null}
              <LineaResultado>
                {`El contrato sigue igual hasta el ${formatearFechaLarga(contrato.fecha_fin)}.`}
              </LineaResultado>
            </ResultadoAccion>
          );
        }

        // Antes de actuar, la pantalla solo se ofrece cuando el detalle la ofrecería.
        if (accion.fase === 'inactivo' && !accionesDisponibles(contrato).darAviso) {
          return <AccionNoDisponible />;
        }
        return (
          <DarAviso
            contrato={contrato}
            accion={accion}
            onEnviar={(motivo) => void accion.iniciar(() => darAvisoNoRenovacion(id, motivo))}
          />
        );
      }}
    </CargaContrato>
  );
}
