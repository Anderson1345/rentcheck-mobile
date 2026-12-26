// Cómo se dice un acuerdo de pago. Los valores, las fechas y los estados son del servidor.
import type {
  Acuerdo,
  AcuerdosDelContrato,
  Cubre,
  CuotaEscrita,
  DeudaPorCubrir,
} from '../api/acuerdos';
import type { CuotaConEstado } from '../api/contratos';
import type { RolDePago } from '../api/pagos';
import type { Escalon } from '../componentes/v6/EscaleraDeCuotas';
import { diaYMes } from '../componentes/v6/inquilino/formato';
import { sumarMeses } from '../contratos/fechasContrato';
import { conMayuscula, enumerar, mesCorto, mesDelPeriodo } from '../pagos/presentacion';
import { diaDePeriodo } from '../pagos/reglas';
import { centavosAPesosTexto } from '../utilidades/dinero';
import { diaDeNegocio, diasEntre } from '../utilidades/fechas';

type Cubierto = Pick<DeudaPorCubrir, 'concepto' | 'periodo' | 'cobro_arreglo_id'>;

/** Única entre lo que se puede cubrir. */
export const claveDeDeuda = (d: Cubierto) =>
  d.concepto === 'CANON'
    ? `MES-${d.periodo ? diaDePeriodo(d.periodo) : ''}`
    : d.concepto === 'ARREGLO'
      ? `COBRO-${d.cobro_arreglo_id}`
      : 'SALDO';

export const nombreDeDeuda = (d: Cubierto, anioDeHoy?: string) => {
  if (d.concepto === 'SALDO_ANTERIOR') return 'Saldo de antes';
  if (d.concepto === 'ARREGLO') return 'Un arreglo';
  if (!d.periodo) return 'Un mes';
  const anio = d.periodo.slice(0, 4);
  return `${conMayuscula(mesDelPeriodo(d.periodo))}${anioDeHoy && anio !== anioDeHoy ? ` de ${anio}` : ''}`;
};

export const aCubre = (d: Cubierto): Cubre => ({
  concepto: d.concepto,
  ...(d.concepto === 'CANON' && d.periodo ? { periodo: diaDePeriodo(d.periodo) } : {}),
  ...(d.concepto === 'ARREGLO' && d.cobro_arreglo_id
    ? { cobro_arreglo_id: d.cobro_arreglo_id }
    : {}),
});

/** Con más que estos, se dice cuántos son. */
const NOMBRADOS = 4;

/** «De octubre, noviembre y el saldo de antes». */
export function deQueEs(cubiertos: readonly Cubierto[]): string {
  const meses = cubiertos.filter((c) => c.concepto === 'CANON' && c.periodo);
  const arreglos = cubiertos.filter((c) => c.concepto === 'ARREGLO').length;
  return `De ${enumerar([
    ...(meses.length > NOMBRADOS
      ? [`${meses.length} meses`]
      : meses.map((m) => mesDelPeriodo(m.periodo ?? ''))),
    ...(cubiertos.some((c) => c.concepto === 'SALDO_ANTERIOR') ? ['el saldo de antes'] : []),
    ...(arreglos > 0 ? [arreglos === 1 ? 'un arreglo' : `${arreglos} arreglos`] : []),
  ])}`;
}

export const acuerdoPropio = (a: Pick<Acuerdo, 'propuesto_por'>, rol: RolDePago) =>
  (a.propuesto_por === 'ARRENDADOR') === (rol === 'arrendador');

/** El que se muestra si no se pide uno: el que espera respuesta, el vigente o el último. */
export const elQueManda = (datos: AcuerdosDelContrato): Acuerdo | null =>
  datos.acuerdos.find((a) => a.estado === 'PROPUESTO') ??
  datos.acuerdos.find((a) => a.estado === 'VIGENTE') ??
  datos.acuerdos[0] ??
  null;

/** La cuota vencida del acuerdo vigente, para cobrar esa y no el total. */
export function cuotaDeAcuerdo(datos: AcuerdosDelContrato | undefined) {
  const vigente = datos?.acuerdos.find((a) => a.estado === 'VIGENTE' && a.con_cuota_vencida);
  const cuota = vigente?.cuotas.find((c) => c.id === vigente.cuota_que_toca);
  return cuota
    ? {
        cuota_id: cuota.id,
        numero: cuota.numero,
        falta_centavos: cuota.pendiente_centavos,
        vence: cuota.vence,
      }
    : null;
}

