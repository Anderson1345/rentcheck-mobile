// C8: «Volver» (escrito, el del teléfono, o tocar por fuera de una hoja) no pierde lo escrito sin preguntar.
import { type ReactElement, useState } from 'react';
import { BackHandler, Modal, Text, TextInput } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { CampoDinero } from '../../CampoDinero';
import { CampoTexto } from '../../CampoTexto';
import { CabeceraTitulo } from '../Cabeceras';
import { HojaInferior } from '../HojaInferior';
import { Pantalla } from '../Pantalla';
import { RespuestaPuesta } from '../RespuestaPuesta';

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return { useFocusEffect: (efecto: () => () => void) => useEffect(efecto, [efecto]) };
});
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const PREGUNTA = '¿Salir sin guardar?';
const salir = jest.fn();
let atras: (() => boolean | null | undefined) | null = null;
beforeEach(() => {
  salir.mockClear();
  atras = null;
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, alTocar) => {
    atras = alTocar as () => boolean;
    return { remove: () => (atras = null) } as never;
  });
});

async function montar(elemento: ReactElement): Promise<ReactTestRenderer> {
  let raiz!: ReactTestRenderer;
  await act(async () => {
    raiz = create(elemento);
  });
  return raiz;
}
const tocar = (raiz: ReactTestRenderer, etiqueta: string) =>
  act(async () =>
    raiz.root
      .findAll((n) => typeof n.props.onPress === 'function' && n.props.accessibilityLabel === etiqueta)
      .at(-1)!
      .props.onPress(),
  );
const escribir = (raiz: ReactTestRenderer, texto: string) =>
  act(async () => raiz.root.findAllByType(TextInput)[0].props.onChangeText(texto));
const pregunta = (raiz: ReactTestRenderer) =>
  raiz.root.findAllByType(Text).some((t) => t.props.children === PREGUNTA);

function Prueba({ inicial = '', conBorrador = false, guardado = false }) {
  const [nombre, setNombre] = useState(inicial);
  return (
    <Pantalla
      conBorrador={conBorrador}
      guardado={guardado}
      cabecera={<CabeceraTitulo titulo="Tus datos" onVolver={salir} />}
    >
      <CampoTexto etiqueta="Nombre" valor={nombre} onCambio={setNombre} />
    </Pantalla>
  );
}

it('sin escribir nada sale de una vez, y el atrás del teléfono sigue como siempre', async () => {
  const raiz = await montar(<Prueba inicial="Ana" />);
  expect(atras).toBeNull();
  await tocar(raiz, 'Volver');
  expect(salir).toHaveBeenCalledTimes(1);
});

it('con algo escrito pregunta: «Seguir aquí» lo conserva y «Salir sin guardar» sale', async () => {
  const raiz = await montar(<Prueba />);
  await escribir(raiz, 'Ana');
  await tocar(raiz, 'Volver');
  expect(salir).not.toHaveBeenCalled();
  expect(pregunta(raiz)).toBe(true);
  await tocar(raiz, 'Seguir aquí');
  expect(pregunta(raiz)).toBe(false);
  expect(raiz.root.findByType(TextInput).props.value).toBe('Ana');
  await tocar(raiz, 'Volver');
  await tocar(raiz, 'Salir sin guardar');
  expect(salir).toHaveBeenCalledTimes(1);
});

it('el atrás del teléfono pregunta igual', async () => {
  const raiz = await montar(<Prueba />);
  await escribir(raiz, 'Ana');
  let atendido: boolean | null | undefined;
  await act(async () => {
    atendido = atras?.();
  });
  expect(atendido).toBe(true);
  expect(pregunta(raiz)).toBe(true);
  expect(salir).not.toHaveBeenCalled();
});

it('si se deja como estaba, no pregunta', async () => {
  const raiz = await montar(<Prueba inicial="Ana" />);
  await escribir(raiz, 'Ana María');
  await escribir(raiz, 'Ana');
  await tocar(raiz, 'Volver');
  expect(salir).toHaveBeenCalledTimes(1);
});

it('con borrador no pregunta', async () => {
  const raiz = await montar(<Prueba conBorrador />);
  await escribir(raiz, 'Ana');
  await tocar(raiz, 'Volver');
  expect(salir).toHaveBeenCalledTimes(1);
});

it('después de guardar no pregunta; si vuelve a escribir, sí', async () => {
  const raiz = await montar(<Prueba />);
  await escribir(raiz, 'Ana');
  await act(async () => raiz.update(<Prueba guardado />));
  await tocar(raiz, 'Volver');
  expect(salir).toHaveBeenCalledTimes(1);
  await escribir(raiz, 'Ana María');
  await tocar(raiz, 'Volver');
  expect(salir).toHaveBeenCalledTimes(1);
  expect(pregunta(raiz)).toBe(true);
});

it('lo escrito en una respuesta que ya se cerró también cuenta', async () => {
  function ConRespuesta() {
    const [valor, setValor] = useState<number | null>(100_000_00);
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Anotar un pago" onVolver={salir} />}>
        <RespuestaPuesta pregunta="Recibiste" respuesta="$100.000" conListo>
          {() => <CampoDinero etiqueta="Recibiste" valorCentavos={valor} onCambio={setValor} />}
        </RespuestaPuesta>
      </Pantalla>
    );
  }
  const raiz = await montar(<ConRespuesta />);
  await tocar(raiz, 'Recibiste $100.000. Cambiar');
  await escribir(raiz, '80.000');
  await tocar(raiz, 'Listo, Recibiste');
  expect(raiz.root.findAllByType(TextInput)).toHaveLength(0);
  await tocar(raiz, 'Volver');
  expect(pregunta(raiz)).toBe(true);
});

it('una hoja con algo escrito pregunta al tocar por fuera y con el atrás; vacía, se cierra', async () => {
  const cerrar = jest.fn();
  function Hoja() {
    const [motivo, setMotivo] = useState('');
    return (
      <HojaInferior visible onCerrar={cerrar} accessibilityLabel="Rechazar">
        <CampoTexto etiqueta="Motivo" valor={motivo} onCambio={setMotivo} />
      </HojaInferior>
    );
  }
  const raiz = await montar(<Hoja />);
  await tocar(raiz, 'Cerrar hoja');
  expect(cerrar).toHaveBeenCalledTimes(1);
  await escribir(raiz, 'No llegó');
  await act(async () => raiz.root.findAllByType(Modal)[0].props.onRequestClose());
  expect(cerrar).toHaveBeenCalledTimes(1);
  expect(pregunta(raiz)).toBe(true);
  await tocar(raiz, 'Salir sin guardar');
  expect(cerrar).toHaveBeenCalledTimes(2);
});
