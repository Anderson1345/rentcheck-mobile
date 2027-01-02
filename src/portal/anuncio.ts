// Un anuncio en palabras. Lo que nadie ha respondido (null) no se dice: nunca se muestra como «No».
import type { AlMes, AnuncioPublico, HistoriaDelLugar, RenglonAlMes } from '../api/portal';
import type { components } from '../api/tipos.gen';
import type { NombreDibujo } from '../componentes/v6/dibujos';
import { conMayuscula, mesDelPeriodo } from '../pagos/presentacion';
import { plural } from '../panel/presentacion';
import { centavosAPesosTexto } from '../utilidades/dinero';
import { compararFechas, diasEntre, formatearFechaLarga } from '../utilidades/fechas';
import { textoConcepto, textoOrigen } from './textos';

type Esquemas = components['schemas'];

/** 54 → «54 m²»; 54.5 → «54,5 m²». */
export const textoArea = (metros: number): string => `${String(metros).replace('.', ',')} m²`;
const habitaciones = (n: number) => `${n} ${plural(n, 'habitación', 'habitaciones')}`;

/** «Libre ya» o «Libre el 1 de enero». El año se dice si falta tanto que se podría confundir. */
export function textoLibre(libreDesde: string | null, hoy: string): string {
  if (libreDesde === null || compararFechas(libreDesde, hoy) <= 0) return 'Libre ya';
  const larga = formatearFechaLarga(libreDesde);
  return `Libre el ${diasEntre(hoy, libreDesde) > 300 ? larga : larga.replace(/ de \d{4}$/, '')}`;
}

export const dondeQueda = (a: Pick<AnuncioPublico, 'barrio' | 'localidad' | 'ciudad'>, { conCiudad = false } = {}): string => {
  const partes = [a.barrio, a.localidad].filter((p): p is string => Boolean(p));
  const unicas = [...new Set(partes)];
  return [...unicas, ...(conCiudad || unicas.length === 0 ? [a.ciudad] : [])].join(', ');
};

/** El renglón de la lista: «42 m², 1 habitación, libre ya». */
export const resumenDelLugar = (a: AnuncioPublico, hoy: string): string => {
  const partes = [
    a.metros_cuadrados !== null ? textoArea(a.metros_cuadrados) : null,
    a.numero_habitaciones !== null && a.numero_habitaciones > 0 ? habitaciones(a.numero_habitaciones) : null,
    textoLibre(a.libre_desde, hoy),
  ].filter((p): p is string => p !== null);
  return partes.map((p, i) => (i === 0 ? p : p.replace(/^Libre/, 'libre'))).join(', ');
};

const DIAS_NUEVO = 7;
/** Lo que dice la foto en la lista. Solo si el servidor lo manda. */
export function letreroDe(a: AnuncioPublico, hoy: string): string | null {
  if (a.con_historia === true) return 'Con historia';
  if (!a.publicado_en) return null;
  const dias = diasEntre(a.publicado_en, hoy);
  return dias >= 0 && dias < DIAS_NUEVO ? 'Nuevo aquí' : null;
}

/** Lo que manda el servidor cuando el nombre no se puede mostrar. */
const SIN_NOMBRE = 'Quien arrienda';
/** El primer nombre de quien publicó; null si no se puede mostrar. */
export const nombreDeQuienArrienda = (arrienda: string): string | null => (arrienda === SIN_NOMBRE ? null : arrienda);

/** Cada valor dice de dónde sale (R34). Lo que ya va en el arriendo no es un estimado. */
export function renglonesDe(alMes: AlMes, arrienda: string) {
  return alMes.renglones.map((r: RenglonAlMes) => ({
    clave: r.concepto,
    nombre: textoConcepto(r.concepto),
    deDonde: textoOrigen(r.incluido ? 'DECLARADO' : r.origen, nombreDeQuienArrienda(arrienda) ?? 'quien arrienda'),
    valor: r.incluido ? 'Va en el arriendo' : r.valor_centavos === 0 ? 'No hay' : centavosAPesosTexto(r.valor_centavos),
  }));
}

/** ¿El total ya trae todo lo que se paga? Con la ficha a medias, «con todo» no sería cierto. */
export function sumaTodo({ tipo, al_mes: { renglones } }: Pick<AnuncioPublico, 'tipo' | 'al_mes'>): boolean {
  const hay = (concepto: string) => renglones.some((r) => r.concepto === concepto);
  return hay('ADMINISTRACION') && (tipo === 'PARQUEADERO' || hay('SERVICIOS'));
}

export interface Medida {
  dibujo: NombreDibujo;
  valor: string;
  nombre: string;
}
export const medidasDe = (a: AnuncioPublico): Medida[] => [
  ...(a.metros_cuadrados !== null
    ? [{ dibujo: 'regla' as const, valor: textoArea(a.metros_cuadrados), nombre: 'Área' }]
    : []),
  ...(a.numero_habitaciones !== null
    ? [{ dibujo: 'cama' as const, valor: String(a.numero_habitaciones), nombre: plural(a.numero_habitaciones, 'Habitación', 'Habitaciones') }]
    : []),
  ...(a.numero_banos !== null
    ? [{ dibujo: 'tina' as const, valor: String(a.numero_banos), nombre: plural(a.numero_banos, 'Baño', 'Baños') }]
    : []),
];

export interface Rasgo {
  texto: string;
  /** Lo tiene, o no. */
  si: boolean;
}
const PARQUEADERO: Record<Esquemas['Parqueadero'], Rasgo> = {
  INCLUIDO: { texto: 'Parqueadero incluido', si: true },
  APARTE: { texto: 'Parqueadero, se paga aparte', si: true },
  NO_TIENE: { texto: 'Sin parqueadero', si: false },
};
const textoPiso = (piso: number) => (piso < 0 ? `sótano ${-piso}` : `piso ${piso}`);

