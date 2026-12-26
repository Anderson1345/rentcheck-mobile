// Las rutas de un mes y los enlaces viejos («Todo al día» y el cierre), que llegan a su mes.
import { useQueryClient } from '@tanstack/react-query';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import type { Rol } from '../../../api/servicios';
import { clavesServicios, useAlDia } from '../../../consultas/servicios';
import { mesYAnio } from '../../../panel/presentacion';
import { esAlDia } from '../../../servicios/textos';
import { useVolver } from '../../navegacion/useVolver';
import { CabeceraTitulo } from '../Cabeceras';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { Pantalla } from '../Pantalla';
import { ConArriendo, rutaArriendo, rutaMes } from '../servicios/ConArriendo';
import { UnMes } from './UnMes';

const FORMA = /^\d{4}-(0[1-9]|1[0-2])/;

/** «AAAA-MM», o el día que traiga un enlace. */
export function PantallaMes({ rol }: { rol: Rol }) {
  const { id, periodo } = useLocalSearchParams<{ id: string; periodo: string }>();
  if (!FORMA.test(periodo ?? ''))
    return <Redirect href={rutaArriendo({ rol, contratoId: id }, 'estado-cuenta')} />;
  const mes = periodo.slice(0, 7);
  return (
    <ConArriendo rol={rol} contratoId={id} titulo={mesYAnio(mes)}>
      {(arriendo) => <UnMes key={mes} arriendo={arriendo} mes={mes} />}
    </ConArriendo>
  );
}

/** Un aviso o un enlace de antes: con su mes va derecho; sin él, al último que diga el servidor. */
export function IrAlMes({ rol }: { rol: Rol }) {
  const { id, mes } = useLocalSearchParams<{ id: string; mes?: string }>();
  const pedido = mes && FORMA.test(mes) ? mes.slice(0, 7) : null;
  const cliente = useQueryClient();
  const volver = useVolver(
    rol === 'arrendador' ? rutaArriendo({ rol, contratoId: id }, null) : '/mi-panel',
  );
  const actual = useAlDia(rol, id, null, pedido === null);
  const alDia = esAlDia(actual.data) ? actual.data : null;
  const destino = pedido ?? alDia?.mes ?? null;
  useEffect(() => {
    // Ya se sabe cómo va: el mes no lo vuelve a pedir.
    if (alDia) cliente.setQueryData(clavesServicios.alDia(rol, id, alDia.mes), alDia);
  }, [alDia, cliente, id, rol]);
  if (destino) return <Redirect href={rutaMes({ rol, contratoId: id }, destino)} />;
  return (
    <Pantalla cabecera={<CabeceraTitulo titulo="El mes" onVolver={volver} />}>
      {actual.isPending ? (
        <Esqueleto filas={4} />
      ) : (
        <ErrorConReintento
          que="cómo van las cuentas"
          error={actual.error}
          onReintentar={() => void actual.refetch()}
        />
      )}
    </Pantalla>
  );
}
