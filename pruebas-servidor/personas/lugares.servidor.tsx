// Los inmuebles y sus unidades: crearlos, cambiarlos, la portada, la ficha con sus fotos y borrarlos. También con la respuesta
// perdida, que es cuando algo se crea dos veces.
import { listarInmuebles, obtenerInmueble } from '../../src/api/inmuebles';
import { actualizarFicha, obtenerFicha, subirFotoFicha } from '../../src/api/ficha';
import { archivo, elegir } from '../archivos';
import { arrendador, clave, contrato, lugar, type Persona } from '../personas';
import { red } from '../red';
import { pasar } from '../telefono';
import { anotar, contestar, marcar, mientras, preguntas, ver, vuelveLaSenal } from './comun';

let a: Persona;
beforeAll(async () => {
  a = await arrendador();
});
const casas = () => a.pide(listarInmuebles);
const responder = async (cual: string, campo: string, valor: string) => {
  await a.cambiar(cual);
  await a.escribir(campo, valor);
};

describe('un inmueble', () => {
  let id: string;
  it('se agrega con su foto; vacío dice qué falta', async () => {
    await ver(a, '/inmuebles', { deCero: true });
    await ver(a, '/inmueble/nuevo');
    await a.tocar('Guardar');
    anotar(a, 'vacío');
    await marcar(a, 'clase-casa');
    await a.escribir('Dirección', 'Carrera 15 # 85-32');
    await a.escribir('Matrícula inmobiliaria', '50C-123456');
    if (!a.hayCampo('Ciudad')) await a.cambiar('Ciudad');
    await a.escribir('Ciudad', 'Bogotá');
    if (!a.dice().includes('Estrato 1')) anotar(a, 'estrato');
    await marcar(a, '3');
    await a.tocar('Poner el avalúo');
    await a.escribir('Avalúo catastral', '200000000');
    await a.escribir('Año del avalúo', '2026');
    await a.tocar('Poner una foto');
    elegir('sala.jpg');
    await a.tocar('Galería').catch(() => a.tocar('Tomar foto'));
    anotar(a, 'lleno');
    expect(a.dice()).not.toContain('se puede guardar hasta');
    await a.tocar('Guardar');
    expect(a.salto).toMatchObject({ como: 'replace' });
    await a.seguir();
    anotar(a, 'el inmueble');
    const [uno] = await casas();
    id = uno.id;
    expect(uno).toMatchObject({ direccion: 'Carrera 15 # 85-32', estrato: 3 });
    expect(uno.unidades[0].tipo).toBe('CASA');
    expect(uno.foto_portada_url).toContain('http');
  });

  it('con la respuesta perdida no quedan dos', async () => {
    const antes = (await casas()).length;
    await a.abrir('/inmueble/nuevo', { deCero: true });
    await marcar(a, 'clase-local');
    await a.escribir('Dirección', 'Calle 100 # 7-21');
    await a.escribir('Matrícula inmobiliaria', '50C-777');
    if (!a.hayCampo('Ciudad')) await a.cambiar('Ciudad');
    await a.escribir('Ciudad', 'Bogotá');
    red.cortarDespues('POST /inmuebles');
    await a.tocar('Guardar');
    await a.calma();
    anotar(a, 'inmueble cortado');
    if (!a.salto) {
      await vuelveLaSenal(a);
      if (!a.salto) await a.tocar('Guardar');
    }
    expect(a.salto).toMatchObject({ como: 'replace' });
    expect(await casas()).toHaveLength(antes + 1);
  });

  it('se editan sus datos y su portada', async () => {
    await ver(a, `/inmueble/${id}/editar`, { deCero: true });
    await a.tocar('Guardar');
    anotar(a, 'sin cambios');
    await responder('Dirección', 'Dirección', 'Carrera 15 # 85-33');
    red.cortarDespues('PATCH ');
    await a.tocar('Guardar');
    anotar(a, 'editar cortado');
    await vuelveLaSenal(a);
    await a.tocar('Guardar');
    anotar(a, 'editado');
    expect((await a.pide(() => obtenerInmueble(id))).direccion).toBe('Carrera 15 # 85-33');
    await ver(a, `/inmueble/${id}/editar`, { deCero: true });
    await a.tocar('Quitar foto').catch((e) => anotar(a, String(e).slice(0, 200)));
    if (preguntas.length > 0) await contestar(a, preguntas.at(-1)!.botones.at(-1)!.text!);
    anotar(a, 'sin portada');
  });
});

