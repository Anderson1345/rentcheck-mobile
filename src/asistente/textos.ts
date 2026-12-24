// Textos del asistente que dependen de los datos. Puros: se prueban sin montar nada.
import { centavosAPesosTexto } from '../utilidades/dinero';
import { formatearFechaAbreviada, formatearFechaLarga, hoyBogota, horaBogota } from '../utilidades/fechas';
import type { MensajeChat } from './conversacion';
import type {
  BorradorAsistente,
  BorradorDeContrato,
  FilaPreparada,
  FuentePreparada,
  OpcionUnidad,
} from './respuesta';

/** "2026-12-12T15:30:00Z" → "10:30 a. m." (hora de Bogotá). */
function hora12(instante: string): string {
  const [hora, minutos] = horaBogota(instante).split(':');
  const h = Number(hora);
  return `${h % 12 === 0 ? 12 : h % 12}:${minutos} ${h < 12 ? 'a. m.' : 'p. m.'}`;
}

/** Cuándo leyó los datos el servidor; con la fecha si ya no es de hoy (la conversación puede seguir abierta). */
export function textoConsultado(instante: string, ahora: Date): string {
  const dia = hoyBogota(new Date(instante));
  const hora = `a las ${hora12(instante)}`;
  return dia === hoyBogota(ahora)
    ? `Consultado ${hora}`
    : `Consultado el ${formatearFechaAbreviada(dia)}, ${hora}`;
}

/** El valor de una fila tal como llega: el texto del servidor o los centavos en pesos. */
export function valorDeFila(fila: FilaPreparada): string | null {
  if (fila.valor_texto) return fila.valor_texto;
  return fila.valor_centavos === undefined ? null : centavosAPesosTexto(fila.valor_centavos);
}

/**
 * El tono en palabras, para que nunca dependa solo del color. No repite lo que la fila ya dice («3 días de
 * mora», «Vencido»). «Al día» se marca con un ✓ y al lector de pantalla se le dice.
 */
export function textoDeTono({ tono, etiqueta, detalle }: FilaPreparada): string | null {
  if (tono === 'NEUTRO') return null;
  if (tono === 'ATENCION') return 'Atención';
  if (tono === 'BIEN') return 'Bien';
  return /mora|venc/i.test(`${etiqueta} ${detalle ?? ''}`) ? null : 'Vencido';
}

/** "Ley 820 de 2003, artículo 20". */
export function nombreDeFuente({ norma, articulo }: FuentePreparada): string {
  if (articulo === '') return norma;
  return `${norma}, ${/^art/i.test(articulo) ? articulo : `artículo ${articulo}`}`;
}

interface DatoDeBorrador {
  nombre: string;
  valor: string;
  detalle?: string;
}

/** Los datos que sí trae el borrador de contrato, con el nombre que tienen en el formulario. */
export function datosDelContrato(
  { datos, primer_cobro: cobro }: BorradorDeContrato,
  elegida: OpcionUnidad | null,
): DatoDeBorrador[] {
  const unidad = elegida?.unidad ?? datos.unidad;
  const direccion = elegida?.direccion ?? datos.direccion;
  const { fecha_inicio: inicio, fecha_fin: fin, duracion_meses: meses } = datos;
  const duracion = meses === null ? undefined : meses === 1 ? '1 mes' : `${meses} meses`;
  const fechas =
    inicio && fin
      ? `${formatearFechaLarga(inicio)} a ${formatearFechaLarga(fin)}`
      : inicio
        ? `Desde el ${formatearFechaLarga(inicio)}`
        : fin
          ? `Hasta el ${formatearFechaLarga(fin)}`
          : null;
  const filas: { nombre: string; valor: string | null; detalle?: string }[] = [
    { nombre: 'Unidad', valor: unidad, detalle: direccion || undefined },
    { nombre: 'Inquilino', valor: datos.inquilino_nombre },
    {
      nombre: 'Arriendo',
      valor: datos.canon_centavos === null ? null : `${centavosAPesosTexto(datos.canon_centavos)} al mes`,
    },
    { nombre: 'Fechas', valor: fechas ?? duracion ?? null, detalle: fechas ? duracion : undefined },
    { nombre: 'Día de pago', valor: datos.dia_pago === null ? null : `El ${datos.dia_pago} de cada mes` },
    { nombre: 'Cómo te paga', valor: datos.forma_pago },
    {
      nombre: 'Primer cobro',
      valor: cobro ? centavosAPesosTexto(cobro.monto_centavos) : null,
      detalle: cobro ? `Hasta el ${formatearFechaLarga(cobro.fecha_limite)}` : undefined,
    },
  ];
  return filas.filter((fila): fila is DatoDeBorrador => fila.valor !== null);
}