export function rasgosDe(a: AnuncioPublico): Rasgo[] {
  const rasgos: Rasgo[] = [];
  const poner = (valor: boolean | null, si: string, no: string) => {
    if (valor !== null) rasgos.push({ texto: valor ? si : no, si: valor });
  };
  poner(a.acepta_mascotas, 'Acepta mascotas', 'No acepta mascotas');
  poner(a.amoblado, 'Amoblado', 'Sin amoblar');
  if (a.parqueadero !== null && a.parqueadero in PARQUEADERO) rasgos.push(PARQUEADERO[a.parqueadero]);
  const piso = a.piso === null ? null : textoPiso(a.piso);
  if (a.ascensor !== null) {
    rasgos.push({ texto: `${a.ascensor ? 'Con' : 'Sin'} ascensor${piso ? `, ${piso}` : ''}`, si: a.ascensor });
  } else if (piso) rasgos.push({ texto: conMayuscula(piso), si: true });
  return rasgos;
}

const RESPALDO: Record<Esquemas['RespaldoPedido'], string> = {
  CODEUDOR: 'pide codeudor.',
  POLIZA: 'pide póliza de arrendamiento.',
  NINGUNO: 'no pide codeudor ni póliza.',
};
export const textoRespaldo = (r: AnuncioPublico['respaldo_pedido']): string | null =>
  r !== null && Object.prototype.hasOwnProperty.call(RESPALDO, r) ? RESPALDO[r] : null;

// ---- La historia del lugar ----

const ARREGLO: Record<Esquemas['TemaDeArreglo'], { titulo: string; dibujo: NombreDibujo }> = {
  AGUA: { titulo: 'Un arreglo del agua', dibujo: 'grifo' },
  LUZ: { titulo: 'Un arreglo de la luz', dibujo: 'bombillo' },
  GAS: { titulo: 'Un arreglo del gas', dibujo: 'calentador' },
  HUMEDAD: { titulo: 'Un arreglo de humedad', dibujo: 'gota' },
  PUERTAS: { titulo: 'Un arreglo de puertas o ventanas', dibujo: 'puerta' },
  PINTURA: { titulo: 'Un arreglo de pintura', dibujo: 'rodillo' },
  ELECTRODOMESTICOS: { titulo: 'Un arreglo de electrodomésticos', dibujo: 'cocina' },
  OTRO: { titulo: 'Un arreglo', dibujo: 'herramientas' },
};
const delArreglo = (tema: string) =>
  Object.prototype.hasOwnProperty.call(ARREGLO, tema) ? ARREGLO[tema as Esquemas['TemaDeArreglo']] : ARREGLO.OTRO;

export interface EntradaDelLugar {
  clave: string;
  dibujo: NombreDibujo;
  cuando: string;
  titulo: string;
  detalle?: string;
}
const cuandoFue = (mes: string | null) =>
  mes === null ? 'No se sabe cuándo' : `${conMayuscula(mesDelPeriodo(`${mes}-01`))} de ${mes.slice(0, 4)}`;

/** Arriendos y arreglos juntos, lo último primero; lo que no tiene fecha, al final. No dice cuál fue el primero: solo se sabe
 *  de lo que pasó en RentCheck. */
export function entradasDelLugar({ arriendos, arreglos }: HistoriaDelLugar): EntradaDelLugar[] {
  return [
    ...arriendos.map((a) => ({
      mes: a.mes as string | null,
      dibujo: (a.con_paz_y_salvo === true ? 'medalla' : 'bandera') as NombreDibujo,
      titulo: 'Terminó un arriendo',
      detalle: `Duró ${a.meses <= 1 ? 'cerca de un mes' : `${a.meses} meses`}${a.con_paz_y_salvo === true ? '. Terminó con paz y salvo' : ''}`,
    })),
    ...arreglos.map((a) => ({
      mes: a.mes,
      ...delArreglo(a.tema),
      detalle:
        a.dias === null ? undefined : a.dias === 0 ? 'Se resolvió el mismo día' : `Se resolvió en ${a.dias} ${plural(a.dias, 'día', 'días')}`,
    })),
  ]
    .sort((a, b) => (b.mes ?? '').localeCompare(a.mes ?? ''))
    .map(({ mes, ...lo }, i) => ({ clave: String(i), cuando: cuandoFue(mes), ...lo }));
}

/** Lo que RentCheck sabe de quien arrienda. Lo que no se sabe no se dice. */
export function loQueSeSabe(q: HistoriaDelLugar['quien_arrienda']): string[] {
  const dias = q.dias_promedio_en_resolver;
  const paz = q.arriendos_con_paz_y_salvo;
  return [
    q.correo_comprobado ? 'Correo comprobado' : null,
    dias === null
      ? null
      : dias === 0
        ? 'Resuelve los arreglos el mismo día, en promedio'
        : `Resuelve los arreglos en ${dias} ${plural(dias, 'día', 'días')}, en promedio`,
    paz ? `${paz} ${plural(paz, 'arriendo terminado', 'arriendos terminados')} con paz y salvo` : null,
  ].filter((t): t is string => t !== null);
}

// ---- El código ----

/** El de una dirección, como lo reconoce el servidor; null si no puede ser uno. */
export function codigoDeAnuncio(texto: string | undefined): string | null {
  const codigo = (texto ?? '').trim().toUpperCase();
  return /^[A-Z0-9]{4,20}$/.test(codigo) ? codigo : null;
}
