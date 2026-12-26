// Los servicios de un mes, un recibo que se reparte entre dos arriendos, el reclamo, y el cierre del mes.
import { obtenerAlDia } from '../../src/api/servicios';
import { listarMisPartes, obtenerReparto } from '../../src/api/reparto';
import { elegir } from '../archivos';
import { activar, arrendador, contrato, enDias, lugar, mesHace, otraUnidad, type Persona } from '../personas';
import { red } from '../red';
import { dejarDeEscribir, errorDe, escoger, plata } from './ayudas';

let a: Persona, uno: Persona, dos: Persona;
let inmuebleId: string;
const unidades: string[] = [];
const contratos: string[] = [];
const MES = mesHace(0).slice(0, 7);
beforeAll(async () => {
  a = await arrendador();
  const { inmueble, unidad } = await lugar(a);
  inmuebleId = inmueble.id;
  unidades.push(unidad.id, (await otraUnidad(a, inmueble.id, 'Apto 2')).id);
  const datos = { dia_pago: Number(enDias(-5).slice(8)), fecha_inicio: enDias(-80) };
  for (const [i, nombre] of ['Camilo Peña', 'Julia Mora'].entries()) {
    const c = await contrato(a, { unidad_id: unidades[i], ...datos }, nombre);
    contratos.push(c.id);
    const persona = await activar(c.codigo_acceso!.codigo, nombre);
    if (i === 0) uno = persona;
    else dos = persona;
  }
});
const alDia = async (servicio: string) => {
  const suyo = await a.pide(() => obtenerAlDia('arrendador', contratos[0], MES));
  const mio = await uno.pide(() => obtenerAlDia('inquilino', contratos[0], MES));
  const de = (x: typeof suyo) => x.servicios.find((s) => s.servicio === servicio)!;
  expect(de(mio).estado).toBe(de(suyo).estado);
  expect(de(mio).valor_centavos).toBe(de(suyo).valor_centavos);
  return de(suyo);
};

it('quien arrienda dice quién paga cada cosa', async () => {
  for (const unidadId of unidades) {
    const base = `/inmueble/${inmuebleId}/unidad/${unidadId}`;
    for (const [servicio, modo] of [['LUZ', 'QUIEN_VIVE_AHI'], ['AGUA', 'SE_REPARTE']]) {
      await a.abrir({ pathname: `${base}/quien-paga`, params: { servicio } }, { deCero: true });
      await a.tocar(`modo-${modo}`);
      await a.tocar('guardar-servicio');
    }
    await a.abrir(`${base}/servicios`, { deCero: true });
    expect(a.dice()).toContain('Agua | Se reparte');
  }
  await uno.abrir(`/mi-contrato/${contratos[0]}/mes/${MES}`, { deCero: true });
  expect(uno.dice()).toContain('Luz | Nadie ha subido el recibo');
});

