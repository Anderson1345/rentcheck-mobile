// Lo del portal en la cola «Hoy te toca»: la visita de hoy, quién espera respuesta, «¿sigue libre?» y un anuncio en revisión.
// El Panel del servidor no lo trae: sale de «Mis anuncios» y de las conversaciones.
import type { AnuncioPropio } from '../api/anuncios';
import type { ConversacionArrienda } from '../api/conversaciones';
import { plural } from '../panel/presentacion';
import { RUTA_MIS_ANUNCIOS, rutaCharla, rutaInteresados, rutaMiAnuncio } from '../portal/rutas';
import { visitasDeHoy } from '../portal/visitas';
import type { Tarea } from './cola';

const SIN_NOMBRE: ReadonlySet<string> = new Set(['Quien busca', 'Cuenta cerrada']);
const nombreDe = ({ quien_busca: { nombre } }: ConversacionArrienda) => (SIN_NOMBRE.has(nombre) ? null : nombre);
const LE_TOCA: ReadonlySet<string> = new Set<ConversacionArrienda['toca']>(['RESPONDER', 'PROPONER_OTRO_HORARIO']);

const abiertos = (anuncios: readonly AnuncioPropio[]) => anuncios.filter((a) => a.situacion !== 'CERRADO');

/** Si nadie ha preguntado, no hay conversación que pedir. */
export const alguienPregunto = (anuncios: readonly AnuncioPropio[]): boolean =>
  abiertos(anuncios).some((a) => a.preguntaron > 0);

export interface DelPortal {
  anuncios: readonly AnuncioPropio[];
  /** Sin ellas (no han llegado o fallaron) se dice cuántas personas esperan, sin el nombre. */
  conversaciones?: readonly ConversacionArrienda[];
  /** Hay más páginas de conversaciones. */
  hayMas?: boolean;
}

export function tareasDelPortal({ anuncios, conversaciones, hayMas = false }: DelPortal, ahora: Date): Tarea[] {
  return [
    ...visitas(conversaciones ?? [], ahora),
    ...preguntas(abiertos(anuncios), conversaciones, hayMas),
    ...porConfirmar(anuncios.filter((a) => a.situacion === 'POR_CONFIRMAR')),
    // Ya contada su versión no hay nada que hacer: se espera.
    ...enRevision(anuncios.filter((a) => a.situacion === 'EN_REVISION' && a.revision?.puede_explicar)),
  ];
}

function visitas(conversaciones: readonly ConversacionArrienda[], ahora: Date): Tarea[] {
  const deHoy = visitasDeHoy(conversaciones, ahora);
  const primera = deHoy.at(0);
  if (!primera) return [];
  const { conversacion: c, hora } = primera;
  const n = deHoy.length;
  const donde = c.anuncio.unidad;
  const quien = nombreDe(c);
  return [
    {
      clave: 'visitas',
      titulo: n === 1 ? `Visita hoy a las ${hora}, ${donde}` : `${n} visitas hoy`,
      detalle: n === 1 ? (quien ? `Va ${quien}` : null) : `La primera, a las ${hora}`,
      urgentes: null,
      destino: n === 1 ? rutaCharla('arrendador', c.id, 'visita') : rutaInteresados(),
      escena:
        n === 1
          ? { titulo: 'Hoy tienes una visita', bajada: `${quien ? `${quien}, a` : 'A'} las ${hora}, ${donde}` }
          : { titulo: `Hoy tienes ${n} visitas`, bajada: `La primera, a las ${hora}, ${donde}`, boton: 'Ver las visitas' },
    },
  ];
}

