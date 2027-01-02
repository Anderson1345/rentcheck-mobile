import type { ConversacionArrienda, ConversacionBusca, DetalleBusca, Mensaje } from '../../api/conversaciones';
import {
  abrirCharla,
  pasoDe,
  pausaParaPreguntar,
  ponerCabeza,
  ponerEnviado,
  sinLoPrivado,
  traerAtras,
  traerNuevos,
  ultimoSeguro,
} from '../charla';

const mensaje = (id: string, mio = false, texto = id): Mensaje => ({ id, mio, texto, borrado: false, creado_en: '2026-10-02T15:00:00Z' });
const cabeza = (datos: Partial<ConversacionBusca> = {}): ConversacionBusca => ({
  id: 'c1',
  estado: 'ABIERTA',
  motivo_cierre: null,
  cerrada_en: null,
  creado_en: '2026-10-01T15:00:00Z',
  ultimo_mensaje: null,
  sin_leer: 0,
  toca: 'ESPERAR',
  contrato: null,
  la_bloqueaste: false,
  compartiste_whatsapp: false,
  whatsapp: null,
  anuncio: {
    codigo: 'AAAA1111',
    estado: 'VISIBLE',
    aviso: null,
    titulo: 'Apartamento',
    tipo: 'APARTAMENTO',
    ciudad: 'Bogotá',
    localidad: null,
    barrio: null,
    foto_url: 'https://fotos.test/1?firma=a',
    total_centavos: 1,
    arrienda: 'Rodrigo',
  },
  presentacion: { personas: 1, mascota: 'NO', codeudor: 'SI', mudanza_desde: '2026-11-01' },
  visita: null,
  ...datos,
});
const detalle = (mensajes: Mensaje[], datos: Partial<DetalleBusca> = {}): DetalleBusca => ({
  ...cabeza(datos),
  mensajes,
  siguiente_cursor: null,
  hay_mas_nuevos: false,
  aviso_no_pagues: false,
  ...datos,
});
const ids = (c: { mensajes: readonly Mensaje[] }) => c.mensajes.map((m) => m.id);
const abierta = () => abrirCharla<'inquilino'>(detalle([mensaje('1'), mensaje('2')]), 1_000);

describe('lo nuevo', () => {
  it('se agrega al final, sin repetir, y sube la hora de la última novedad', () => {
    const { charla, nuevos } = traerNuevos(abierta(), detalle([mensaje('2'), mensaje('3')]), { alDia: true, ahora: 9_000 });
    expect(ids(charla)).toEqual(['1', '2', '3']);
    expect(nuevos.map((m) => m.id)).toEqual(['3']);
    expect(charla.novedadEn).toBe(9_000);
  });

  it('sin nada nuevo no cuenta como novedad, aunque la foto traiga otra firma', () => {
    const otraFirma = { ...cabeza().anuncio, foto_url: 'https://fotos.test/1?firma=b' };
    const { charla } = traerNuevos(abierta(), detalle([], { anuncio: otraFirma }), { alDia: true, ahora: 9_000 });
    expect(charla.novedadEn).toBe(1_000);
    expect(charla.cabeza.anuncio.foto_url).toContain('firma=a');
    // La dirección vence en una hora: antes de eso se cambia por la nueva.
    const despues = traerNuevos(abierta(), detalle([], { anuncio: otraFirma }), { alDia: true, ahora: 50 * 60_000 });
    expect(despues.charla.cabeza.anuncio.foto_url).toContain('firma=b');
  });

  it('uno que se cruzó con el propio no se pierde: se pide desde el último seguro', () => {
    // El servidor recibió el 4 (propio) después del 3, que todavía no se ha visto.
    const conSuelto = ponerEnviado(abierta(), mensaje('4', true), 2_000);
    expect(conSuelto.sueltos.map((m) => m.id)).toEqual(['4']);
    expect(ultimoSeguro(conSuelto)).toBe('2');
    const { charla } = traerNuevos(conSuelto, detalle([mensaje('3'), mensaje('4', true)]), { alDia: true, ahora: 3_000 });
    expect(ids(charla)).toEqual(['1', '2', '3', '4']);
    expect(charla.sueltos).toEqual([]);
    expect(ponerEnviado(charla, mensaje('4', true), 4_000)).toBe(charla);
  });

  it('una respuesta vieja que llega tarde trae mensajes, pero no dice cómo está', () => {
    const pedida = abierta();
    const despues = ponerCabeza(pedida, cabeza({ estado: 'CERRADA' }), 2_000);
    const { charla } = traerNuevos(despues, detalle([mensaje('3')]), { alDia: despues.vuelta === pedida.vuelta, ahora: 3_000 });
    expect(charla.cabeza.estado).toBe('CERRADA');
    expect(ids(charla)).toEqual(['1', '2', '3']);
  });

  it('si la otra persona cerró su cuenta, lo que escribió ya no se ve', () => {
    const cerrada = detalle([], { anuncio: { ...cabeza().anuncio, arrienda: 'Cuenta cerrada' } });
    const antes = abrirCharla<'inquilino'>(detalle([mensaje('1', true, 'Hola'), mensaje('2', false, 'Mi celular es…')]), 1_000);
    const { charla } = traerNuevos(antes, cerrada, { alDia: true, ahora: 2_000 });
    expect(charla.mensajes.map((m) => m.texto)).toEqual(['Hola', 'Mensaje borrado']);
  });
});

it('los de atrás van antes y dejan su cursor; lo demás de esa respuesta no cuenta', () => {
  const antes = { ...abierta(), atras: 'x' };
  const charla = traerAtras(antes, detalle([mensaje('0'), mensaje('1')], { siguiente_cursor: 'y', estado: 'CERRADA' }));
  expect(ids(charla)).toEqual(['0', '1', '2']);
  expect(charla.atras).toBe('y');
  expect(charla.cabeza.estado).toBe('ABIERTA');
});

it('pregunta cada 10 segundos y más despacio si hace rato no pasa nada', () => {
  expect([0, 59_000, 60_000, 299_000, 300_000].map(pausaParaPreguntar)).toEqual([10_000, 10_000, 20_000, 20_000, 30_000]);
});

const visita = (estado: string) =>
  ({ id: 'v', estado, horarios: [], escogido: null, cancelada_por_ti: null, lugar: null }) as unknown as ConversacionBusca['visita'];

it('en qué paso va', () => {
  expect(pasoDe(cabeza())).toBe('pregunta');
  expect(pasoDe(cabeza({ visita: visita('PROPUESTA') }))).toBe('visita');
  expect(pasoDe(cabeza({ visita: visita('CANCELADA') }))).toBe('pregunta');
  expect(pasoDe(cabeza({ visita: visita('CONFIRMADA'), toca: 'ACEPTAR_CONTRATO' }))).toBe('contrato');
});

it('sin lo privado no queda dirección ni celular, y a quien arrienda no le inventa un lugar', () => {
  const con = cabeza({
    whatsapp: '3001234567',
    visita: { ...visita('CONFIRMADA')!, lugar: { direccion: 'Calle 1', ciudad: 'Bogotá', nombre: 'Apto', recibe: null } },
  });
  expect(JSON.stringify(sinLoPrivado(con))).not.toMatch(/Calle 1|3001234567/);
  const deArrienda = { ...cabeza(), quien_busca: {}, visita: { id: 'v', recibe: 'Marta' } } as unknown as ConversacionArrienda;
  expect(sinLoPrivado(deArrienda).visita).not.toHaveProperty('lugar');
});
