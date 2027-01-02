// Lo del portal, creado por la API con las mismas funciones que usa la app: una unidad lista para publicar, su anuncio y una
// conversación. Todo es inventado.
import { type AnuncioPropio, publicarAnuncio } from '../src/api/anuncios';
import { type ConversacionBusca, type DatosPreguntar, escogerHorario, preguntar, proponerVisita } from '../src/api/conversaciones';
import { actualizarFicha, subirFotoFicha } from '../src/api/ficha';
import { actualizarUnidad } from '../src/api/inmuebles';
import { actualizarPerfil } from '../src/api/perfil';
import { archivo, type Ejemplo } from './archivos';
import { arrendador, clave, enDias, inquilino, lugar, type Persona } from './personas';

const MILLON = 100_000_000;

export interface Publicable {
  a: Persona;
  inmuebleId: string;
  unidadId: string;
  direccion: string;
  matricula: string;
}
interface Lugar {
  /** El arriendo; por defecto, un millón. */
  canon?: number;
  barrio?: string;
  localidad?: string;
  ciudad?: string;
  fotos?: Ejemplo[];
}

/** Con la ficha completa, el valor y fotos del lugar vacío: se publica en dos toques. */
export async function listaParaPublicar(a: Persona, datos: Lugar = {}): Promise<Publicable> {
  const { canon = MILLON, barrio = 'Niza', localidad = 'Suba', ciudad = 'Bogotá', fotos = ['sala.jpg', 'cocina.jpg'] } = datos;
  const { inmueble, unidad } = await lugar(a, {
    ciudad,
    barrio,
    ...(ciudad === 'Bogotá' ? { localidad } : {}),
  } as Parameters<typeof lugar>[1]);
  const matricula = `MA-${Math.floor(Math.random() * 1e9)}`;
  await a.pide(async () => {
    await actualizarPerfil({ matricula_arrendador: matricula });
    await actualizarUnidad(inmueble.id, unidad.id, {
      tipo: 'APARTAMENTO',
      canon_base_centavos: canon,
      metros_cuadrados: 54,
      numero_habitaciones: 2,
      numero_banos: 1,
      ocupantes_maximos: 4,
    });
    await actualizarFicha(inmueble.id, unidad.id, {
      piso: 3,
      ascensor: true,
      acepta_mascotas: true,
      amoblado: false,
      parqueadero: 'NO_TIENE',
      administracion: 'APARTE',
      administracion_centavos: 18_000_000,
      servicios_incluidos: false,
      servicios_estimado_centavos: 15_000_000,
      respaldo_pedido: 'CODEUDOR',
      disponible_desde: enDias(0),
    });
    for (const foto of fotos) await subirFotoFicha(inmueble.id, unidad.id, archivo(foto), 'Sala', clave());
  });
  return { a, inmuebleId: inmueble.id, unidadId: unidad.id, direccion: inmueble.direccion, matricula };
}

export type Publicado = Publicable & { anuncio: AnuncioPropio; codigo: string };

/** El anuncio visible de quien arrienda. */
export async function publicado(a?: Persona, datos: Lugar & { titulo?: string; descripcion?: string } = {}): Promise<Publicado> {
  const { titulo = null, descripcion = null, ...delLugar } = datos;
  const lugarListo = await listaParaPublicar(a ?? (await arrendador()), delLugar);
  const anuncio = await lugarListo.a.pide(() =>
    publicarAnuncio(lugarListo.inmuebleId, lugarListo.unidadId, { titulo, descripcion }, clave()),
  );
  return { ...lugarListo, anuncio, codigo: anuncio.codigo };
}

export const PRESENTACION: DatosPreguntar = {
  personas: 2,
  mascota: 'GATO',
  codeudor: 'LO_BUSCO',
  mudanza_desde: enDias(15),
  mensaje: 'Hola, ¿todavía está libre?',
};

/** Alguien pregunta por el anuncio. */
export const pregunta = (i: Persona, codigo: string, datos: Partial<DatosPreguntar> = {}): Promise<ConversacionBusca> =>
  i.pide(() => preguntar(codigo, { ...PRESENTACION, ...datos }, clave()));

export interface Charla extends Publicado {
  i: Persona;
  /** Id de la conversación. */
  id: string;
}
/** Un anuncio, alguien que pregunta y su conversación. */
export async function charla(datos: Parameters<typeof publicado>[1] = {}): Promise<Charla> {
  const p = await publicado(undefined, datos);
  const i = await inquilino();
  const { id } = await pregunta(i, p.codigo);
  return { ...p, i, id };
}

/** Un instante a tantas horas de ahora, en punto. */
export function enHoras(horas: number): string {
  const d = new Date(Date.now() + horas * 3_600_000);
  d.setUTCMinutes(0, 0, 0);
  return d.toISOString();
}

/** La visita confirmada: quien arrienda propone y quien busca escoge el primer horario. */
export async function conVisita(c: Charla, horas = 48): Promise<{ visitaId: string; horario: string }> {
  const horario = enHoras(horas);
  const { visita } = await c.a.pide(() =>
    proponerVisita(c.id, { horarios: [horario, enHoras(horas + 24)], recibe: 'Eustaquio, en la portería' }),
  );
  if (!visita) throw new Error('No quedó la visita');
  await c.i.pide(() => escogerHorario(c.id, visita.id, visita.horarios[0]));
  return { visitaId: visita.id, horario: visita.horarios[0] };
}
