// Recordatorio de cobro por WhatsApp (P1-A2): useRecordatorio, el de Cobrar y el asistente, abre wa.me con el mensaje; solo en el horario de la Ley 2300 de 2023 (lun–vie
// 7 a. m.–7 p. m., sáb 8 a. m.–3 p. m., sin domingos ni festivos), una vez al día por contrato y con un
// teléfono válido. Linking, la API y el llavero son dobles; el reloj se fija en cada prueba (por defecto
// viernes 2 de octubre de 2026, 12:00 en Bogotá: dentro de horario).
import * as SecureStore from 'expo-secure-store';
import { Linking, Pressable, Text } from 'react-native';
import { act } from 'react-test-renderer';

import {
  AvisoFueraDeHorario,
  NotaRecordatorio,
  TEXTO_NOTA_RECORDATORIO,
  useAhora,
} from '../componentes/v6/Recordatorio';
import { reiniciarRegistroEnMemoria } from '../cobro/registro';
import { TEXTO_FUERA_DE_HORARIO } from '../cobro/horario';
import { useRecordatorio } from '../cobro/useRecordatorio';
import type { DatosRecordatorio } from '../cobro/whatsapp';
import { botonDe, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';

jest.setTimeout(60_000);

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-secure-store', () => {
  const datos = new Map<string, string>();
  return {
    __datos: datos,
    getItemAsync: jest.fn(async (clave: string) => datos.get(clave) ?? null),
    setItemAsync: jest.fn(async (clave: string, valor: string) => {
      datos.set(clave, valor);
    }),
  };
});

const llavero = SecureStore as unknown as { __datos: Map<string, string> };

type Raiz = Awaited<ReturnType<typeof renderizarPantalla>>['raiz'];

const DATOS: DatosRecordatorio = {
  nombreInquilino: 'Andrés Villa',
  lugar: 'Apto 501, Los Almendros',
  cantidad: 1,
  totalPendienteCentavos: 150_000_000,
  periodoMasAntiguo: '2026-09-01',
  fechaLimiteMasAntiguo: '2026-09-05',
};

const MENSAJE_UN_PERIODO =
  'Hola Andrés, te escribo por el arriendo de Apto 501, Los Almendros. Según mis registros, el período de septiembre de 2026 ($1.500.000) venció el 5 de septiembre de 2026. ¿Me confirmas cuándo podrás pagarlo? Si ya lo pagaste, envíame el comprobante desde la app. ¡Gracias!';
const URL_UN_PERIODO = `https://wa.me/573001234567?text=${encodeURIComponent(MENSAJE_UN_PERIODO)}`;
const YA_ENVIADO = 'ya_enviado';
const SIN_TELEFONO = 'sin_telefono';

/** Lo mínimo que hace una pantalla con las reglas: un botón, el motivo del bloqueo y el fallo. */
function BotonDePrueba({ telefono, datos }: { telefono: string; datos: DatosRecordatorio }) {
  const ahora = useAhora();
  const { escribir, motivo, bloqueado, fallo } = useRecordatorio({
    contratoId: 'm1',
    telefono,
    datos: () => datos,
    ahora,
  });
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: bloqueado }}
        onPress={() => void escribir()}
      >
        <Text>Recordar por WhatsApp</Text>
      </Pressable>
      {motivo ? <Text>{motivo}</Text> : null}
      {motivo === 'fuera_de_horario' ? <AvisoFueraDeHorario /> : null}
      {fallo ? <Text>No pudimos abrir WhatsApp.</Text> : null}
    </>
  );
}

const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 15));
  });

const montar = async (datos: Partial<DatosRecordatorio> = {}, telefono = '300 123 4567') => {
  const montado = await renderizarPantalla(
    <BotonDePrueba telefono={telefono} datos={{ ...DATOS, ...datos }} />,
  );
  await esperar();
  return montado;
};

const deshabilitado = (raiz: Raiz) =>
  botonDe(raiz, 'Recordar por WhatsApp').props.accessibilityState.disabled === true;
const tocar = async (raiz: Raiz) => {
  await act(async () => {
    botonDe(raiz, 'Recordar por WhatsApp').props.onPress();
  });
  await esperar();
};

let abrir: jest.SpyInstance;

beforeEach(() => {
  jest.restoreAllMocks();
  llavero.__datos.clear();
  reiniciarRegistroEnMemoria();
  fijarReloj();
  // Linking.openURL ya es un doble de jest-expo: se vacía para no arrastrar llamadas de otras pruebas.
  abrir = jest.spyOn(Linking, 'openURL').mockReset().mockResolvedValue(undefined);
});
afterEach(restaurarReloj);

