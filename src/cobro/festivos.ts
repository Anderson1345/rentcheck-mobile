// Festivos de Colombia (P1-A2). Función pura, sin dependencias: sirve para saber si un día es hábil para
// contactar a un deudor (Ley 2300 de 2023, ver horario.ts). Reglas (Ley 51 de 1983, "Ley Emiliani"):
// - Fijos: 1 ene, 1 may, 20 jul, 7 ago, 8 dic, 25 dic.
// - Trasladados al lunes siguiente (si ya es lunes se quedan): 6 ene, 19 mar, 29 jun, 15 ago, 12 oct,
//   1 nov, 11 nov.
// - Según la Pascua: Jueves Santo (−3) y Viernes Santo (−2) sin traslado; Ascensión (+39), Corpus Christi
//   (+60) y Sagrado Corazón (+68), cada uno trasladado al lunes siguiente.
// Todo el cálculo es de calendario (UTC, "AAAA-MM-DD"): no depende de la zona del equipo.

const MS_DIA = 24 * 60 * 60 * 1000;

const aTexto = (ms: number): string => new Date(ms).toISOString().slice(0, 10);
const dia = (anio: number, mes: number, numero: number): number => Date.UTC(anio, mes - 1, numero);

/** El mismo día si es lunes; si no, el lunes siguiente. */
function alLunesSiguiente(ms: number): number {
  const diaSemana = new Date(ms).getUTCDay(); // 0 domingo … 6 sábado
  return ms + ((8 - diaSemana) % 7) * MS_DIA;
}

/** Domingo de Pascua (calendario gregoriano) con el algoritmo de Gauss/Meeus, como "AAAA-MM-DD". */
export function fechaDePascua(anio: number): string {
  const a = anio % 19;
  const b = Math.floor(anio / 100);
  const c = anio % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const numero = ((h + l - 7 * m + 114) % 31) + 1;
  return aTexto(dia(anio, mes, numero));
}

/** Los festivos del año, sin repetidos y en orden ("AAAA-MM-DD"). */
export function festivosColombia(anio: number): string[] {
  const pascua = Date.parse(`${fechaDePascua(anio)}T00:00:00Z`);
  const fijos = [dia(anio, 1, 1), dia(anio, 5, 1), dia(anio, 7, 20), dia(anio, 8, 7)].concat(
    dia(anio, 12, 8),
    dia(anio, 12, 25),
  );
  const alLunes = [
    dia(anio, 1, 6),
    dia(anio, 3, 19),
    dia(anio, 6, 29),
    dia(anio, 8, 15),
    dia(anio, 10, 12),
    dia(anio, 11, 1),
    dia(anio, 11, 11),
  ].map(alLunesSiguiente);
  const dePascua = [
    pascua - 3 * MS_DIA,
    pascua - 2 * MS_DIA,
    alLunesSiguiente(pascua + 39 * MS_DIA),
    alLunesSiguiente(pascua + 60 * MS_DIA),
    alLunesSiguiente(pascua + 68 * MS_DIA),
  ];
  return [...new Set([...fijos, ...alLunes, ...dePascua].map(aTexto))].sort();
}

const cache = new Map<number, ReadonlySet<string>>();

/** ¿Ese día ("AAAA-MM-DD") es festivo en Colombia? */
export function esFestivoColombia(fecha: string): boolean {
  const anio = Number(fecha.slice(0, 4));
  let festivos = cache.get(anio);
  if (!festivos) {
    festivos = new Set(festivosColombia(anio));
    cache.set(anio, festivos);
  }
  return festivos.has(fecha);
}