describe('una unidad', () => {
  let id: string;
  let unidadId: string;
  beforeAll(async () => {
    const l = await lugar(a, { direccion: 'Avenida 19 # 4-10' });
    id = l.inmueble.id;
    unidadId = l.unidad.id;
  });
  const unidades = async () => (await a.pide(() => obtenerInmueble(id))).unidades;

  it('se agrega; con la respuesta perdida queda una', async () => {
    await ver(a, `/inmueble/${id}`, { deCero: true });
    await ver(a, `/inmueble/${id}/unidad/nueva`);
    await a.tocar('Guardar');
    anotar(a, 'unidad vacía');
    await a.escribir('¿Cómo la llamas?', 'Apto 201');
    await a.escribir('Arriendo que pides', '1200000');
    await a.escribir('Área en m²', '55');
    await a.escribir('Personas', '3');
    await a.escribir('Habitaciones', '2');
    await a.escribir('Baños', '1');
    anotar(a, 'unidad llena');
    red.cortarDespues('/unidades');
    await a.tocar('Guardar');
    await a.calma();
    anotar(a, 'unidad cortada');
    if (!a.salto) {
      await vuelveLaSenal(a);
      if (!a.salto) await a.tocar('Guardar');
    }
    expect((await unidades()).filter((u) => u.nombre === 'Apto 201')).toHaveLength(1);
  });

  it('se copia, se cambian sus datos y con contrato no cambia el tipo', async () => {
    const apto = (await unidades()).find((u) => u.nombre === 'Apto 201')!;
    await ver(a, `/inmueble/${id}/unidad/nueva?desde=${apto.id}`, { deCero: true });
    await a.escribir('¿Cómo la llamas?', 'Apto 202');
    await a.tocar('Guardar');
    expect(await unidades()).toHaveLength(3);
    await ver(a, `/inmueble/${id}/unidad/${apto.id}/editar`, { deCero: true });
    // Mientras la mira, la arrienda desde otro celular.
    await a.cambiar('¿Qué es?').catch((e) => anotar(a, String(e).slice(0, 300)));
    anotar(a, 'cambiar tipo');
    await marcar(a, 'Local').catch((e) => anotar(a, String(e).slice(0, 300)));
    await mientras(a, a, () => contrato(a, { unidad_id: apto.id }));
    await a.tocar('Guardar');
    anotar(a, 'tipo con contrato');
    expect(red.ultima('PATCH ')?.respuesta).toMatchObject({ codigo: 'UNIDAD_CON_CONTRATO_ACTIVO' });
    expect(a.dice()).toContain('contrato activo');
  });

  it('la ficha: responder, y lo que no se puede', async () => {
    await ver(a, `/inmueble/${id}/unidad/${unidadId}`, { deCero: true });
    await ver(a, `/inmueble/${id}/unidad/${unidadId}/lugar`);
    await ver(a, `/inmueble/${id}/unidad/${unidadId}/ficha`);
    if (!a.opcion('Aparte')) await a.cambiar('Administración').catch((e) => anotar(a, String(e).slice(0, 200)));
    anotar(a, 'ficha abierta');
    await a.pide(() => actualizarFicha(id, unidadId, { administracion: 'APARTE', administracion_centavos: 20_000_000 }));
    await ver(a, `/inmueble/${id}/unidad/${unidadId}/ficha`, { deCero: true });
    red.cortarDespues('/ficha');
    await a.tocar('Guardar');
    anotar(a, 'ficha sin cambios');
  });

  it('las fotos del lugar: subir, foto falsa, sin señal, mover, ocultar, repetir y quitar', async () => {
    const ruta = `/inmueble/${id}/unidad/${unidadId}/fotos`;
    await ver(a, ruta, { deCero: true });
    await marcar(a, 'Sala');
    elegir('sala.jpg');
    await a.tocar('Tomar foto');
    await a.calma();
    anotar(a, 'una');
    await marcar(a, 'Cocina');
    elegir('falsa.jpg');
    await a.tocar('Tomar foto');
    await a.calma();
    anotar(a, 'falsa');
    await a.tocar('Quitar');
    elegir('cocina.jpg');
    red.cortarDespues('POST /inmuebles');
    await a.tocar('Tomar foto');
    await a.calma();
    anotar(a, 'incierta');
    await vuelveLaSenal(a);
    if (a.hayBoton('Reintentar')) await a.tocar('Reintentar');
    await a.calma();
    const ficha = await a.pide(() => obtenerFicha(id, unidadId));
    expect(ficha.fotos.map((f) => f.espacio)).toEqual(['Sala', 'Cocina']);
    await a.abrir(ruta, { deCero: true });
    await a.tocar(`foto-${ficha.fotos[1].id}`);
    await a.seguir();
    anotar(a, 'la foto');
    await a.tocar('Ponerla antes');
    anotar(a, 'movida');
    // Otro celular agregó una mientras tanto.
    await mientras(a, a, () => subirFotoFicha(id, unidadId, { ...archivo('bano.jpg') } as never, 'Baño', clave()));
    await a.tocar('Ponerla después');
    anotar(a, 'fotos desactualizadas');
    expect(red.ultima('/orden')?.respuesta ?? red.ultima('PUT ')?.respuesta).toMatchObject({ codigo: 'FOTOS_DESACTUALIZADAS' });
    await marcar(a, 'Se ve');
    elegir('bano.jpg');
    await a.tocar('Repetir la foto');
    anotar(a, 'repetida');
    await ver(a, ruta, { deCero: true });
    const ahora = await a.pide(() => obtenerFicha(id, unidadId));
    expect(ahora.fotos).toHaveLength(3);
    await a.abrir(`/inmueble/${id}/unidad/${unidadId}/foto?fotoId=${ahora.fotos[0].id}`);
    await a.tocar('Quitar la foto');
    red.cortarDespues('DELETE ');
    await contestar(a, 'Quitar');
    anotar(a, 'quitada cortada');
    await vuelveLaSenal(a);
    await pasar(50);
    anotar(a, 'quitada después');
  });

  it('se borra; la que tuvo contrato y el inmueble con unidades no, y dice por qué', async () => {
    const todas = await unidades();
    const [conContrato, copia] = ['Apto 201', 'Apto 202'].map((n) => todas.find((u) => u.nombre === n)!);
    await ver(a, `/inmueble/${id}/unidad/${conContrato.id}/editar`, { deCero: true });
    await a.tocar('Eliminar unidad');
    await contestar(a, 'Eliminar');
    anotar(a, 'eliminar con contrato');
    expect(a.dice()).toContain('esta unidad tiene contratos');
    await a.abrir(`/inmueble/${id}/unidad/${copia.id}/editar`, { deCero: true });
    red.cortarDespues('DELETE ');
    await a.tocar('Eliminar unidad');
    await contestar(a, 'Eliminar');
    anotar(a, 'eliminar cortado');
    await vuelveLaSenal(a);
    anotar(a, 'eliminar cortado, después');
    await a.tocar('Eliminar unidad');
    await contestar(a, 'Eliminar');
    expect(a.salto).toMatchObject({ como: 'dismissTo', a: { pathname: '/inmueble/[id]' } });
    await ver(a, `/inmueble/${id}/editar`, { deCero: true });
    await a.tocar('Eliminar inmueble');
    await contestar(a, 'Eliminar');
    anotar(a, 'inmueble con unidades');
  });
});
