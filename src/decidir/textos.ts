// Los contratos por decidir, en palabras. La fecha límite, la nota y la base legal son del servidor; la app no
// recomienda nada ni califica a nadie.
import type { ContratoPorDecidir } from '../api/decidir';
import type { NombreDibujo } from '../componentes/v6/dibujos';
import type { ClaseVentana } from '../componentes/v6/Escena';
import { mesYAnio, plural } from '../panel/presentacion';
import { centavosAPesosTexto } from '../utilidades/dinero';
import { formatearFechaLarga } from '../utilidades/fechas';

type Pagos = ContratoPorDecidir['pagos'];

const meses = (n: number) => `${n} ${plural(n, 'mes', 'meses')}`;

/** Lo más urgente primero, en una línea. Lo que está por confirmar nunca se cuenta como pagado. */
export function comoHaPagado(p: Pagos): { texto: string; tono: 'rojo' | 'azul' | 'verde' | undefined } {
  if (p.debe > 0) return { texto: `Debe ${meses(p.debe)}`, tono: 'rojo' };
  if (p.por_confirmar > 0) {
    return { texto: `${meses(p.por_confirmar)} por confirmar`, tono: 'azul' };
  }
  if ((p.en_acuerdo ?? 0) > 0) return { texto: 'Paga en un acuerdo y va al día', tono: undefined };
  if (p.tarde > 0) return { texto: `Está al día. Pagó tarde ${meses(p.tarde)}`, tono: undefined };
  if (p.a_tiempo > 0) return { texto: 'Ha pagado a tiempo', tono: 'verde' };
  return { texto: 'Todavía no se le ha vencido ningún mes', tono: undefined };
}

const COMO: Record<
  NonNullable<ContratoPorDecidir['ultimos_12_meses']>[number]['como'],
  { clase: ClaseVentana; texto: string }
> = {
  A_TIEMPO: { clase: 'pago', texto: 'pagó a tiempo' },
  TARDE: { clase: 'pago', texto: 'pagó tarde' },
  EN_PARTE: { clase: 'debe', texto: 'pagó una parte' },
  SIN_PAGAR: { clase: 'debe', texto: 'sin pagar' },
  POR_CONFIRMAR: { clase: 'revision', texto: 'por confirmar' },
  NO_HA_VENCIDO: { clase: 'futuro', texto: 'no se ha vencido' },
  EN_ACUERDO: { clase: 'futuro', texto: 'se paga en un acuerdo' },
};

/** Los últimos meses como ventanas, del más viejo al de hoy. Un servidor anterior no los manda. */
export const ventanasDePago = (c: Pick<ContratoPorDecidir, 'ultimos_12_meses'>) =>
  (c.ultimos_12_meses ?? []).map(({ mes, como }) => {
    const { clase, texto } = COMO[como] ?? { clase: 'futuro' as const, texto: 'por verificar' };
    return { clave: mes, clase, etiqueta: `${mesYAnio(mes)}: ${texto}` };
  });

export function datosDePago(p: Pagos): { nombre: string; valor: string }[] {
  return [
    { nombre: 'A tiempo', valor: meses(p.a_tiempo) },
    ...(p.tarde > 0 ? [{ nombre: 'Tarde', valor: meses(p.tarde) }] : []),
    ...(p.por_confirmar > 0 ? [{ nombre: 'Por confirmar', valor: meses(p.por_confirmar) }] : []),
    ...((p.en_acuerdo ?? 0) > 0 ? [{ nombre: 'En acuerdo', valor: meses(p.en_acuerdo ?? 0) }] : []),
    {
      nombre: 'Debe',
      valor: p.debe > 0 ? `${meses(p.debe)}, ${centavosAPesosTexto(p.deuda_centavos)}` : 'Nada',
    },
  ];
}

/** Hasta cuándo; sin fecha (local y parqueadero), la frase del servidor. */
export const hastaCuando = (c: ContratoPorDecidir): string =>
  c.fecha_limite === null
    ? c.nota
    : c.limite_vencido
      ? `La fecha para avisar era el ${formatearFechaLarga(c.fecha_limite)}`
      : `Decide a más tardar el ${formatearFechaLarga(c.fecha_limite)}`;

export const dibujoDelContrato = ({ tipo_plantilla }: ContratoPorDecidir): NombreDibujo =>
  tipo_plantilla === 'LOCAL_COMERCIAL'
    ? 'local'
    : tipo_plantilla === 'PARQUEADERO'
      ? 'parqueadero'
      : 'portal';

/** Cómo quedaría con el aumento, o por qué todavía no. `sePuede` en `false`: no hay nada que hacer allá. */
export function textoAumento(c: ContratoPorDecidir): { detalle: string; sePuede: boolean } {
  if (c.aumento) {
    const nuevo = `Quedaría en ${centavosAPesosTexto(c.aumento.canon_nuevo_centavos)} al mes`;
    return {
      detalle: c.aumento.supera_tope_legal ? `${nuevo}. Pasa el tope que tiene este lugar` : nuevo,
      sePuede: true,
    };
  }
  switch (c.sin_aumento_por) {
    case 'INCREMENTO_ANTES_DE_12_MESES':
      return { detalle: 'Todavía no se cumplen 12 meses con este valor', sePuede: false };
    case 'IPC_NO_CONFIGURADO':
      return { detalle: 'Falta el IPC del año. Puedes escribir tú el porcentaje', sePuede: true };
    default:
      return { detalle: 'Mira si ya se puede', sePuede: true };
  }
}

/** «ley820-art22-num1-6-…» → «Ley 820 de 2003, artículo 22, numerales 1 a 6». Lo que no se entienda no se muestra. */
export function textoBaseLegal(id: string): string | null {
  const partes = /^ley820-art(\d+)(?:-num(\d+)(?:-(\d+))?)?(?:-|$)/.exec(id);
  if (!partes) return null;
  const [, articulo, desde, hasta] = partes;
  const numeral = !desde ? '' : hasta ? `, numerales ${desde} a ${hasta}` : `, numeral ${desde}`;
  return `Ley 820 de 2003, artículo ${articulo}${numeral}`;
}
