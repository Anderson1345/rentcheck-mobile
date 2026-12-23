import { useLocalSearchParams } from 'expo-router';

import { type ContratoDetalle, darAvisoNoRenovacion } from '@/api/contratos';
import { AccionNoDisponible } from '@/componentes/contratos/AccionesContrato';
import { DarAviso } from '@/componentes/v5/contratos/AccionesLegales';
import { CargaDecision } from '@/componentes/v5/contratos/MesaDecision';
import { LineaResultado, ResultadoAccion } from '@/componentes/v5/contratos/ResultadoAccion';
import { accionesDisponibles } from '@/contratos/acciones';
import { useAccionContrato } from '@/contratos/useAccionContrato';
import { formatearFechaLarga } from '@/utilidades/fechas';

// Aviso de no renovación (v5, mesa de decisión): el contrato arriba, lo que pasa al llegar la fecha de fin,
// el motivo opcional y el pie fijo. Solo cuando el servidor lo permite (puede_dar), como en el detalle.
export default function AvisoNoRenovacion() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const accion = useAccionContrato(id, 'darAviso');

  return (
    <CargaDecision id={id}>
      {(contrato) => {
        if (accion.fase === 'exito') {
          const respuesta = accion.resultado as Partial<ContratoDetalle> | null;
          const dadoEn = (respuesta?.aviso_no_renovacion ?? accion.despues?.aviso_no_renovacion)
            ?.dado_en;
          return (
            <ResultadoAccion sello titulo="Aviso de no renovación dado.">
              {dadoEn ? (
                <LineaResultado>{`Registrado el ${formatearFechaLarga(dadoEn)}.`}</LineaResultado>
              ) : null}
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
    </CargaDecision>
  );
}
