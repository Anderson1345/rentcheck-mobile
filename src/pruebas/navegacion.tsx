// expo-router de mentira para las pruebas de pantallas:
//   jest.mock('expo-router', () => jest.requireActual('../pruebas/navegacion').routerFalso);
import { Text } from 'react-native';

export const navegacion = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  dismissTo: jest.fn(),
  params: {} as Record<string, string | undefined>,
  /** `false`: se llegó por un aviso o un enlace y no hay pantalla anterior. */
  puedeVolver: true,
  reiniciar(params: Record<string, string | undefined> = {}) {
    for (const f of [this.push, this.replace, this.back, this.dismissTo]) f.mockReset();
    this.params = params;
    this.puedeVolver = true;
  },
};

const router = {
  push: navegacion.push,
  replace: navegacion.replace,
  back: navegacion.back,
  dismissTo: navegacion.dismissTo,
  navigate: navegacion.push,
  canGoBack: () => navegacion.puedeVolver,
};

export const routerFalso = {
  useRouter: () => router,
  useLocalSearchParams: () => navegacion.params,
  useFocusEffect: () => undefined,
  useNavigation: () => ({ addListener: () => () => undefined, dispatch: jest.fn() }),
  usePathname: () => '/',
  Redirect: ({ href }: { href: unknown }) => <Text>{`redirige:${JSON.stringify(href)}`}</Text>,
};
