import type { PanelContratoProgramado } from '../../../api/inquilino';
import { usePortalActivo } from '../../../consultas/capacidades';
import { useContratoInquilino } from '../../../consultas/inquilino';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { Pasos } from '../Listas';
import { Grupo } from '../Pantalla';
import { Seccion } from '../Textos';
import { diaYMes } from './formato';

/**
 * Un arriendo que no ha empezado: lo que viene, en orden. El día del primer pago no lo calcula la app: dice el de cada mes.
 * Sin portal, este Inicio queda como estaba (R32).
 */
export function LoQueSigue({ contratoId, programado }: { contratoId: string; programado: PanelContratoProgramado }) {
  const portal = usePortalActivo();
  const detalle = useContratoInquilino(contratoId, portal).data;
  if (!portal) return null;
  return (
    <Grupo testID="lo-que-sigue">
      <Seccion>Lo que sigue</Seccion>
      <Pasos
        pasos={[
          { dibujo: 'contrato', cuando: 'Listo', que: 'Ya tienes tu contrato' },
          { dibujo: 'camara', cuando: diaYMes(programado.fecha_inicio), que: 'Recibes las llaves y ves las fotos' },
          ...(detalle
            ? [
                {
                  dibujo: 'billetes' as const,
                  cuando: `El ${detalle.dia_pago} de cada mes`,
                  que: `Pagas ${centavosAPesosTexto(detalle.canon_centavos)}`,
                },
              ]
            : []),
        ]}
      />
    </Grupo>
  );
}
