// EA1C C1, ajustes: sin internet se dice enseguida, no a los 2 minutos. Pantallas, cliente y consultas reales; la red y
// el borde de Render son de mentira (src/pruebas/borde.ts).
import { act, type ReactTestRenderer } from 'react-test-renderer';

import LayoutInquilino from '../../app/(inquilino)/_layout';
import Asistente from '../../app/(inquilino)/asistente';
import { Esqueleto } from '../componentes/v6/Esqueleto';
import { PantallaEntrar } from '../componentes/v6/acceso/PantallaEntrar';
import { clavesContratos } from '../consultas/contratos';
import { abrirApp, pasar, sesionDe } from '../pruebas/app';
import { borde } from '../pruebas/borde';
import { llenar } from '../pruebas/datosApp';
import { DESTINOS } from '../pruebas/destinos';
import { botonDe, campoDe, pulsar, textosDe } from '../pruebas/pantallas';
import type { RolSesion } from '../sesion/tipos';

jest.mock('expo-router', () => jest.requireActual('../pruebas/app').routerConLayouts);
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));

jest.setTimeout(60_000);

const PREGUNTA = 'GET /legal/politica/version';
const dice = (raiz: ReactTestRenderer) => {
  const veces = (patron: RegExp) => textosDe(raiz).filter((t) => patron.test(t)).length;
  return {
    sinInternet: veces(/^Parece que no tienes internet/),
    botones: veces(/^Probar otra vez/),
    otros: veces(/^Estamos conectando|^No pudimos|^Sin conexión|^Reintentar|Demasiados intentos|No hay conexión/),
  };
};
const UNA_VEZ = { sinInternet: 1, botones: 1, otros: 0 };
const NADA = { sinInternet: 0, botones: 0, otros: 0 };

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-10-02T17:00:00Z') });
  borde.reiniciar();
  llenar(borde);
});
afterEach(() => jest.useRealTimers());

describe.each(Object.entries(DESTINOS))('%s sin internet', (_nombre, destino) => {
  it('lo dice antes de 15 s, una vez, y al volver la red carga sin tocar nada', async () => {
    borde.caer('sin-red');
    const { raiz } = await abrirApp(destino);
    await pasar(14);
    expect(dice(raiz)).toEqual(UNA_VEZ);
    borde.despertar();
    await pasar(26);
    expect(textosDe(raiz)).toContain(destino.cargada);
    expect(dice(raiz)).toEqual(NADA);
  });
});

describe('la red vuelve tarde', () => {
  it('pasados los 2 minutos lo sigue diciendo una vez, y carga sola', async () => {
    borde.caer('sin-red');
    const { raiz } = await abrirApp(DESTINOS.pagosArrendador);
    await pasar(10 * 60);
    expect(dice(raiz)).toEqual(UNA_VEZ);
    borde.despertar();
    await pasar(30);
    expect(textosDe(raiz)).toContain('Zoe Paz');
    expect(dice(raiz)).toEqual(NADA);
  });

  it.each([100, 300])(
    'a los %d s, con el servidor dormido: pasa a «Estamos conectando» y carga sola',
    async (segundos) => {
      borde.caer('sin-red');
      const { raiz } = await abrirApp(DESTINOS.contratos);
      await pasar(segundos);
      borde.caer(429);
      await pasar(40);
      expect(dice(raiz)).toEqual({ sinInternet: 0, botones: 0, otros: 1 });
      borde.despertar();
      await pasar(30);
      expect(textosDe(raiz)).toContain('Zoe Paz');
      expect(dice(raiz)).toEqual(NADA);
    },
  );
});

describe('con datos en pantalla', () => {
  it('los datos se quedan y lo dice la barra; al volver se va sola', async () => {
    const { raiz, cliente } = await abrirApp(DESTINOS.pagosArrendador, { despierto: true });
    await pasar(1);
    borde.caer('sin-red');
    await act(async () => void cliente.invalidateQueries({ queryKey: clavesContratos.todos }));
    await pasar(14);
    expect(textosDe(raiz)).toContain('Zoe Paz');
    expect(dice(raiz)).toEqual(UNA_VEZ);
    borde.despertar();
    await pasar(26);
    expect(textosDe(raiz)).toContain('Zoe Paz');
    expect(dice(raiz)).toEqual(NADA);
  });
});

