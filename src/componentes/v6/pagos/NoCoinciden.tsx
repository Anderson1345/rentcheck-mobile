// Los desacuerdos abiertos, del Panel: cada uno lleva a sus dos versiones. Sin color: nadie queda señalado.
import { type Href, useRouter } from 'expo-router';

import type { PanelArrendador } from '../../../api/panel';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { Fila } from '../Listas';
import { Grupo } from '../Pantalla';
import { Apoyo, Seccion } from '../Textos';

type Desacuerdos = NonNullable<PanelArrendador['pendientes']['desacuerdos_abiertos']>;

export function NoCoinciden({ desacuerdos }: { desacuerdos: Desacuerdos | undefined }) {
  const router = useRouter();
  if (!desacuerdos || desacuerdos.cantidad === 0) return null;
  const faltan = desacuerdos.cantidad - desacuerdos.elementos.length;
  return (
    <Grupo testID="no-coinciden">
      <Seccion>No coinciden</Seccion>
      {desacuerdos.elementos.map((d) => (
        <Fila
          key={d.desacuerdo_id}
          dibujo="balanza"
          titulo={`${d.unidad}: ${d.pago_id ? 'un pago' : 'el saldo de antes'}`}
          detalle={`Falta aclararlo desde el ${formatearFechaLarga(d.abierto_en)}`}
          onPress={() =>
            router.push(
              (d.pago_id
                ? { pathname: '/pago/[id]', params: { id: d.pago_id } }
                : {
                    pathname: '/contrato/[id]/estado-cuenta',
                    params: { id: d.contrato_id },
                  }) as unknown as Href,
            )
          }
        />
      ))}
      {faltan > 0 ? <Apoyo>{`Y ${faltan} más.`}</Apoyo> : null}
    </Grupo>
  );
}
