// De los recibos que se reparten, lo que espera a quien arrienda, del Panel: partes por confirmar y reclamos.
import { useRouter } from 'expo-router';

import type { PanelArrendador } from '../../../api/panel';
import { nombreDelMes } from '../../../panel/presentacion';
import { textoReclamo } from '../../../servicios/reparto';
import { textoServicio } from '../../../servicios/textos';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { Fila } from '../Listas';
import { Grupo } from '../Pantalla';
import { Apoyo, Seccion } from '../Textos';
import { rutaCompartido } from './rutas';

export function PartesPorAtender({
  pendientes,
}: {
  pendientes: Partial<
    Pick<PanelArrendador['pendientes'], 'partes_por_confirmar' | 'reclamos_de_partes'>
  > | undefined;
}) {
  const router = useRouter();
  const partes = pendientes?.partes_por_confirmar;
  const reclamos = pendientes?.reclamos_de_partes;
  const cuantos = (partes?.cantidad ?? 0) + (reclamos?.cantidad ?? 0);
  if (cuantos === 0) return null;
  const faltan = cuantos - (partes?.elementos.length ?? 0) - (reclamos?.elementos.length ?? 0);
  return (
    <Grupo testID="partes-por-atender">
      <Seccion>De los recibos que se reparten</Seccion>
      {reclamos?.elementos.map((r) => (
        <Fila
          key={r.reclamo_id}
          testID={`reclamo-${r.reclamo_id}`}
          dibujo={textoServicio(r.servicio).dibujo}
          titulo={`${r.unidad}: algo no le cuadra ${textoServicio(r.servicio).de}`}
          detalle={`${textoReclamo(r.motivo)}, ${nombreDelMes(r.mes)}`}
          tono="azul"
          onPress={() =>
            router.push(rutaCompartido(r.factura_id, 'reclamo', { reclamoId: r.reclamo_id }))
          }
        />
      ))}
      {partes?.elementos.map((p) => (
        <Fila
          key={p.parte_id}
          testID={`parte-dicha-${p.parte_id}`}
          dibujo={textoServicio(p.servicio).dibujo}
          titulo={`${p.unidad}: su parte ${textoServicio(p.servicio).de}`}
          detalle={`Dice que te dio ${centavosAPesosTexto(p.dicho_centavos)}, ${nombreDelMes(p.mes)}`}
          tono="azul"
          onPress={() =>
            router.push(rutaCompartido(p.factura_id, 'parte', { contratoId: p.contrato_id }))
          }
        />
      ))}
      {faltan > 0 ? <Apoyo>{`Y ${faltan} más.`}</Apoyo> : null}
    </Grupo>
  );
}
