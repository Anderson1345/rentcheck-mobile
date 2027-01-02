import { crearClienteApi } from '../cliente';
import { crearConexion } from '../conexion';
import { armarFormulario, unirPartes } from '../multipart';

const mockDisco = new Map<string, Uint8Array>();
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'file:///cache' },
  File: class {
    uri: string;
    constructor(...p: string[]) {
      this.uri = p.join('/');
    }
    get exists() {
      return mockDisco.has(this.uri);
    }
    bytes = async () => {
      const b = mockDisco.get(this.uri);
      if (!b) throw new Error('no está');
      return b;
    };
    write = (b: Uint8Array) => void mockDisco.set(this.uri, b);
    delete = () => void mockDisco.delete(this.uri);
  },
}));
jest.mock('expo-file-system/legacy', () => ({ FileSystemUploadType: { BINARY_CONTENT: 0, MULTIPART: 1 } }));
const texto = (b: Uint8Array) => String.fromCharCode(...b);
const FOTO = { uri: 'file:///a.jpg', name: 'ficha.jpg', type: 'image/jpeg' };
const MINI = { uri: 'file:///m.jpg', name: 'miniatura.jpg', type: 'image/jpeg' };

beforeEach(() => {
  mockDisco.clear();
  mockDisco.set(FOTO.uri, new Uint8Array([0xff, 0xd8, 13, 10, 0]));
  mockDisco.set(MINI.uri, new Uint8Array([0xff, 0xd8, 1]));
});

it('une los textos y los archivos byte por byte', () => {
  const r = unirPartes('X', { espacio: 'Sala' }, [
    { campo: 'foto', nombre: 'a.jpg', tipo: 'image/jpeg', bytes: new Uint8Array([0xff, 13, 10]) },
  ]);
  expect(texto(r)).toBe(
    '--X\r\nContent-Disposition: form-data; name="espacio"\r\n\r\nSala\r\n' +
      '--X\r\nContent-Disposition: form-data; name="foto"; filename="a.jpg"\r\nContent-Type: image/jpeg\r\n\r\n\u00ff\r\n\r\n' +
      '--X--\r\n',
  );
});

it('deja el cuerpo en un archivo y lo borra al terminar', async () => {
  const armado = await armarFormulario({}, [{ campo: 'foto', archivo: FOTO }]);
  expect(mockDisco.has(armado.uri)).toBe(true);
  expect(armado.tipoContenido).toMatch(/^multipart\/form-data; boundary=rentcheck/);
  armado.borrar();
  expect(mockDisco.has(armado.uri)).toBe(false);
});

describe('subir con otro archivo', () => {
  const subir = jest.fn(async (..._: unknown[]) => ({ status: 201, body: '{}' }));
  const cliente = () => {
    const conexion = crearConexion();
    conexion.respondio();
    return crearClienteApi({
      baseUrl: 'https://x.test',
      obtenerToken: () => 't',
      conexion,
      subirImpl: subir as never,
      infoImpl: async () => ({ exists: true, size: 5 }),
    });
  };
  beforeEach(() => subir.mockClear());

  it('manda los dos en un solo cuerpo, con su clave, y no deja nada en el teléfono', async () => {
    await cliente().subirArchivo('/fotos', 'foto', FOTO, { espacio: 'Sala' }, {
      encabezados: { 'Idempotency-Key': 'k' },
      otro: { campo: 'miniatura', archivo: MINI },
    });
    const [, uri, opciones] = subir.mock.calls[0] as unknown as [string, string, { headers: Record<string, string>; fieldName?: string }];
    expect(uri).toMatch(/\.subida$/);
    expect(opciones.headers).toMatchObject({ 'Idempotency-Key': 'k', Authorization: 'Bearer t' });
    expect(opciones.headers['Content-Type']).toMatch(/^multipart/);
    expect(opciones.fieldName).toBeUndefined();
    expect([...mockDisco.keys()].filter((k) => k.endsWith('.subida'))).toEqual([]);
  });

  it('si no se puede armar, la foto sube sola como siempre', async () => {
    mockDisco.delete(MINI.uri);
    await cliente().subirArchivo('/fotos', 'foto', FOTO, {}, { otro: { campo: 'miniatura', archivo: MINI } });
    expect(subir.mock.calls[0][1]).toBe(FOTO.uri);
    expect(subir.mock.calls[0][2]).toMatchObject({ fieldName: 'foto' });
  });
});