const NOMBRE_FALTANTE: Record<string, string> = {
  UNIDAD: 'la unidad',
  INQUILINO_NOMBRE: 'el nombre del inquilino',
  CANON: 'el arriendo',
  DIA_PAGO: 'el día de pago',
  FORMA_PAGO: 'cómo te paga',
  FECHA_INICIO: 'la fecha de inicio',
  FECHA_FIN: 'la fecha de fin',
  INQUILINO_CEDULA: 'la cédula del inquilino',
  INQUILINO_TELEFONO: 'el teléfono del inquilino',
  DATOS_RECAUDO: 'a dónde te consigna',
};

/** "En el formulario completas: la cédula del inquilino y el teléfono del inquilino." */
export function textoDeFaltantes({ faltantes }: BorradorDeContrato, unidadElegida: boolean): string | null {
  const nombres = faltantes
    .filter((codigo) => codigo !== 'UNIDAD' || !unidadElegida)
    .flatMap((codigo) => NOMBRE_FALTANTE[codigo] ?? []);
  if (nombres.length === 0) return null;
  const ultimo = nombres[nombres.length - 1];
  const lista = nombres.length === 1 ? ultimo : `${nombres.slice(0, -1).join(', ')} y ${ultimo}`;
  return `Falta: ${lista}. Lo completas en el formulario.`;
}

/**
 * ¿Hay que mostrar primero las líneas de emergencia? Manda lo que dice el servidor en `emergencia`; reconocer la
 * frase es solo el respaldo para una respuesta que no traiga ese campo.
 */
export function esEmergencia({
  emergencia,
  borrador,
  texto,
}: Pick<MensajeChat, 'emergencia' | 'borrador' | 'texto'>): boolean {
  if (borrador?.tipo === 'ARREGLO' && borrador.emergencia) return true;
  return emergencia ?? /llama primero al 123/i.test(texto);
}

/** El servidor pide llamar primero a emergencias: esa línea nunca se oculta. */
const EMERGENCIA = /llama primero al 123|peligro/i;
const IMPORTANTE = /^no (pude|encontré|sé)|coinciden/i;

/**
 * El texto del servidor repite los datos del borrador, que ya se ven. Queda su primera línea, lo que pregunta,
 * lo que no pudo resolver y los avisos que la ficha no muestre; `hayMas` dice si se dejó algo por fuera.
 */
export function resumenDeTexto(
  texto: string,
  borrador: BorradorAsistente,
): { resumen: string; hayMas: boolean } {
  const lineas = texto.split('\n').filter((linea) => linea.trim() !== '');
  const primera = lineas.findIndex((linea) => !EMERGENCIA.test(linea));
  const avisos = borrador.tipo === 'CONTRATO' ? borrador.avisos.map((a) => a.mensaje) : [];
  const opciones =
    borrador.tipo === 'CONTRATO'
      ? borrador.opciones_unidad.length
      : borrador.tipo === 'ARREGLO'
        ? borrador.opciones_contrato.length
        : 0;
  const visibles = lineas.flatMap((linea, i) => {
    if (i === primera || EMERGENCIA.test(linea)) return [linea];
    if (/^ojo:/i.test(linea.trim())) return avisos.some((a) => linea.includes(a)) ? [] : [linea];
    // Las opciones de la pregunta se tocan justo debajo: no se repiten escritas.
    if (linea.includes('?')) {
      return [opciones > 0 ? linea.slice(0, linea.lastIndexOf('?') + 1) : linea];
    }
    return IMPORTANTE.test(linea.trim()) ? [linea] : [];
  });
  return { resumen: visibles.join('\n'), hayMas: visibles.join('\n') !== lineas.join('\n') };
}