it('la luz: la sube y la paga quien vive ahí, y quien arrienda lo confirma', async () => {
  const id = contratos[0];
  await uno.abrir({ pathname: `/mi-contrato/${id}/subir-recibo`, params: { servicio: 'LUZ', mes: MES } }, { deCero: true });
  elegir('factura.jpg');
  await uno.tocar('Tomar foto');
  await uno.escribir('Valor', '85321');
  await escoger(uno, 'Todavía no');
  red.cortarDespues(/^POST \/inquilino\/contratos\/.*facturas/);
  await uno.tocar('guardar-recibo');
  expect(uno.dice()).toContain('no se repite');
  expect(uno.valorDe('Valor')).toBe('85.321');
  await uno.tocar('guardar-recibo');
  expect(uno.dice()).toContain('El recibo quedó guardado');
  const luz = await alDia('LUZ');
  expect(luz).toMatchObject({ estado: 'FALTA', valor_centavos: 8_532_100 });
  expect(luz.facturas).toHaveLength(1);
  const [recibo] = luz.facturas;
  await uno.abrir({ pathname: `/mi-contrato/${id}/servicio`, params: { servicio: 'LUZ', mes: MES } }, { deCero: true });
  expect(uno.dice()).toContain('Falta pagarle a la empresa | $85.321');
  await uno.tocar(`ya-se-pago-${recibo.id}`);
  await uno.seguir();
  await uno.tocar('guardar-pago-recibo');
  expect(uno.dice()).toContain('Falta que Marta confirme');
  expect((await alDia('LUZ')).estado).toBe('POR_CONFIRMAR');
  await a.abrir({ pathname: `/contrato/${id}/servicio`, params: { servicio: 'LUZ', mes: MES } }, { deCero: true });
  await a.tocar(`confirmar-${recibo.id}`);
  expect(a.dice()).toContain('Ya se le pagó a la empresa | $85.321');
  expect((await alDia('LUZ')).estado).toBe('PAGADO');
  // Pagarlo otra vez desde una pantalla vieja, y subir otro por el mismo valor.
  await a.abrir({ pathname: `/contrato/${id}/subir-recibo`, params: { servicio: 'LUZ', mes: MES } });
  await a.escribir('Valor', '85321');
  await escoger(a, 'Todavía no');
  await a.tocar('guardar-recibo');
  expect(errorDe('facturas')).toMatchObject({ codigo: 'POSIBLE_FACTURA_REPETIDA', detalles: { factura_id: recibo.id } });
  expect(a.dice()).toContain('Ya hay uno de la luz, de ese mes y por ese valor.');
  await a.tocar('Ver el que ya está');
  await a.seguir();
  expect(a.dice()).toContain('$85.321');
  // Quien arrienda lo anula, con la razón.
  await a.abrir({ pathname: `/contrato/${id}/servicio`, params: { servicio: 'LUZ', mes: MES } });
  await a.tocar('Anular este recibo');
  await a.seguir();
  await a.tocar('motivo-REPETIDA');
  await a.tocar('Anular el recibo');
  expect(a.salto?.como).toBe('back');
  expect((await alDia('LUZ')).facturas.filter((f) => !f.anulada_en)).toHaveLength(0);
});

