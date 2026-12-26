import { dibujoDeArreglo, nombreDeArreglo, textoArreglosAbiertos } from '../presentacion';

describe('dibujo de un arreglo', () => {
  it.each([
    ['El calentador no prende', 'calentador'],
    ['No sirve el citófono', 'timbre'],
    ['Se fue la luz del patio', 'bombillo'],
    ['Hay HUMEDAD en el techo', 'gota'],
    ['La llave del lavamanos gotea.', 'grifo'],
    ['La ducha no sale', 'tina'],
    ['Se dañó la puerta', 'puerta'],
    ['La cerradura quedó floja', 'candado'],
    ['Hay que pintar la sala', 'rodillo'],
    ['La estufa no enciende', 'cocina'],
    ['Algo suena raro por la noche', 'herramientas'],
    ['', 'herramientas'],
  ])('%s → %s', (descripcion, dibujo) => {
    expect(dibujoDeArreglo(descripcion)).toBe(dibujo);
  });
});

describe('cuántos arreglos', () => {
  const a = (
    estado: 'PENDIENTE' | 'EN_PROCESO' | 'RESUELTO',
    urgencia: 'ALTO' | 'MEDIO' | 'BAJO' = 'BAJO',
  ) => ({ estado, urgencia });

  it('no cuenta los terminados y nombra lo urgente', () => {
    expect(textoArreglosAbiertos([])).toEqual({ texto: 'Nada por arreglar', urgente: false });
    expect(textoArreglosAbiertos([a('RESUELTO', 'ALTO')])).toEqual({
      texto: 'Nada por arreglar',
      urgente: false,
    });
    expect(textoArreglosAbiertos([a('PENDIENTE'), a('PENDIENTE')]).texto).toBe('2 sin empezar');
    expect(textoArreglosAbiertos([a('EN_PROCESO')]).texto).toBe('1 en arreglo');
    expect(
      textoArreglosAbiertos([a('PENDIENTE', 'ALTO'), a('EN_PROCESO'), a('RESUELTO')]),
    ).toEqual({ texto: '2 por hacer, 1 urgente', urgente: true });
  });
});

describe('nombreDeArreglo', () => {
  it.each([
    ['El citófono no suena', 'Citófono'],
    ['Se fundió el bombillo del pasillo', 'Bombillo'],
    ['Está flojo', 'Está flojo'],
    ['Quedó flojo un gancho de la ropa', 'Quedó flojo un…'],
    ['Supercalifragilisticoespialidoso', 'Supercalifragilist…'],
  ])('«%s» se llama «%s»', (descripcion, nombre) => {
    expect(nombreDeArreglo({ descripcion })).toBe(nombre);
  });
});