describe('botón "Recordar por WhatsApp" (contrato con mora)', () => {
  it('dentro de horario y sin envío previo: habilitado y abre exactamente la URL esperada', async () => {
    const { raiz } = await montar();
    expect(deshabilitado(raiz)).toBe(false);
    await tocar(raiz);
    expect(abrir).toHaveBeenCalledTimes(1);
    expect(abrir).toHaveBeenCalledWith(URL_UN_PERIODO);
  });

  it('guarda el día del recordatorio y el segundo toque del mismo día queda deshabilitado', async () => {
    const { raiz } = await montar();
    await tocar(raiz);
    expect(llavero.__datos.get('rentcheck_recordatorio_m1')).toBe('2026-10-02');
    expect(deshabilitado(raiz)).toBe(true);
    expect(textosDe(raiz)).toContain(YA_ENVIADO);
    // Aunque algo llamara al manejador, no se abre otra vez.
    await tocar(raiz);
    expect(abrir).toHaveBeenCalledTimes(1);
  });

  it('un recordatorio de ayer no impide el de hoy', async () => {
    llavero.__datos.set('rentcheck_recordatorio_m1', '2026-10-01');
    const { raiz } = await montar();
    expect(deshabilitado(raiz)).toBe(false);
    expect(textosDe(raiz)).not.toContain(YA_ENVIADO);
  });

  it('uno de hoy ya registrado (otra sesión) lo deshabilita desde el inicio', async () => {
    llavero.__datos.set('rentcheck_recordatorio_m1', '2026-10-02');
    const { raiz } = await montar();
    expect(deshabilitado(raiz)).toBe(true);
    expect(textosDe(raiz)).toContain(YA_ENVIADO);
    await tocar(raiz);
    expect(abrir).not.toHaveBeenCalled();
  });

  it('con varios períodos vencidos, el mensaje trae cantidad y total pendiente', async () => {
    const { raiz } = await montar({
      cantidad: 3,
      totalPendienteCentavos: 420_000_000,
      periodoMasAntiguo: '2026-07-01',
      fechaLimiteMasAntiguo: '2026-07-05',
    });
    await tocar(raiz);
    const url = abrir.mock.calls[0][0] as string;
    const texto = decodeURIComponent(url.split('?text=')[1]);
    expect(texto).toContain('tienes 3 períodos vencidos por un total de $4.200.000');
    expect(texto).toContain(
      'el más antiguo es el de julio de 2026, que venció el 5 de julio de 2026',
    );
  });

  it('un inquilino sin nombre en el contrato no rompe el saludo', async () => {
    const { raiz } = await montar({ nombreInquilino: '' });
    await tocar(raiz);
    const texto = decodeURIComponent((abrir.mock.calls[0][0] as string).split('?text=')[1]);
    expect(texto.startsWith('Hola, te escribo por el arriendo de Apto 501, Los Almendros.')).toBe(
      true,
    );
  });

  it('si WhatsApp no se puede abrir, lo dice y no cuenta como recordatorio enviado', async () => {
    abrir.mockRejectedValueOnce(new Error('no hay app'));
    const { raiz } = await montar();
    await tocar(raiz);
    expect(textosDe(raiz)).toContain('No pudimos abrir WhatsApp.');
    expect(llavero.__datos.get('rentcheck_recordatorio_m1')).toBeUndefined();
    expect(deshabilitado(raiz)).toBe(false);
  });
});

describe('sin teléfono válido', () => {
  it.each([[''], ['   '], ['12345'], ['abc']])(
    'teléfono %p: deshabilitado con el motivo',
    async (tel) => {
      const { raiz } = await montar({}, tel);
      expect(deshabilitado(raiz)).toBe(true);
      expect(textosDe(raiz)).toContain(SIN_TELEFONO);
      await tocar(raiz);
      expect(abrir).not.toHaveBeenCalled();
    },
  );
});

describe('Ley 2300 de 2023: horario de contacto', () => {
  it('domingo: deshabilitado, con el texto de la ley, y no abre WhatsApp', async () => {
    restaurarReloj();
    fijarReloj('2026-10-04T17:00:00Z'); // domingo 12:00 en Bogotá
    const { raiz } = await montar();
    expect(deshabilitado(raiz)).toBe(true);
    expect(textosDe(raiz)).toContain(TEXTO_FUERA_DE_HORARIO);
    await tocar(raiz);
    expect(abrir).not.toHaveBeenCalled();
  });

  it('festivo (lunes 12 de octubre de 2026): deshabilitado', async () => {
    restaurarReloj();
    fijarReloj('2026-10-12T17:00:00Z');
    const { raiz } = await montar();
    expect(deshabilitado(raiz)).toBe(true);
    expect(textosDe(raiz)).toContain(TEXTO_FUERA_DE_HORARIO);
  });

  it('viernes 19:00: deshabilitado; viernes 18:59: habilitado', async () => {
    restaurarReloj();
    fijarReloj('2026-10-10T00:00:00Z'); // 19:00 en Bogotá
    expect(deshabilitado((await montar()).raiz)).toBe(true);
    restaurarReloj();
    fijarReloj('2026-10-09T23:59:00Z'); // 18:59 en Bogotá
    expect(deshabilitado((await montar()).raiz)).toBe(false);
  });
});

it('la nota de cortesía dice que no sustituye asesoría legal', async () => {
  const { raiz } = await renderizarPantalla(<NotaRecordatorio />);
  expect(TEXTO_NOTA_RECORDATORIO).toBe('Recordatorio de cortesía; no sustituye asesoría legal.');
  expect(textosDe(raiz)).toEqual([TEXTO_NOTA_RECORDATORIO]);
});
