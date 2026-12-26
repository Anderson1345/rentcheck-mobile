// Las pantallas de un recibo dentro de un arriendo, para los dos roles: buscan el recibo en el tablero del mes.
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { ReactNode } from 'react';

import type { DestinoFactura, FacturaServicio, TipoServicio } from '../../../api/servicios';
import { useAlDia } from '../../../consultas/servicios';
import { esAlDia } from '../../../servicios/textos';
import { useVolver } from '../../navegacion/useVolver';
import { CabeceraTitulo } from '../Cabeceras';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { EstadoVacio } from '../EstadoVacio';
import { Pantalla } from '../Pantalla';
import { type Arriendo, rutaArriendo } from './ConArriendo';
import { AnularRecibo, PagarRecibo } from './PagoDeRecibo';
import { SubirRecibo } from './SubirRecibo';

interface ParamsRecibo extends Record<string, string> {
  servicio: TipoServicio;
  mes: string;
  facturaId: string;
}

export function SubirReciboDelArriendo({ arriendo }: { arriendo: Arriendo }) {
  const router = useRouter();
  const { servicio, mes } = useLocalSearchParams<ParamsRecibo>();
  const volver = useVolver(rutaArriendo(arriendo, 'al-dia', { mes }));
  const { rol, contratoId, otra } = arriendo;
  return (
    <SubirRecibo
      destino={{ rol, contratoId } as DestinoFactura}
      servicio={servicio}
      mes={mes}
      otra={otra}
      onVolver={volver}
      onVerRepetido={() => router.replace(rutaArriendo(arriendo, 'servicio', { servicio, mes }))}
    />
  );
}

function ConRecibo({
  arriendo,
  children,
}: {
  arriendo: Arriendo;
  children: (factura: FacturaServicio, volver: () => void) => ReactNode;
}) {
  const { servicio, mes, facturaId } = useLocalSearchParams<ParamsRecibo>();
  const volver = useVolver(rutaArriendo(arriendo, 'servicio', { servicio, mes }));
  const consulta = useAlDia(arriendo.rol, arriendo.contratoId, mes);
  const factura = esAlDia(consulta.data)
    ? consulta.data.servicios.flatMap((s) => s.facturas).find((f) => f.id === facturaId)
    : undefined;
  if (factura) return <>{children(factura, volver)}</>;
  return (
    <Pantalla cabecera={<CabeceraTitulo titulo="El recibo" onVolver={volver} />}>
      {consulta.data !== undefined ? (
        <EstadoVacio
          dibujo="recibosolo"
          titulo="Este recibo ya no está"
          detalle="Puede que lo hayan anulado."
          accion={{ titulo: 'Volver', onPress: volver }}
        />
      ) : consulta.isPending ? (
        <Esqueleto filas={3} />
      ) : (
        <ErrorConReintento que="el recibo" error={consulta.error} onReintentar={() => void consulta.refetch()} />
      )}
    </Pantalla>
  );
}

export const PagoDelRecibo = ({ arriendo }: { arriendo: Arriendo }) => (
  <ConRecibo arriendo={arriendo}>
    {(factura, volver) => <PagarRecibo {...arriendo} factura={factura} onVolver={volver} />}
  </ConRecibo>
);

export const AnulacionDelRecibo = ({ arriendo }: { arriendo: Arriendo }) => (
  <ConRecibo arriendo={arriendo}>
    {(factura, volver) => <AnularRecibo {...arriendo} factura={factura} onVolver={volver} />}
  </ConRecibo>
);
