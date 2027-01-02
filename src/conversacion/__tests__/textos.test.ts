import type { ConversacionArrienda, ConversacionBusca, Presentacion } from '../../api/conversaciones';
import { enGrupos } from '../interesados';
import { respuestasPuestas, revisar } from '../presentarse';
import { conQuien, enLaLista, porQueNoSeEscribe, presentacionCompleta, resumenDePresentacion, visitaEnPalabras } from '../textos';

const AHORA = Date.parse('2026-10-02T17:00:00Z');
const plano = (t: string | undefined) => t?.replace(/\u00a0/g, ' ');
const P: Presentacion = { personas: 1, mascota: 'GATO', codeudor: 'SI', mudanza_desde: '2027-01-01' };
const comun = {
  estado: 'ABIERTA',
  motivo_cierre: null,
  toca: 'ESPERAR',
  contrato: null,
  la_bloqueaste: false,
  sin_leer: 0,
  ultimo_mensaje: null,
  visita: null,
};
const arrienda = (datos: object = {}) =>
  ({ id: 'a', ...comun, anuncio: { unidad: 'Apto 301' }, quien_busca: { nombre: 'Marta', ...P }, ...datos }) as unknown as ConversacionArrienda;
const busca = (datos: object = {}) =>
  ({ id: 'b', ...comun, anuncio: { titulo: 'Terraza', arrienda: 'Rodrigo' }, presentacion: P, ...datos }) as unknown as ConversacionBusca;
const visita = (estado: string, datos: object = {}) => ({ id: 'v', estado, horarios: [], escogido: null, cancelada_por_ti: null, ...datos });

it('se presenta sin suponer el género y sin inventar lo que no contó', () => {
  expect(presentacionCompleta(P)).toBe('1 persona, con un gato. Se quiere mudar el 1 de enero. Tiene codeudor.');
  expect(resumenDePresentacion({ ...P, personas: 3, mascota: 'NO', codeudor: 'LO_BUSCO' })).toBe('3 personas. Está buscando codeudor');
  expect(resumenDePresentacion({ ...P, mascota: 'PEZ' as 'OTRA' })).toBe('1 persona, con mascota. Tiene codeudor');
  expect(presentacionCompleta({ personas: null, mascota: null, codeudor: null, mudanza_desde: null })).toBeNull();
});

it('con quién se habla y por qué no se puede escribir, sin culpar', () => {
  expect(conQuien(arrienda())).toEqual({ nombre: 'Marta', lugar: 'Apto 301' });
  expect(conQuien(busca())).toEqual({ nombre: 'Rodrigo', lugar: 'Terraza' });
  expect(porQueNoSeEscribe(busca(), 'inquilino', false)).toBeNull();
  expect(porQueNoSeEscribe(busca({ estado: 'CERRADA', motivo_cierre: 'SE_ARRENDO' }), 'inquilino', false)?.titulo).toBe('El lugar ya se arrendó');
  expect(porQueNoSeEscribe(busca({ la_bloqueaste: true }), 'inquilino', false)?.titulo).toBe('Bloqueaste a Rodrigo');
  // Puede ser un bloqueo de la otra persona: no se insinúa.
  expect(JSON.stringify(porQueNoSeEscribe(busca(), 'inquilino', true))).not.toMatch(/bloque|Rodrigo/i);
});

it('cómo va la visita, según quién mira y la hora', () => {
  const en = (h: number) => new Date(AHORA + h * 3_600_000).toISOString();
  const con = (v: object) => ({ visita: v });
  const propuesta = visita('PROPUESTA', { horarios: [en(-1), en(24)] });
  expect(visitaEnPalabras(arrienda(con(propuesta)), 'arrendador', AHORA)?.detalle).toBe('Falta que Marta escoja el horario');
  expect(visitaEnPalabras(busca(con(propuesta)), 'inquilino', AHORA)?.detalle).toBe('Hay 1 horario para escoger');
  expect(visitaEnPalabras(arrienda(con(visita('PROPUESTA', { horarios: [en(-1)] }))), 'arrendador', AHORA)?.titulo).toBe('Los horarios ya pasaron');
  const confirmada = con(visita('CONFIRMADA', { escogido: '2026-10-03T15:00:00Z' }));
  expect(plano(visitaEnPalabras(busca(confirmada), 'inquilino', AHORA)?.detalle)).toBe('El sábado 3 de octubre, 10:00 a. m.');
  expect(visitaEnPalabras(busca(confirmada), 'inquilino', AHORA + 86_400_000)?.titulo).toBe('La visita ya pasó');
  expect(visitaEnPalabras(busca(con(visita('CANCELADA', { cancelada_por_ti: false }))), 'inquilino', AHORA)?.titulo).toBe('La visita se canceló');
  expect(visitaEnPalabras(busca(con(visita('ALGO_NUEVO'))), 'inquilino', AHORA)?.titulo).toBe('Visita');
});