const ESTADO: Record<Acuerdo['estado'], string> = {
  PROPUESTO: 'Sin responder',
  VIGENTE: 'Vigente',
  CUMPLIDO: 'Ya se pagó completo',
  NO_ACEPTADO: 'No se aceptó',
  RETIRADO: 'Se retiró',
  REEMPLAZADO: 'Lo cambió otro acuerdo',
  TERMINADO: 'Se terminó antes',
};
export const textoEstado = (a: Pick<Acuerdo, 'estado'>) => ESTADO[a.estado] ?? 'Por verificar';

export const textoCuotas = (n: number) => `${n} ${n === 1 ? 'cuota' : 'cuotas'}`;

interface CuotaDicha {
  numero: number;
  valor_centavos: number;
  vence: string;
  estado?: CuotaConEstado['estado'];
}

export const escalones = (cuotas: readonly CuotaDicha[]): Escalon[] =>
  cuotas.map((c) => ({
    clave: String(c.numero),
    etiqueta: mesCorto(c.vence),
    descripcion: `Cuota ${c.numero}, ${centavosAPesosTexto(c.valor_centavos)}, el ${diaYMes(c.vence)}`,
    ...(c.estado ? { estado: c.estado } : {}),
  }));

/** Todas valen lo mismo, salvo quizás la última, que ajusta los pesos. */
export function valorDeCuotas(cuotas: readonly CuotaDicha[]): {
  valor: number;
  /** Lo que hay que decir si no son todas iguales. */
  salvo: string | null;
} {
  const valor = cuotas[0]?.valor_centavos ?? 0;
  const distintas = cuotas.filter((c) => c.valor_centavos !== valor);
  if (distintas.length === 0) return { valor, salvo: null };
  const ultima = cuotas[cuotas.length - 1];
  return distintas.length === 1 && distintas[0] === ultima
    ? { valor, salvo: `La última, de ${centavosAPesosTexto(ultima.valor_centavos)}` }
    : { valor, salvo: 'No todas valen lo mismo' };
}

/** Cómo va una cuota, en palabras. */
export function comoVaLaCuota(
  c: CuotaConEstado,
  hoy: string,
): { texto: string; tono: 'verde' | 'rojo' | 'azul' | 'apoyo' } {
  const vence = diaYMes(c.vence);
  const van =
    c.pagado_centavos > 0 && c.pendiente_centavos > 0
      ? `Van ${centavosAPesosTexto(c.pagado_centavos)}. `
      : '';
  switch (c.estado) {
    case 'PAGADO':
      return { texto: 'Pagada', tono: 'verde' };
    case 'EN_REVISION':
      return { texto: `${van}Hay un pago por revisar`, tono: 'azul' };
    case 'VENCIDO':
      return { texto: `${van}Se venció el ${vence}`, tono: 'rojo' };
    default: {
      const dias = diasEntre(hoy, diaDeNegocio(c.vence));
      const cuando =
        dias === 0
          ? 'Vence hoy'
          : dias === 1
            ? 'Vence mañana'
            : dias > 1 && dias <= 7
              ? `Vence en ${dias} días`
              : `Vence el ${vence}`;
      return { texto: `${van}${cuando}`, tono: 'apoyo' };
    }
  }
}

/** Si las cuotas de un acuerdo son iguales y una por mes, cuántas y desde cuándo; si no, `null`. */
export function comoIguales(
  cuotas: readonly CuotaDicha[],
): { cantidad: number; primera: string } | null {
  if (cuotas.length < 2) return null;
  const primera = diaDeNegocio(cuotas[0].vence);
  const base = cuotas[0].valor_centavos;
  const parejas = cuotas.every(
    (c, i) =>
      diaDeNegocio(c.vence) === sumarMeses(primera, i) &&
      (c.valor_centavos === base || i === cuotas.length - 1),
  );
  return parejas ? { cantidad: cuotas.length, primera } : null;
}

/** Las cuotas de las que parte otra propuesta: de un acuerdo que ya va, solo lo que falta; ninguna con fecha pasada. */
export function cuotasPorPagar(
  a: Pick<Acuerdo, 'estado' | 'cuotas'>,
  hoy: string,
): CuotaDicha[] {
  const faltan =
    a.estado === 'VIGENTE'
      ? a.cuotas
          .filter((c) => c.pendiente_centavos > 0)
          .map((c) => ({ numero: c.numero, valor_centavos: c.pendiente_centavos, vence: c.vence }))
      : a.cuotas;
  return faltan.some((c) => diaDeNegocio(c.vence) < hoy)
    ? faltan.map((c, i) => ({ ...c, vence: sumarMeses(hoy, i + 1) }))
    : faltan;
}

export const aEscritas = (cuotas: readonly CuotaDicha[]): CuotaEscrita[] =>
  cuotas.map((c) => ({ valor_centavos: c.valor_centavos, vence: diaDeNegocio(c.vence) }));