describe('el agua se reparte', () => {
  let facturaId: string;
  const partes = async () => {
    const reparto = await a.pide(() => obtenerReparto(facturaId));
    const [mia] = await uno.pide(() => listarMisPartes(contratos[0]));
    const [suya] = await dos.pide(() => listarMisPartes(contratos[1]));
    expect(reparto.partes.map((x) => x.valor_centavos).sort()).toEqual([mia.valor_centavos, suya.valor_centavos].sort());
    return { reparto, mia, suya };
  };

  it('la suma es exacta y cada quien ve su parte', async () => {
    await a.abrir({ pathname: `/inmueble/${inmuebleId}/regla`, params: { servicio: 'AGUA' } }, { deCero: true });
    await a.tocar('metodo-PARTES_IGUALES');
    await a.tocar('guardar-regla');
    await a.abrir({ pathname: `/inmueble/${inmuebleId}/repartir`, params: { servicio: 'AGUA', mes: MES } }, { deCero: true });
    await a.escribir('Valor', '100001');
    await escoger(a, 'Todavía no');
    await a.tocar('guardar-recibo');
    await a.seguir();
    // El peso que sobra le toca a uno de los dos: a quién, lo dice el servidor.
    expect(a.dice()).toMatch(/\$100\.001 \| Camilo \| 1 parte \| \$50\.00[01] \| Julia \| 1 parte \| \$50\.00[01]/);
    const vista = a.dice();
    red.cortarDespues(/\/reparto$/);
    await a.tocar('enviar-reparto');
    expect(a.dice()).toMatch(/no se repite|Ya está repartido así/);
    facturaId = (await uno.pide(() => listarMisPartes(contratos[0])))[0].factura.id;
    const { reparto, mia, suya } = await partes();
    expect(reparto.partes.reduce((x, y) => x + y.valor_centavos, 0)).toBe(10_000_100);
    expect(vista).toContain(`Camilo | 1 parte | ${plata(mia.valor_centavos)} | Julia | 1 parte | ${plata(suya.valor_centavos)}`);
    await uno.abrir('/mi-panel', { deCero: true });
    expect(uno.dice()).toContain('Tu parte del agua');
    expect(uno.dice()).toContain(`Faltan ${plata(mia.valor_centavos)}`);
  });

  it('uno la da y se la confirman; el otro reclama y se corrige', async () => {
    await uno.abrir({ pathname: `/mi-contrato/${contratos[0]}/parte`, params: { facturaId } }, { deCero: true });
    expect(uno.dice()).toContain('| Falta que la des');
    expect(uno.dice()).not.toContain('Julia');
    await uno.tocar('ya-di-mi-parte');
    expect(uno.dice()).toContain('Falta que lo confirme');
    await dos.abrir({ pathname: `/mi-contrato/${contratos[1]}/reclamar`, params: { facturaId } }, { deCero: true });
    await dos.tocar('enviar-reclamo');
    expect(dos.dice()).toContain('Escoge qué no te cuadra.');
    await dos.tocar('motivo-VALOR_NO_COINCIDE');
    await dos.escribir('Cuéntale', 'En la foto dice 90.000');
    red.cortarDespues('reclam');
    await dos.tocar('enviar-reclamo');
    expect(dos.valorDe('Cuéntale')).toBe('En la foto dice 90.000');
    // El primero sí llegó: repetirlo no abre otro y vuelve a su parte.
    await dos.tocar('enviar-reclamo');
    expect(errorDe('reclam')).toMatchObject({ codigo: 'PARTE_EN_RECLAMO' });
    expect(dos.salto?.como).toBe('back');
    await dos.abrir({ pathname: `/mi-contrato/${contratos[1]}/parte`, params: { facturaId } }, { deCero: true });
    expect(dos.dice()).toContain('Falta que te responda');
    expect(dos.dice()).toContain('El valor del recibo. En la foto dice 90.000');

    await a.abrir({ pathname: `/recibo-compartido/${facturaId}/parte`, params: { contratoId: contratos[1] } }, { deCero: true });
    await a.tocar('responder-reclamo');
    await a.seguir();
    await a.tocar('Corregirlo');
    await a.escribir('Valor del recibo', '90001');
    await dejarDeEscribir(a);
    expect(a.dice()).toContain('Si lo cambias, queda así | El agua');
    await a.tocar('corregir-reparto');
    expect(a.salto).toMatchObject({ como: 'replace', a: { pathname: '/recibo-compartido/[id]' } });
    const { reparto, mia, suya } = await partes();
    expect(reparto.partes.reduce((x, y) => x + y.valor_centavos, 0)).toBe(9_000_100);
    // Quien ya la había dado ve cuánto era y cuánto es.
    await uno.abrir({ pathname: `/mi-contrato/${contratos[0]}/parte`, params: { facturaId } }, { deCero: true });
    expect(uno.dice()).toContain(`Antes eran ${plata(mia.valor_anterior_centavos!)} y ahora son ${plata(mia.valor_centavos)}.`);
    await dos.abrir({ pathname: `/mi-contrato/${contratos[1]}/parte`, params: { facturaId } }, { deCero: true });
    expect(dos.dice()).toContain(`${plata(suya.valor_centavos)} | Falta que la des | Tu parte cambió`);
    await a.abrir(`/recibo-compartido/${facturaId}`, { deCero: true });
    expect(a.dice()).toContain('Te dieron 0 de 2 | Van $0 y faltan $90.001');
    await a.abrir({ pathname: `/recibo-compartido/${facturaId}/parte`, params: { contratoId: contratos[0] } });
    await a.tocar('si-me-la-dio');
    expect(a.dice()).toContain(`Van ${plata(mia.valor_anterior_centavos!)}: $5.000 de más`);
    expect((await partes()).mia).toMatchObject({ estado: 'RECIBIDA', entregado_centavos: mia.valor_anterior_centavos });
  });
});
