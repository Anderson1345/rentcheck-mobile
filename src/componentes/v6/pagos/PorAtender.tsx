// Lo que alguien dijo de un pago, de un recibo que se reparte o de un servicio y espera respuesta, del Panel. Va en
// franjas: es lo que espera y no es lo primero. Un desacuerdo no señala a nadie.
import { type Href, useRouter } from 'expo-router';

import type { PanelArrendador } from '../../../api/panel';
import { nombreDelMes } from '../../../panel/presentacion';
import { textoReclamo } from '../../../servicios/reparto';
import { textoServicio } from '../../../servicios/textos';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import type { NombreDibujo } from '../dibujos';
import { Grupo } from '../Pantalla';
import { rutaCompartido } from '../reparto/rutas';
import { rutaArriendo } from '../servicios/ConArriendo';
import { Apoyo } from '../Textos';
import { Tira } from '../Tira';
import { VerMas } from '../VerMas';

/** Con más franjas que estas, las demás quedan detrás de «Ver los otros N». */
export const FRANJAS_A_LA_VISTA = 3;

interface Franja {
  testID: string;
  dibujo: NombreDibujo;
  titulo: string;
  dato: string;
  destino: Href;
}

type Pendientes = PanelArrendador['pendientes'];

export function franjasPorAtender(pendientes: Partial<Pendientes> | undefined): {
  franjas: Franja[];
  /** Los que el servidor cuenta pero no manda en la lista. */
  sinLista: number;
} {
  const {
    desacuerdos_abiertos: desacuerdos,
    reclamos_de_partes: reclamos,
    partes_por_confirmar: partes,
    servicios_por_confirmar: servicios,
  } = pendientes ?? {};
  const franjas: Franja[] = [
    ...(desacuerdos?.elementos ?? []).map((d) => ({
      testID: `desacuerdo-${d.desacuerdo_id}`,
      dibujo: 'balanza' as const,
      titulo: `${d.unidad}: no coinciden en ${d.pago_id ? 'un pago' : 'el saldo de antes'}`,
      dato: `Falta aclararlo desde el ${formatearFechaLarga(d.abierto_en)}`,
      destino: (d.pago_id
        ? { pathname: '/pago/[id]', params: { id: d.pago_id } }
        : { pathname: '/contrato/[id]/saldo', params: { id: d.contrato_id } }) as unknown as Href,
    })),
    ...(reclamos?.elementos ?? []).map((r) => ({
      testID: `reclamo-${r.reclamo_id}`,
      dibujo: textoServicio(r.servicio).dibujo,
      titulo: `${r.unidad}: algo no le cuadra ${textoServicio(r.servicio).de}`,
      dato: `${textoReclamo(r.motivo)}, ${nombreDelMes(r.mes)}`,
      destino: rutaCompartido(r.factura_id, 'reclamo', { reclamoId: r.reclamo_id }),
    })),
    ...(partes?.elementos ?? []).map((p) => ({
      testID: `parte-dicha-${p.parte_id}`,
      dibujo: textoServicio(p.servicio).dibujo,
      titulo: `${p.unidad}: su parte ${textoServicio(p.servicio).de}`,
      dato: `Dice que te dio ${centavosAPesosTexto(p.dicho_centavos)}, ${nombreDelMes(p.mes)}`,
      destino: rutaCompartido(p.factura_id, 'parte', { contratoId: p.contrato_id }),
    })),
    ...(servicios?.elementos ?? []).map((s) => ({
      testID: `confirmar-servicio-${s.factura_id}`,
      dibujo: textoServicio(s.servicio).dibujo,
      titulo: `${s.unidad}: ${textoServicio(s.servicio).con} de ${nombreDelMes(s.mes)}`,
      dato: `Dicen que ya pagaron ${centavosAPesosTexto(s.valor_centavos)}`,
      destino: rutaArriendo({ rol: 'arrendador', contratoId: s.contrato_id }, 'servicio', {
        servicio: s.servicio,
        mes: s.mes,
      }),
    })),
  ];
  const cuantos = [desacuerdos, reclamos, partes, servicios].reduce(
    (n, x) => n + (x?.cantidad ?? 0),
    0,
  );
  return { franjas, sinLista: Math.max(0, cuantos - franjas.length) };
}

export function PorAtender({ pendientes }: { pendientes: Partial<Pendientes> | undefined }) {
  const router = useRouter();
  const { franjas, sinLista } = franjasPorAtender(pendientes);
  if (franjas.length === 0) return null;
  const franja = ({ destino, ...f }: Franja) => (
    <Tira key={f.testID} {...f} fondo="azulSuave" onPress={() => router.push(destino)} />
  );
  const resto = franjas.slice(FRANJAS_A_LA_VISTA);
  return (
    <Grupo testID="por-atender">
      {franjas.slice(0, FRANJAS_A_LA_VISTA).map(franja)}
      {resto.length > 0 ? (
        <VerMas
          testID="ver-mas-por-atender"
          titulo={`Ver ${resto.length === 1 ? 'el otro' : `los otros ${resto.length}`}`}
        >
          <Grupo>{resto.map(franja)}</Grupo>
        </VerMas>
      ) : null}
      {sinLista > 0 ? <Apoyo>{`Y ${sinLista} más.`}</Apoyo> : null}
    </Grupo>
  );
}