it('la lista de quien busca', () => {
  expect(enLaLista(busca(), AHORA)).toEqual({ texto: 'Todavía no responde', espera: false });
  expect(enLaLista(busca({ estado: 'CERRADA', motivo_cierre: 'SE_ARRENDO', toca: 'NADA' }), AHORA).texto).toBe('El lugar ya se arrendó. Conversación cerrada');
  // Cerrada, pero con un contrato por aceptar: eso es lo primero.
  expect(enLaLista(busca({ estado: 'CERRADA', motivo_cierre: 'SE_ARRENDO', toca: 'ACEPTAR_CONTRATO' }), AHORA)).toEqual({ texto: 'Tu contrato está listo', espera: true });
  const largo = enLaLista(busca({ toca: 'RESPONDER', sin_leer: 2, ultimo_mensaje: { texto: `Hola\n${'a'.repeat(200)}` } }), AHORA);
  expect(largo.espera).toBe(true);
  expect(largo.texto.length).toBeLessThanOrEqual(90);
});

it('los grupos salen de a quién le toca y de la visita; adentro, el orden del servidor', () => {
  const con = (id: string, datos: object) => arrienda({ id, ...datos });
  const pasada = visita('CONFIRMADA', { escogido: '2026-10-01T15:00:00Z' });
  const futura = visita('CONFIRMADA', { escogido: '2026-10-09T15:00:00Z' });
  const grupos = enGrupos(
    [
      con('1', { toca: 'RESPONDER' }),
      con('2', { visita: pasada }),
      con('3', { toca: 'RESPONDER', visita: pasada }),
      con('4', { visita: futura, toca: 'IR_A_LA_VISITA' }),
      con('5', {}),
      con('6', { estado: 'CERRADA', toca: 'NADA' }),
      con('7', { toca: 'PROPONER_OTRO_HORARIO' }),
      con('8', { la_bloqueaste: true, toca: 'NADA' }),
    ],
    AHORA,
  );
  expect(grupos.map((g) => [g.clave, g.personas.map((p) => p.id).join('')])).toEqual([
    ['responder', '137'],
    ['visita', '4'],
    ['paso', '2'],
    ['espera', '5'],
    ['cerradas', '68'],
  ]);
});

describe('presentarse', () => {
  const HOY = '2026-10-02';
  const anuncio = { tipo: 'APARTAMENTO' as const, libre_desde: '2026-11-15', arrienda: 'Rodrigo' };
  it('pone la mudanza según cuándo queda libre y deja abierto lo que no se sabe', () => {
    const r = respuestasPuestas(anuncio, HOY, undefined);
    expect(r).toMatchObject({ personas: null, mascota: null, codeudor: null, mudanza: '2026-11-15' });
    expect(r.mensaje).toContain('Hola, Rodrigo.');
    expect(respuestasPuestas({ ...anuncio, libre_desde: '2026-01-01', arrienda: 'Quien arrienda' }, HOY, undefined)).toMatchObject({
      mudanza: HOY,
      mensaje: 'Hola. ¿Todavía está libre? ¿Cuándo lo puedo visitar?',
    });
    expect(revisar(r, HOY)).toEqual({
      errores: { personas: expect.any(String), mascota: expect.any(String), codeudor: expect.any(String) },
    });
  });
  it('lo que contó la última vez va puesto, pero no una mudanza de antes de que esté libre', () => {
    expect(respuestasPuestas(anuncio, HOY, P)).toMatchObject({ personas: 1, mascota: 'GATO', codeudor: 'SI', mudanza: '2027-01-01' });
    expect(respuestasPuestas(anuncio, HOY, { ...P, mudanza_desde: '2026-10-20' }).mudanza).toBe('2026-11-15');
  });
  it('un local manda 1 persona y sin mascota', () => {
    const r = { ...respuestasPuestas({ ...anuncio, tipo: 'LOCAL' }, HOY, { ...P, personas: 4 }), codeudor: 'NO' as const };
    expect(revisar(r, HOY)).toEqual({ datos: expect.objectContaining({ personas: 1, mascota: 'NO', codeudor: 'NO' }) });
  });
  it('la mudanza va de hoy a un año', () => {
    const r = { ...respuestasPuestas(anuncio, HOY, P), mudanza: '2027-10-03' };
    expect(revisar(r, HOY)).toEqual({ errores: { mudanza: expect.any(String) } });
  });
});