function preguntas(
  anuncios: readonly AnuncioPropio[],
  conversaciones: readonly ConversacionArrienda[] | undefined,
  hayMas: boolean,
): Tarea[] {
  const suyas = (conversaciones ?? []).filter((c) => LE_TOCA.has(c.toca));
  const esperan = anuncios.filter((a) => a.esperan_respuesta > 0);
  // El anuncio cuenta también a quien se bloqueó y no a quien no le sirvió ningún horario: con todas a la mano, mandan ellas.
  const n =
    conversaciones && !hayMas
      ? suyas.length
      : Math.max(
          suyas.length,
          esperan.reduce((suma, a) => suma + a.esperan_respuesta, 0),
        );
  if (n === 0) return [];
  const unica = n === 1 ? suyas.at(0) : undefined;
  const lugares = new Map([
    ...esperan.map((a) => [a.id, a.unidad_nombre] as const),
    ...suyas.map((c) => [c.anuncio.id, c.anuncio.unidad] as const),
  ]);
  const [elUnico] = lugares.size === 1 ? [...lugares] : [];
  if (unica) {
    const quien = nombreDe(unica);
    const sinHorario = unica.toca === 'PROPONER_OTRO_HORARIO';
    return [
      {
        clave: 'preguntas',
        titulo: sinHorario
          ? `Proponer otro horario${quien ? ` a ${quien}` : ''}`
          : quien
            ? `Responderle a ${quien}`
            : 'Responder 1 pregunta',
        detalle: unica.anuncio.unidad,
        urgentes: null,
        destino: rutaCharla('arrendador', unica.id),
        escena: {
          titulo: sinHorario ? 'No sirvió ningún horario' : `${quien ?? 'Una persona'} espera tu respuesta`,
          bajada: sinHorario ? `Propón otros${quien ? ` a ${quien}` : ''}. ${unica.anuncio.unidad}` : unica.anuncio.unidad,
        },
      },
    ];
  }
  return [
    {
      clave: 'preguntas',
      titulo: `Responder a ${n} ${plural(n, 'persona', 'personas')}`,
      detalle: elUnico?.[1] ?? 'Preguntaron por tus anuncios',
      urgentes: null,
      destino: rutaInteresados(elUnico?.[0]),
      escena: {
        titulo: `${n} ${plural(n, 'persona espera', 'personas esperan')} tu respuesta`,
        bajada: elUnico?.[1] ?? 'Preguntaron por tus anuncios',
      },
    },
  ];
}

function porConfirmar(anuncios: readonly AnuncioPropio[]): Tarea[] {
  const uno = anuncios.at(0);
  if (!uno) return [];
  const n = anuncios.length;
  return [
    {
      clave: 'sigueLibre',
      titulo: n === 1 ? `Decir si sigue libre, ${uno.unidad_nombre}` : `Decir si siguen libres ${n} lugares`,
      detalle: n === 1 ? 'El anuncio no se ve hasta que lo digas' : 'Los anuncios no se ven hasta que lo digas',
      urgentes: null,
      destino: n === 1 ? rutaMiAnuncio(uno.id) : RUTA_MIS_ANUNCIOS,
      escena: {
        titulo: n === 1 ? '¿Sigue libre?' : `¿Siguen libres ${n} lugares?`,
        bajada: n === 1 ? `${uno.unidad_nombre}. Nadie ve el anuncio hasta que lo digas` : 'Nadie ve los anuncios hasta que lo digas',
      },
    },
  ];
}

function enRevision(anuncios: readonly AnuncioPropio[]): Tarea[] {
  const uno = anuncios.at(0);
  if (!uno) return [];
  const n = anuncios.length;
  return [
    {
      clave: 'enRevision',
      titulo: n === 1 ? `Anuncio en revisión, ${uno.unidad_nombre}` : `${n} anuncios en revisión`,
      detalle: 'Puedes contar tu versión',
      urgentes: null,
      destino: n === 1 ? rutaMiAnuncio(uno.id) : RUTA_MIS_ANUNCIOS,
      escena: {
        titulo: n === 1 ? 'Tu anuncio está en revisión' : `${n} anuncios están en revisión`,
        bajada: n === 1 ? `${uno.unidad_nombre}. Puedes contar tu versión` : 'Puedes contar tu versión',
      },
    },
  ];
}
