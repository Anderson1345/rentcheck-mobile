// El anuncio de quien arrienda, en palabras. Nada de esto decide una regla: lee lo que el servidor ya dijo.
import type { AnuncioPropio } from '../api/anuncios';
import { ErrorApi } from '../api/cliente';
import type { TipoUnidad } from '../api/inmuebles';
import type { AnuncioPublico } from '../api/portal';
import type { TonoV6 } from '../componentes/v6/Listas';
import { enumerar } from '../pagos/presentacion';
import { textoCierreDeAnuncio, textoNoSeVe, textoSituacion } from '../portal/textos';
import { diaDeNegocio, formatearFechaLarga, hoyBogota } from '../utilidades/fechas';

const personas = (n: number, una: string, varias: string) => (n === 1 ? `1 persona ${una}` : `${n} personas ${varias}`);

export const textoPreguntaron = (n: number): string => personas(n, 'preguntó', 'preguntaron');
export const textoEsperan = (n: number): string => personas(n, 'espera tu respuesta', 'esperan tu respuesta');
export const textoBuscan = (n: number): string => personas(n, 'busca algo así', 'buscan algo así');

/** Publicado y confirmado, pero algo del lugar cambió y nadie lo ve. */
export const escondidoPorElLugar = (a: Pick<AnuncioPropio, 'situacion' | 'se_ve' | 'no_se_ve_por'>): boolean =>
  a.situacion === 'VISIBLE' && !a.se_ve && a.no_se_ve_por.length > 0;

/** En un renglón: en la unidad y en la lista de anuncios. */
export function comoVaElAnuncio(a: AnuncioPropio): { texto: string; tono: TonoV6 } {
  if (a.situacion === 'CERRADO') return { texto: textoCierreDeAnuncio(a.motivo_cierre), tono: 'apoyo' };
  if (escondidoPorElLugar(a)) return { texto: `Nadie lo ve: ${enMinuscula(textoNoSeVe(a.no_se_ve_por[0]))}`, tono: 'rojo' };
  const estado = textoSituacion(a.situacion);
  const gente =
    a.esperan_respuesta > 0
      ? textoEsperan(a.esperan_respuesta)
      : a.preguntaron > 0
        ? textoPreguntaron(a.preguntaron)
        : null;
  const texto = gente ? `${estado}${/[?.]$/.test(estado) ? '' : '.'} ${gente}` : estado;
  const tono: TonoV6 =
    a.situacion === 'VISIBLE' ? (a.esperan_respuesta > 0 ? 'azul' : 'verde') : a.situacion === 'PAUSADO' ? 'apoyo' : 'azul';
  return { texto, tono };
}
const enMinuscula = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

/** «Publicado hoy» o «Publicado el 3 de enero de 2027». */
export function textoPublicado(publicadoEn: string, hoy: string = hoyBogota()): string {
  return diaDeNegocio(publicadoEn) === hoy ? 'Publicado hoy' : `Publicado el ${formatearFechaLarga(publicadoEn)}`;
}

/** «Niza, Suba, Bogotá», sin repetir uno. */
export const zonaEnTexto = ({ barrio, localidad, ciudad }: Pick<AnuncioPublico, 'barrio' | 'localidad' | 'ciudad'>): string =>
  [...new Set([barrio, localidad, ciudad].filter(Boolean))].join(', ');

export const textoLibre = (libreDesde: string | null): string =>
  libreDesde ? `Libre desde el ${formatearFechaLarga(libreDesde)}` : 'Ya está libre';

/** ¿El total ya trae todo lo que se paga? Con la ficha a medias, «con todo» no sería cierto. */
export function sumaTodo({ tipo, al_mes: { renglones } }: Pick<AnuncioPublico, 'tipo' | 'al_mes'>): boolean {
  const hay = (concepto: string) => renglones.some((r) => r.concepto === concepto);
  return hay('ADMINISTRACION') && (tipo === 'PARQUEADERO' || hay('SERVICIOS'));
}

/** Como lo dice el letrero: el armado, no el que se escribió. */
export const queEs: Record<TipoUnidad, { nombre: string; este: string }> = {
  APARTAMENTO: { nombre: 'Apartamento', este: 'este apartamento' },
  CASA: { nombre: 'Casa', este: 'esta casa' },
  LOCAL: { nombre: 'Local', este: 'este local' },
  PARQUEADERO: { nombre: 'Parqueadero', este: 'este parqueadero' },
  HABITACION: { nombre: 'Habitación', este: 'esta habitación' },
};
export function tituloDelLetrero({ tipo, numero_habitaciones: n }: Pick<AnuncioPublico, 'tipo' | 'numero_habitaciones'>): string {
  const nombre = queEs[tipo]?.nombre ?? 'Lugar';
  return (tipo === 'APARTAMENTO' || tipo === 'CASA') && n
    ? `${nombre} de ${n} ${n === 1 ? 'habitación' : 'habitaciones'}`
    : nombre;
}

// ---- Compartir ----

/** La página pública: la abre cualquiera, sin la app. Es la misma del código del letrero. */
export const enlaceDelAnuncio = (codigo: string): string =>
  `${(process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '')}/a/${encodeURIComponent(codigo)}`;

/** El que sale puesto; se puede cambiar antes de mandarlo. El enlace va aparte, siempre. */
export function mensajeParaCompartir({ tipo, libre_desde }: Pick<AnuncioPublico, 'tipo' | 'libre_desde'>): string {
  const este = queEs[tipo]?.este ?? 'este lugar';
  const cuando = libre_desde ? ` desde el ${formatearFechaLarga(libre_desde)}` : '';
  return `Arriendo ${este}${cuando}. Aquí están las fotos y cuánto se paga al mes.`;
}
export const conEnlace = (mensaje: string, enlace: string): string => [mensaje.trim(), enlace].filter(Boolean).join('\n');
/** Sin número: la persona escoge a quién en WhatsApp. */
export const whatsAppSinNumero = (mensaje: string): string => `https://wa.me/?text=${encodeURIComponent(mensaje)}`;

// ---- Lo que no puede ir en el texto ----

const DATO: Record<string, string> = {
  CELULAR: 'el celular',
  CORREO: 'el correo',
  WEB: 'la página web',
  DIRECCION: 'la dirección',
};
export type ErroresDeTexto = Partial<Record<'titulo' | 'descripcion', string>>;

/** De TEXTO_CON_DATOS: qué quitar en cada campo. null si el error es otro o no dice dónde. */
export function erroresDeTexto(falla: unknown): ErroresDeTexto | null {
  if (!(falla instanceof ErrorApi) || falla.codigo !== 'TEXTO_CON_DATOS') return null;
  const campos = (falla.detalles as { campos?: unknown } | undefined)?.campos;
  if (!Array.isArray(campos)) return null;
  const errores: ErroresDeTexto = {};
  for (const uno of campos as { campo?: unknown; trae?: unknown }[]) {
    if (uno?.campo !== 'titulo' && uno?.campo !== 'descripcion') continue;
    const trae = (Array.isArray(uno.trae) ? uno.trae : []).map((t) => DATO[String(t)]).filter(Boolean);
    errores[uno.campo] = `Quita ${trae.length > 0 ? enumerar(trae) : 'los datos de contacto'}. Quien busca te escribe por la app, y la dirección le llega al confirmar la visita.`;
  }
  return Object.keys(errores).length > 0 ? errores : null;
}
