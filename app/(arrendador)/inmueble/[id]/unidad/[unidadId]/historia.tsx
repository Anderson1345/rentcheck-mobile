import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import type { ContratoResumen } from '@/api/contratos';
import type { Inmueble, UnidadInmueble } from '@/api/inmuebles';
import { ConInmueble } from '@/componentes/inmuebles/ConInmueble';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { grupoDe, LineaDeTiempo } from '@/componentes/v6/historia/HistoriaDelArriendo';
import { ContratosAnteriores, rutaUnidad } from '@/componentes/v6/inmuebles/puertas';
import { useContratos } from '@/consultas/contratos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useHistoriaDeUnidad } from '@/consultas/historia';
import { esCerrado } from '@/contratos/lectura';
import { destinoDeEntrada, type FiltroHistoria, quienLoHizo } from '@/historia/textos';
import { primerNombre } from '@/pagos/presentacion';

/** Lo que ha pasado en un lugar, con todos sus arriendos, y los contratos de antes. Solo la ve quien arrienda. */
export default function HistoriaDelLugar() {
  const { id, unidadId } = useLocalSearchParams<{ id: string; unidadId: string }>();
  return (
    <ConInmueble
      id={id}
      titulo="Historia del lugar"
      faltaAlgo={(inmueble) => !inmueble.unidades.some((u) => u.id === unidadId)}
      mensajeNoEncontrado="Esta unidad no existe o no tienes acceso a ella."
    >
      {(inmueble) => (
        <Historia inmueble={inmueble} unidad={inmueble.unidades.find((u) => u.id === unidadId)!} />
      )}
    </ConInmueble>
  );
}

function Historia({ inmueble, unidad }: { inmueble: Inmueble; unidad: UnidadInmueble }) {
  const volver = useVolver(rutaUnidad(inmueble.id, unidad.id));
  const [filtro, setFiltro] = useState<FiltroHistoria>('TODO');
  const consulta = useHistoriaDeUnidad(inmueble.id, unidad.id, grupoDe(filtro));
  useRefrescarAlEnfocar(consulta);
  const suyos = (useContratos().data ?? []).filter((c) => c.unidad_id === unidad.id);
  const contratoDe = (id: string | null): ContratoResumen | undefined => suyos.find((c) => c.id === id);
  return (
    <LineaDeTiempo
      titulo="Historia del lugar"
      bajada={`${unidad.nombre}, ${inmueble.direccion}`}
      onVolver={volver}
      filtro={filtro}
      onFiltrar={setFiltro}
      consulta={consulta}
      que="la historia del lugar"
      vacio="Lo que pase en este lugar queda aquí, sin importar quién viva ahí."
      destinoDe={(e) =>
        destinoDeEntrada(e, {
          rol: 'arrendador',
          contratoId: e.contrato_id,
          inmuebleId: inmueble.id,
          unidadId: unidad.id,
        })
      }
      detalleDe={(e) => {
        const nombre = contratoDe(e.contrato_id)?.inquilino.nombre;
        const quien = quienLoHizo(e, 'arrendador', nombre ? primerNombre(nombre) : 'Quien vivía ahí');
        // De quién era ese arriendo, si no lo dice ya.
        const de = nombre ? `Con ${primerNombre(nombre)}` : null;
        return [de && quien?.startsWith(primerNombre(nombre ?? '')) ? null : de, quien]
          .filter(Boolean)
          .join('. ') || null;
      }}
      alFinal={<ContratosAnteriores contratos={suyos.filter(esCerrado)} />}
    />
  );
}