describe('entrar', () => {
  it.each(['arrendador', 'inquilino'] as RolSesion[])(
    '%s: lo dice debajo del botón, y entra al volver la red, con un solo envío',
    async (rol) => {
      const ruta = `POST /auth/${rol}/login`;
      const { token, usuario } = sesionDe(rol);
      borde.cuando(ruta, { access_token: token, [rol]: usuario }).caer('sin-red');
      const { raiz, controlador } = await abrirApp({ pantalla: <PantallaEntrar rol={rol} /> });
      await act(async () => campoDe(raiz, 'Correo')?.props.onChangeText('marta@ejemplo.com'));
      await act(async () => campoDe(raiz, 'Contraseña')?.props.onChangeText('Clave12345'));
      await pulsar(raiz, 'Entrar');
      await pasar(14);
      expect(dice(raiz)).toEqual(UNA_VEZ);
      const textos = textosDe(raiz);
      const aviso = textos.findIndex((t) => t.startsWith('Parece que no tienes internet'));
      expect(aviso).toBeGreaterThan(textos.indexOf('Conectando…'));
      expect(borde.hechas(ruta)).toHaveLength(0);
      borde.despertar();
      await pasar(26);
      expect(borde.hechas(ruta)).toHaveLength(1);
      expect(controlador.obtener()).toMatchObject({ estado: rol });
    },
  );
});

describe('donde no hay una Pantalla que lo diga', () => {
  it('el chat lo dice en su burbuja y manda la pregunta, una vez, al volver la red', async () => {
    borde.cuando('POST /asistente/mensaje', { respuesta: 'Vas al día.' }).caer('sin-red');
    const { raiz } = await abrirApp({
      rol: 'inquilino',
      grupo: LayoutInquilino,
      nombre: 'asistente',
      pantalla: <Asistente />,
    });
    await act(async () => campoDe(raiz, 'Escribe tu pregunta')?.props.onChangeText('¿Cómo voy?'));
    await act(async () => botonDe(raiz, 'Enviar pregunta').props.onPress());
    await pasar(14);
    expect(dice(raiz)).toEqual(UNA_VEZ);
    borde.despertar();
    await pulsar(raiz, 'Probar otra vez');
    await pasar(3);
    expect(borde.hechas('POST /asistente/mensaje')).toHaveLength(1);
    expect(dice(raiz)).toEqual(NADA);
  });

  it('una lista que carga suelta (en una hoja) lo dice ella misma', async () => {
    // Lo que espera es el perfil, que pide el layout del rol.
    borde.caer('sin-red');
    const { raiz } = await abrirApp({ ...DESTINOS.contratos, pestanas: undefined, pantalla: <Esqueleto /> });
    await pasar(14);
    expect(dice(raiz)).toEqual(UNA_VEZ);
    borde.despertar().olvidar();
    await pulsar(raiz, 'Probar otra vez');
    await pasar(1);
    expect(borde.hechas(PREGUNTA)).toHaveLength(1);
    expect(dice(raiz)).toEqual(NADA);
  });
});

describe('«Probar otra vez»', () => {
  it('pregunta en ese momento, sin esperar la pausa', async () => {
    borde.caer('sin-red');
    const { raiz } = await abrirApp(DESTINOS.contratos);
    await pasar(32);
    borde.despertar().olvidar();
    await pulsar(raiz, 'Probar otra vez');
    await pasar(1);
    expect(borde.hechas(PREGUNTA)).toHaveLength(1);
    expect(textosDe(raiz)).toContain('Zoe Paz');
  });

  it('si sigue sin red, muestra que lo está intentando y lo vuelve a decir', async () => {
    borde.caer('sin-red');
    const { raiz } = await abrirApp(DESTINOS.contratos);
    await pasar(14);
    await pulsar(raiz, 'Probar otra vez');
    expect(dice(raiz)).toEqual({ sinInternet: 0, botones: 0, otros: 1 });
    await pasar(14);
    expect(dice(raiz)).toEqual(UNA_VEZ);
  });
});

describe('cuándo NO es falta de internet', () => {
  it.each([429, 502, 503, 504, 'cuelga'] as const)('con «%s» no lo dice nunca', async (tropiezo) => {
    borde.caer(tropiezo);
    const { raiz } = await abrirApp(DESTINOS.contratos);
    for (let s = 0; s < 150; s += 5) {
      await pasar(5);
      expect(dice(raiz).sinInternet).toBe(0);
    }
  });

  it('una falla de red suelta entre respuestas del borde tampoco cuenta', async () => {
    borde.tropezar('sin-red', 429, 'sin-red', 429, 'sin-red').caer(429);
    const { raiz } = await abrirApp(DESTINOS.contratos);
    for (let s = 0; s < 115; s += 5) {
      await pasar(5);
      expect(dice(raiz)).toEqual({ sinInternet: 0, botones: 0, otros: 1 });
    }
  });
});
