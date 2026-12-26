import type { VistaPreviaAcuerdo } from '../../../api/acuerdos';
import { conMayuscula, mesDelPeriodo } from '../../../pagos/presentacion';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { CuentaPorMeses } from '../CuentaPorMeses';
import { AvisoV6 } from '../Listas';
import { VerMas } from '../VerMas';

const dia = (mes: string) => (mes.length === 7 ? `${mes}-01` : mes);

/** Cuánto saldría cada mes con la cuota y el arriendo juntos. Lo calcula el servidor. */
export function PorMes({
  meses,
  verbo,
}: {
  meses: VistaPreviaAcuerdo['por_mes'];
  /** «Pagarías», «Pagaría». */
  verbo: string;
}) {
  if (meses.length === 0) return null;
  const iguales = meses.every((m) => m.total_centavos === meses[0].total_centavos);
  const conArriendo = meses.some((m) => m.arriendo_centavos > 0);
  const de = conArriendo ? 'la cuota y el arriendo' : 'solo la cuota';
  return (
    <>
      <AvisoV6
        testID="cada-mes"
        dibujo="billetes"
        titulo={
          iguales
            ? `Cada mes ${verbo.toLowerCase()} ${centavosAPesosTexto(meses[0].total_centavos)}`
            : `${verbo} hasta ${centavosAPesosTexto(Math.max(...meses.map((m) => m.total_centavos)))} en un mes`
        }
        texto={`${conMayuscula(de)}.${conArriendo ? ' Con el arriendo de hoy.' : ''}`}
      />
      {iguales ? null : (
        <VerMas testID="ver-por-mes" titulo="Ver mes por mes">
          <CuentaPorMeses
            renglones={meses.map((m) => ({
              clave: m.mes,
              mes: `${conMayuscula(mesDelPeriodo(dia(m.mes)))} de ${m.mes.slice(0, 4)}`,
              cambio:
                m.arriendo_centavos > 0
                  ? `Cuota ${centavosAPesosTexto(m.cuotas_centavos)}, arriendo ${centavosAPesosTexto(m.arriendo_centavos)}`
                  : `Cuota ${centavosAPesosTexto(m.cuotas_centavos)}`,
              valor: centavosAPesosTexto(m.total_centavos),
            }))}
          />
        </VerMas>
      )}
    </>
  );
}
