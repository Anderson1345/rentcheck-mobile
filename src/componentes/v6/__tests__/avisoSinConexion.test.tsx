import { QueryClient, QueryClientProvider, QueryObserver } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { ErrorApi, ErrorSinConexion, ErrorTimeout } from '../../../api/cliente';
import { AvisoSinConexion } from '../AvisoSinConexion';

const clientes: QueryClient[] = [];
const sueltas: (() => void)[] = [];

function crear(hayDatos: boolean) {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  clientes.push(cliente);
  let raiz!: ReactTestRenderer;
  act(() => {
    raiz = create(
      <QueryClientProvider client={cliente}>
        <AvisoSinConexion hayDatos={hayDatos} />
      </QueryClientProvider>,
    );
  });
  /** Como una pantalla: la consulta queda a la vista (observada) mientras dura la prueba. */
  const consultar = (clave: string, responder: () => Promise<unknown>, aLaVista = true) =>
    act(async () => {
      if (aLaVista) {
        const observador = new QueryObserver(cliente, { queryKey: [clave], queryFn: responder });
        sueltas.push(observador.subscribe(() => undefined));
      } else {
        await cliente.fetchQuery({ queryKey: [clave], queryFn: responder }).catch(() => undefined);
      }
      await new Promise<void>((r) => setTimeout(r, 5));
    });
  const visible = () =>
    raiz.root.findAll((n) => n.props.testID === 'barra-sin-conexion').length > 0;
  return { consultar, visible };
}

const falla = (error: Error) => async () => {
  throw error;
};

afterEach(() => {
  sueltas.splice(0).forEach((soltar) => soltar());
  clientes.splice(0).forEach((c) => c.clear());
});

it('aparece con datos a la vista cuando una consulta falla sin conexión y se va cuando otra funciona', async () => {
  const { consultar, visible } = crear(true);
  await consultar('panel', async () => 1);
  expect(visible()).toBe(false);
  await consultar('panel', falla(new ErrorSinConexion()));
  expect(visible()).toBe(true);
  await consultar('inmuebles', async () => 2);
  expect(visible()).toBe(false);
});

it('sin datos no aparece: la pantalla ya muestra el error con Probar otra vez', async () => {
  const { consultar, visible } = crear(false);
  await consultar('panel', falla(new ErrorSinConexion()));
  expect(visible()).toBe(false);
});

it('que nadie conteste también es falta de conexión; un error del servidor, no', async () => {
  const { consultar, visible } = crear(true);
  await consultar('panel', falla(new ErrorTimeout()));
  expect(visible()).toBe(true);

  const otra = crear(true);
  await otra.consultar('panel', falla(new ErrorApi({ status: 500, codigo: 'X', mensaje: '' })));
  expect(otra.visible()).toBe(false);
});

it('lo que falló en una pantalla que ya se cerró no cuenta en esta', async () => {
  const { consultar, visible } = crear(true);
  await consultar('de-otra-pantalla', falla(new ErrorSinConexion()), false);
  expect(visible()).toBe(false);
});
