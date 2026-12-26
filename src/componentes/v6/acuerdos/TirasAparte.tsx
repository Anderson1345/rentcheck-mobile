// Lo que se debe aparte del arriendo de cada mes, en la cuenta de los dos roles: una franja si hay algo vigente y, al
// final, la puerta a todo lo demás.
import { type Href, useRouter } from 'expo-router';

import { acuerdoPropio } from '../../../acuerdos/textos';
import type { EstadoCuenta } from '../../../api/contratos';
import type { RolDePago } from '../../../api/pagos';
import { useAcuerdos } from '../../../consultas/acuerdos';
import { nombreDeArreglo } from '../../../pagos/aparte';
import { comoVaElAcuerdo } from '../../../pagos/cuenta';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { Enlace } from '../Acciones';
import { TiraSaldo } from '../existente/SaldoDeAntes';
import { rutaArriendo } from '../servicios/ConArriendo';
import { Tira } from '../Tira';
import { rutaAcuerdo } from './rutas';

export const rutaOtrosCobros = (rol: RolDePago, contratoId: string): Href =>
  rutaArriendo({ rol, contratoId }, 'otros-cobros');

interface Props {
  rol: RolDePago;
  contratoId: string;
  cuenta:
    | Pick<EstadoCuenta, 'periodos' | 'saldo_anterior' | 'otros_cobros' | 'acuerdo_vigente'>
    | undefined;
}

export function TirasAparte({ rol, contratoId, cuenta }: Props) {
  const router = useRouter();
  const enAcuerdo = new Set(cuenta?.acuerdo_vigente?.cobros_arreglo ?? []);
  const cobros = (cuenta?.otros_cobros ?? []).filter(
    (c) => c.pendiente > 0 && !enAcuerdo.has(c.cobro_arreglo_id),
  );
  const falta = cobros.reduce((suma, c) => suma + c.pendiente, 0);
  const acuerdos = useAcuerdos(rol, contratoId, cuenta?.otros_cobros !== undefined).data;
  const propuesto = acuerdos?.acuerdos.find((a) => a.estado === 'PROPUESTO');
  const vigente = cuenta && comoVaElAcuerdo(cuenta, rol);
  return (
    <>
      {propuesto ? (
        <Tira
          testID="acuerdo-por-responder"
          fondo="azulSuave"
          dibujo="calendario"
          titulo={
            acuerdoPropio(propuesto, rol)
              ? 'Propusiste pagar en cuotas'
              : 'Te proponen pagar en cuotas'
          }
          dato={acuerdoPropio(propuesto, rol) ? 'Falta su respuesta' : 'Falta tu respuesta'}
          tono="azul"
          onPress={() => router.push(rutaAcuerdo({ rol, contratoId }, propuesto.id))}
        />
      ) : null}
      {vigente ? (
        <Tira
          testID="acuerdo-vigente"
          dibujo={vigente.vencida ? 'calendario_x' : 'calendario'}
          titulo="Acuerdo de pago"
          dato={vigente.texto}
          tono={vigente.vencida ? 'rojo' : 'apoyo'}
          onPress={() =>
            router.push(rutaAcuerdo({ rol, contratoId }, cuenta?.acuerdo_vigente?.id))
          }
        />
      ) : null}
      <TiraSaldo
        saldo={cuenta?.saldo_anterior}
        enAcuerdo={cuenta?.acuerdo_vigente?.cubre_saldo_anterior}
        onPress={() => router.push(rutaArriendo({ rol, contratoId }, 'saldo'))}
      />
      {cobros.length > 0 ? (
        <Tira
          testID="otros-cobros"
          dibujo="monedas"
          titulo={
            cobros.length === 1
              ? nombreDeArreglo(cobros[0].titulo)
              : `${cobros.length} arreglos por pagar`
          }
          dato={`Faltan ${centavosAPesosTexto(falta)}`}
          onPress={() => router.push(rutaOtrosCobros(rol, contratoId))}
        />
      ) : null}
    </>
  );
}

/** Siempre al final: los acuerdos y cobros, también los que ya pasaron. Un servidor viejo no los conoce. */
export function EnlaceOtrosCobros({ rol, contratoId, cuenta }: Props) {
  const router = useRouter();
  if (cuenta?.otros_cobros === undefined) return null;
  return (
    <Enlace
      testID="otros-cobros-y-acuerdos"
      titulo="Otros cobros y acuerdos"
      onPress={() => router.push(rutaOtrosCobros(rol, contratoId))}
    />
  );
}
