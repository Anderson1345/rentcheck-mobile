import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { ErrorSinConexion, ErrorTimeout } from '../../../api/cliente';
import { AvisoSinConexion } from '../AvisoSinConexion';

const clientes: QueryClient[] = [];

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
  const consultar = (clave: string, responder: () => Promise<unknown>) =>
    act(async () => {
      await cliente.fetchQuery({ queryKey: [clave], queryFn: responder }).catch(() => undefined);
      await new Promise<void>((r) => setTimeout(r, 5));
    });
  const visible = () =>
    raiz.root.findAll((n) => n.props.testID === 'barra-sin-conexion').length > 0;
  return { consultar, visible };
}

const falla = (error: Error) => async () => {
  throw error;
};

afterEach(() => clientes.splice(0).forEach((c) => c.clear()));

it('aparece con datos a la vista cuando una consulta falla sin conexión y se va cuando otra funciona', async () => {
  const { consultar, visible } = crear(true);
  await consultar('panel', async () => 1);
  expect(visible()).toBe(false);
  await consultar('panel', falla(new ErrorSinConexion()));
  expect(visible()).toBe(true);
  await consultar('inmuebles', async () => 2);
  expect(visible()).toBe(false);
});

it('sin datos no aparece: la pantalla ya muestra el error con Reintentar', async () => {
  const { consultar, visible } = crear(false);
  await consultar('panel', falla(new ErrorSinConexion()));
  expect(visible()).toBe(false);
});

it('otros errores no son falta de señal', async () => {
  const { consultar, visible } = crear(true);
  await consultar('panel', falla(new ErrorTimeout()));
  expect(visible()).toBe(false);
});
