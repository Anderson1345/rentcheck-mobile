import { rutaInicioPorRol } from '../rutaInicio';

// El proyecto no incluye los tipos de Node: se declara solo lo que esta prueba usa.
declare const __dirname: string;
const { existsSync, readdirSync } = jest.requireActual<{
  existsSync(ruta: string): boolean;
  readdirSync(ruta: string): string[];
}>('fs');
const { join } = jest.requireActual<{ join(...partes: string[]): string }>('path');

describe('rutaInicioPorRol: la única fuente de "inicio por rol"', () => {
  it('arrendador → /panel, inquilino → /mi-panel', () => {
    expect(rutaInicioPorRol('arrendador')).toBe('/panel');
    expect(rutaInicioPorRol('inquilino')).toBe('/mi-panel');
  });

  it('sin sesión (o cargando) → la bienvenida: /', () => {
    expect(rutaInicioPorRol('anonimo')).toBe('/');
    expect(rutaInicioPorRol('cargando')).toBe('/');
  });
});

// Las rutas de inicio deben existir de verdad y no pisar la bienvenida (RP13-A): los grupos de rol NO
// tienen una ruta "/" propia (un index ahí chocaría con (auth)/index y la URL del guard quedaría ambigua).
describe('estructura real de app/: las rutas de inicio existen y no hay "/" duplicado', () => {
  const app = join(__dirname, '..', '..', '..', 'app');
  const hay = (...partes: string[]) =>
    ['.tsx', '.ts', '.js'].some((ext) => existsSync(join(app, ...partes) + ext));

  it('/panel y /mi-panel son pantallas reales de cada grupo', () => {
    expect(hay('(arrendador)', '(pestanas)', 'panel')).toBe(true);
    expect(hay('(inquilino)', '(pestanas)', 'mi-panel')).toBe(true);
  });

  it('la bienvenida (/) vive en (auth)/index; ningún otro grupo define un index que la pise', () => {
    expect(hay('(auth)', 'index')).toBe(true);
    for (const grupo of ['(arrendador)', '(inquilino)']) {
      expect(hay(grupo, 'index')).toBe(false);
      expect(hay(grupo, '(pestanas)', 'index')).toBe(false);
    }
    // Nada en la raíz de app/ define "/" tampoco.
    expect(hay('index')).toBe(false);
  });

  it('+not-found existe para los enlaces realmente inexistentes', () => {
    expect(readdirSync(app).some((f) => f.startsWith('+not-found'))).toBe(true);
  });
});
