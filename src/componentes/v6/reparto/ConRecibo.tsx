// Un recibo que se reparte, por su id. Sin repartir todavía, sus datos salen de la lista del inmueble.
import { useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';

import { ErrorApi } from '../../../api/cliente';
import type { ContratoResumen } from '../../../api/contratos';
import { esRutaDesconocida } from '../../../api/errores';
import type { Reparto } from '../../../api/reparto';
import type { FacturaServicio } from '../../../api/servicios';
import { useContratos } from '../../../consultas/contratos';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { useReparto } from '../../../consultas/reparto';
import { useFacturasDeInmueble } from '../../../consultas/servicios';
import { useVolver } from '../../navegacion/useVolver';
import { CabeceraTitulo } from '../Cabeceras';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { EstadoVacio } from '../EstadoVacio';
import { Pantalla } from '../Pantalla';
import { rutaCompartido } from './rutas';

/** Lo que acompaña al recibo de pantalla en pantalla: de qué inmueble y mes es, si se sabe. */
export type ParamsRecibo = { id: string; inmuebleId?: string; mes?: string };

export const acompanan = ({ inmuebleId, mes }: ParamsRecibo): Record<string, string> => ({
  ...(inmuebleId ? { inmuebleId } : {}),
  ...(mes ? { mes } : {}),
});

export interface ReciboCompartido {
  params: ParamsRecibo;
  factura: FacturaServicio;
  /** Null: falta repartirlo. */
  reparto: Reparto | null;
  contratos: readonly ContratoResumen[] | undefined;
  /** Lo mismo, recién pedido: las direcciones de las fotos caducan. */
  refrescar: () => Promise<{ factura: FacturaServicio | null; reparto: Reparto | null }>;
}

export function ConRecibo({
  propia = false,
  children,
}: {
  /** La pantalla del recibo: volver no lleva a ella misma. */
  propia?: boolean;
  children: (recibo: ReciboCompartido, volver: () => void) => ReactNode;
}) {
  const params = useLocalSearchParams<ParamsRecibo>();
  const { id, inmuebleId = '', mes = null } = params;
  const volver = useVolver(propia ? '/pagos-arrendador' : rutaCompartido(id, null, acompanan(params)));
  const reparto = useReparto(id);
  const contratos = useContratos();
  // Un 404 manda sobre lo guardado: ya no hay reparto o nunca lo hubo.
  const sinReparto =
    reparto.error instanceof ErrorApi &&
    reparto.error.status === 404 &&
    !esRutaDesconocida(reparto.error);
  // Ya repartido trae su factura: la lista solo hace falta si no.
  const lista = useFacturasDeInmueble(inmuebleId, mes, sinReparto);
  useRefrescarAlEnfocar(reparto);
  const actual = sinReparto || !reparto.data?.partes ? null : reparto.data;
  const deLaLista = Array.isArray(lista.data) ? lista.data.find((f) => f.id === id) : undefined;
  const factura = actual?.factura ?? (sinReparto ? deLaLista : undefined);

  if (factura) {
    const refrescar = async () => {
      const [r, l] = await Promise.all([reparto.refetch(), inmuebleId && sinReparto ? lista.refetch() : null]);
      return {
        factura: r.data?.factura ?? l?.data?.find((f) => f.id === id) ?? null,
        reparto: r.data ?? null,
      };
    };
    return (
      <>{children({ params, factura, reparto: actual, contratos: contratos.data, refrescar }, volver)}</>
    );
  }
  const buscando = reparto.isPending || (sinReparto && inmuebleId !== '' && lista.isPending);
  return (
    <Pantalla cabecera={<CabeceraTitulo titulo="El recibo" onVolver={volver} />}>
      {buscando ? (
        <Esqueleto filas={4} />
      ) : sinReparto && !lista.isError ? (
        <EstadoVacio
          dibujo="factura"
          titulo="No encontramos este recibo"
          detalle="Puede que falte repartirlo. Búscalo en su inmueble, en «Recibos que se reparten»."
        />
      ) : (
        <ErrorConReintento
          que="el recibo"
          error={sinReparto ? lista.error : reparto.error}
          onReintentar={() => void (sinReparto ? lista : reparto).refetch()}
        />
      )}
    </Pantalla>
  );
}
