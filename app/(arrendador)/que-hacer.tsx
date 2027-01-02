import { type Href, useRouter } from 'expo-router';

import { ACCIONES, MOMENTOS, queSePueden } from '@/busqueda/acciones';
import { useAbrirAccion } from '@/busqueda/useAbrirAccion';
import { type CosaHallada, QueHacer } from '@/componentes/v6/buscar/QueHacer';
import { Lugar } from '@/componentes/v6/Lugar';
import { dibujoDeInmueble, dibujoDeUnidad } from '@/componentes/v6/lugares';
import { usePortalActivo } from '@/consultas/capacidades';
import { useContratos } from '@/consultas/contratos';
import { useInmuebles } from '@/consultas/inmuebles';

/**
 * «¿Qué quieres hacer?»: seis puertas por momentos y el buscador. Busca en lo que ya está en el celular; las dos listas
 * se piden una vez al abrir, si faltan, y nada las espera.
 */
export default function QueHacerArrendador() {
  const router = useRouter();
  const abrir = useAbrirAccion();
  const portal = usePortalActivo();
  const contratos = useContratos().data ?? [];
  const inmuebles = useInmuebles().data ?? [];

  const lugares = inmuebles.flatMap((i) => (i.unidades ?? []).map((u, orden) => ({ i, u, orden })));
  const irAUnidad = (id: string, unidadId: string) =>
    router.push({ pathname: '/inmueble/[id]/unidad/[unidadId]', params: { id, unidadId } } as unknown as Href);
  const ocupadas = new Set<string>();
  const gente: CosaHallada[] = [];
  for (const c of contratos) {
    const lugar = lugares.find((x) => x.u.id === c.unidad.id);
    const terminado = c.estado === 'VENCIDO' || c.estado === 'TERMINADO_ANTICIPADAMENTE';
    if (c.estado === 'CANCELADO') continue;
    if (!terminado) ocupadas.add(c.unidad.id);
    const dibujo = dibujoDeUnidad(c.unidad.tipo, lugar?.orden);
    gente.push({
      clave: `contrato-${c.id}`,
      titulo: c.inquilino.nombre,
      detalle: terminado ? `${c.unidad.nombre}. Ya terminó` : c.unidad.nombre,
      palabras: lugar?.i.direccion,
      dibujo,
      imagen: <Lugar uri={lugar?.u.foto_principal_url} dibujo={dibujo} />,
      onPress: () =>
        lugar && !terminado
          ? irAUnidad(lugar.i.id, lugar.u.id)
          : router.push({ pathname: '/contrato/[id]', params: { id: c.id } }),
    });
  }
  for (const { i, u, orden } of lugares) {
    if (ocupadas.has(u.id)) continue;
    const dibujo = dibujoDeUnidad(u.tipo, orden);
    gente.push({
      clave: `unidad-${u.id}`,
      titulo: u.nombre,
      detalle: i.direccion,
      dibujo,
      imagen: <Lugar uri={u.foto_principal_url} dibujo={dibujo} />,
      onPress: () => irAUnidad(i.id, u.id),
    });
  }
  for (const i of inmuebles) {
    const dibujo = dibujoDeInmueble(i.unidades);
    gente.push({
      clave: `inmueble-${i.id}`,
      titulo: i.direccion,
      detalle: i.ciudad,
      dibujo,
      imagen: <Lugar uri={i.foto_portada_url} dibujo={dibujo} />,
      onPress: () => router.push({ pathname: '/inmueble/[id]', params: { id: i.id } }),
    });
  }

  return (
    <QueHacer
      rol="arrendador"
      gente={gente}
      acciones={queSePueden(ACCIONES, portal).map((a) => ({
        clave: a.clave,
        titulo: a.nombre,
        palabras: a.palabras,
        dibujo: a.dibujo,
        onPress: () => abrir(a),
      }))}
      puertas={MOMENTOS.map((m) => ({
        ...m,
        onPress: () =>
          router.push({ pathname: '/que-hacer/[momento]', params: { momento: m.clave } } as unknown as Href),
      }))}
    />
  );
}
