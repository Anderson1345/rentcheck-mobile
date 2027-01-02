// El Inicio de quien arrienda: lo primero de la cola como escena, las cuatro puertas de siempre y, si algo no cabe ahí,
// una franja que lleva a la cola completa.
import { type Href, useRouter } from 'expo-router';

import type { PanelArrendador } from '../../../api/panel';
import { useContratosEnMemoria } from '../../../consultas/contratos';
import { useSolicitudesEnMemoria } from '../../../consultas/mantenimiento';
import { tituloDeArreglo } from '../../../mantenimiento/presentacion';
import { usePagos } from '../../../consultas/pagos';
import type { Tarea } from '../../../inicio/cola';
import { type EnMemoria, momentoDe, tareasSinLugar } from '../../../inicio/momento';
import { plural } from '../../../panel/presentacion';
import { Boton } from '../Boton';
import type { PropsBarra } from '../Cabeceras';
import { EscenaMomento } from '../EscenaMomento';
import { type DatosPuerta, Puertas } from '../Puertas';
import { Tira } from '../Tira';

interface Props {
  panel: PanelArrendador;
  cola: readonly Tarea[];
}

export function EscenaDeHoy({
  panel,
  cola,
  sinMasPeticiones = false,
  ...barra
}: Props & PropsBarra & { sinMasPeticiones?: boolean }) {
  const primera = cola.at(0);
  // Los pagos por revisar solo se piden cuando son lo primero.
  return primera?.clave === 'comprobantes' ? (
    <ConPagos panel={panel} cola={cola} pedir={!sinMasPeticiones} {...barra} />
  ) : (
    <Escena panel={panel} cola={cola} {...barra} />
  );
}

/** `pedir` en false: los nombres salen solo de lo que ya esté en memoria. */
function ConPagos({ pedir, ...props }: Props & PropsBarra & { pedir: boolean }) {
  const { data } = usePagos('PENDIENTE', pedir);
  return <Escena {...props} porRevisar={data} />;
}

function Escena({ panel, cola, porRevisar, ...barra }: Props & PropsBarra & Pick<EnMemoria, 'porRevisar'>) {
  const router = useRouter();
  const contratos = useContratosEnMemoria();
  const urgentes = useSolicitudesEnMemoria()
    ?.filter((s) => s.urgencia === 'ALTO' && s.estado !== 'RESUELTO')
    .map((s) => `${tituloDeArreglo(s)}, ${s.unidad.nombre}`);
  const { escena, titulo, bajada, boton } = momentoDe(cola.at(0), panel, { porRevisar, contratos, urgentes });
  return (
    <EscenaMomento testID="lo-primero" tema="ambar" escena={escena} titulo={titulo} bajada={bajada} {...barra}>
      {boton ? <Boton titulo={boton.titulo} onPress={() => router.push(boton.destino)} /> : null}
    </EscenaMomento>
  );
}

/** Siempre en el mismo orden. La que ya está en la escena no repite su dato; el lugar libre sale solo si lo hay. */
export function PuertasDeHoy({ panel, cola }: Props) {
  const router = useRouter();
  const { mora, ocupacion, pendientes } = panel;
  const primera = cola.at(0)?.clave;
  const tarea = (clave: Tarea['clave']) => cola.find((t) => t.clave === clave);
  const { total: arreglos, urgentes } = pendientes.solicitudes_abiertas;
  const porDecidir = pendientes.contratos_por_decidir?.cantidad ?? 0;
  const libres = ocupacion.unidades_detalle.filter((u) => u.estado === 'LIBRE');
  const unica = ocupacion.libres === 1 ? libres.at(0) : undefined;
  const sinLugar = tareasSinLugar(cola).length;
  const puertas: (DatosPuerta | null)[] = [
    {
      clave: 'cobrar',
      titulo: 'Cobrar',
      dibujo: 'calendario_x',
      ...(primera !== 'cobrar' && mora.contratos > 0
        ? { dato: `${mora.contratos} ${plural(mora.contratos, 'persona', 'personas')}`, tono: 'rojo' as const }
        : {}),
      onPress: () => router.push(tarea('cobrar')?.destino ?? '/pagos-arrendador'),
    },
    {
      clave: 'arreglos',
      titulo: 'Arreglos',
      dibujo: 'herramientas',
      ...(primera === 'solicitudes' || arreglos === 0
        ? {}
        : urgentes > 0
          ? { dato: `${urgentes} ${plural(urgentes, 'urgente', 'urgentes')}`, tono: 'rojo' as const }
          : { dato: `${arreglos} por hacer`, tono: 'azul' as const }),
      onPress: () => router.push('/mantenimiento'),
    },
    unica
      ? {
          clave: 'libre',
          titulo: unica.nombre,
          dibujo: 'letrero',
          dato: 'Libre',
          tono: 'azul',
          onPress: () =>
            router.push({
              pathname: '/inmueble/[id]/unidad/[unidadId]',
              params: { id: unica.inmueble_id, unidadId: unica.unidad_id },
            } as unknown as Href),
        }
      : ocupacion.libres > 0
        ? {
            clave: 'libre',
            titulo: `${ocupacion.libres} ${plural(ocupacion.libres, 'lugar libre', 'lugares libres')}`,
            dibujo: 'letrero',
            onPress: () => router.push('/inmuebles'),
          }
        : null,
    {
      clave: 'contratos',
      titulo: 'Contratos',
      dibujo: 'contrato',
      ...(primera !== 'decidir' && porDecidir > 0 ? { dato: `${porDecidir} por decidir`, tono: 'azul' as const } : {}),
      onPress: () => router.push(tarea('decidir')?.destino ?? '/contratos-arrendador'),
    },
  ];
  return (
    <>
      <Puertas puertas={puertas} />
      {sinLugar > 0 ? (
        <Tira
          testID="lo-demas"
          dibujo="sobre"
          titulo={`Y ${sinLugar} ${plural(sinLugar, 'cosa', 'cosas')} más por responder`}
          onPress={() => router.push('/pendientes' as unknown as Href)}
        />
      ) : null}
    </>
  );
}
