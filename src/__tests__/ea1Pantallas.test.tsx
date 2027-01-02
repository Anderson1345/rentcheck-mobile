// EA1 A12 y EA2 B9: todas las pantallas nuevas, una por una: sin conexión lo dicen y se puede reintentar o seguir escribiendo, y
// si se llegó por un aviso (sin pantalla anterior) volver lleva a otra parte, nunca se queda ahí. Con letra grande y 360.
import type { ComponentType } from 'react';
import { Dimensions } from 'react-native';
import { act } from 'react-test-renderer';

import { ErrorSinConexion } from '../api/cliente';
import { ContratoSeleccionadoProvider } from '../inquilino/ContratoSeleccionado';
import { crearToken } from '../pruebas/crearToken';
import { navegacion } from '../pruebas/navegacion';
import { hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';
import { servidor } from '../pruebas/servidor';

const mockLlavero = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockLlavero.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockLlavero.set(k, v),
  deleteItemAsync: async (k: string) => void mockLlavero.delete(k),
}));
jest.mock('expo-router', () => jest.requireActual('../pruebas/navegacion').routerFalso);
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: jest.requireActual('../pruebas/servidor').servidor.api,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../componentes/v6/vibrar', () => ({ vibrarExito: jest.fn(), vibrarAdvertencia: jest.fn() }));
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));

// Caminos largos: con el PC ocupado, el primero pasa de los 5 s de siempre y arrastra a los demás.
jest.setTimeout(30_000);

const PANTALLAS = [
  '(arrendador)/avisos-celular',
  '(arrendador)/bloqueados',
  '(arrendador)/contrato/[id]/acta',
  '(arrendador)/contrato/[id]/acuerdo',
  '(arrendador)/contrato/[id]/al-dia',
  '(arrendador)/contrato/[id]/anular-paz',
  '(arrendador)/contrato/[id]/anular-recibo',
  '(arrendador)/contrato/[id]/cambiar',
  '(arrendador)/contrato/[id]/carta',
  '(arrendador)/contrato/[id]/cartas',
  '(arrendador)/contrato/[id]/cierre',
  '(arrendador)/contrato/[id]/como-termina',
  '(arrendador)/contrato/[id]/comparar',
  '(arrendador)/contrato/[id]/decidir',
  '(arrendador)/contrato/[id]/entrega',
  '(arrendador)/contrato/[id]/expediente',
  '(arrendador)/contrato/[id]/guardar-carta',
  '(arrendador)/contrato/[id]/historia',
  '(arrendador)/contrato/[id]/hoja-empresa',
  '(arrendador)/contrato/[id]/mes/[periodo]',
  '(arrendador)/contrato/[id]/otros-cobros',
  '(arrendador)/contrato/[id]/pago-recibo',
  '(arrendador)/contrato/[id]/papeles',
  '(arrendador)/contrato/[id]/paz-completo',
  '(arrendador)/contrato/[id]/proponer-acuerdo',
  '(arrendador)/contrato/[id]/saldo',
  '(arrendador)/contrato/[id]/servicio',
  '(arrendador)/contrato/[id]/subir-recibo',
  '(arrendador)/contrato/existente',
  '(arrendador)/contrato/ya-vive',
  '(arrendador)/contratos-terminados',
  '(arrendador)/de-quien',
  '(arrendador)/enlaces',
  '(arrendador)/inmueble/[id]/compartido',
  '(arrendador)/inmueble/[id]/compartidos',
  '(arrendador)/inmueble/[id]/regla',
  '(arrendador)/inmueble/[id]/repartir',
  '(arrendador)/inmueble/[id]/unidad/[unidadId]/ficha',
  '(arrendador)/inmueble/[id]/unidad/[unidadId]/foto',
  '(arrendador)/inmueble/[id]/unidad/[unidadId]/fotos',
  '(arrendador)/inmueble/[id]/unidad/[unidadId]/historia',
  '(arrendador)/inmueble/[id]/unidad/[unidadId]/lugar',
  '(arrendador)/inmueble/[id]/unidad/[unidadId]/quien-paga',
  '(arrendador)/inmueble/[id]/unidad/[unidadId]/servicios',
  '(arrendador)/invitacion',
  '(arrendador)/invitaciones',
  '(arrendador)/mantenimiento/[id]/agregar',
  '(arrendador)/mantenimiento/[id]/cobro',
  '(arrendador)/mantenimiento/[id]/como-quedo',
  '(arrendador)/mantenimiento/[id]/datos',
  '(arrendador)/mantenimiento/[id]/proponer',
  '(arrendador)/mantenimiento/nuevo',
  '(arrendador)/me-pago',
  '(arrendador)/pago/[id]/anular',
  '(arrendador)/pendientes',
  '(arrendador)/por-decidir',
  '(arrendador)/que-hacer',
  '(arrendador)/que-hacer/[momento]',
  '(arrendador)/quien-ve',
  '(arrendador)/recibo-compartido/[id]/anular',
  '(arrendador)/recibo-compartido/[id]/index',
  '(arrendador)/recibo-compartido/[id]/pago',
  '(arrendador)/recibo-compartido/[id]/parte',
  '(arrendador)/recibo-compartido/[id]/reclamo',
  '(arrendador)/recibo-compartido/[id]/repartir',
  '(arrendador)/tus-datos',
  '(inquilino)/mi-arriendo/[id]/dano',
  '(inquilino)/mi-arriendo/[id]/danos',
  '(inquilino)/mi-arriendo/[id]/editar',
  '(inquilino)/mi-arriendo/[id]/fotos',
  '(inquilino)/mi-arriendo/[id]/index',
  '(inquilino)/mi-arriendo/[id]/invitar',
  '(inquilino)/mi-arriendo/[id]/mes',
  '(inquilino)/mi-arriendo/[id]/pago',
  '(inquilino)/mi-arriendo/[id]/pagos',
  '(inquilino)/mi-arriendo/[id]/quien-arrienda',
  '(inquilino)/mi-arriendo/nuevo',
  '(inquilino)/mi-contrato/[id]/abonar',
  '(inquilino)/mi-contrato/[id]/acta',
  '(inquilino)/mi-contrato/[id]/acuerdo',
  '(inquilino)/mi-contrato/[id]/al-dia',
  '(inquilino)/mi-contrato/[id]/anular-paz',
  '(inquilino)/mi-contrato/[id]/anular-recibo',
  '(inquilino)/mi-contrato/[id]/carta',
  '(inquilino)/mi-contrato/[id]/cartas',
  '(inquilino)/mi-contrato/[id]/cierre',
  '(inquilino)/mi-contrato/[id]/comparar',
  '(inquilino)/mi-contrato/[id]/expediente',
  '(inquilino)/mi-contrato/[id]/guardar-carta',
  '(inquilino)/mi-contrato/[id]/historia',
  '(inquilino)/mi-contrato/[id]/mes/[periodo]',
  '(inquilino)/mi-contrato/[id]/otros-cobros',
  '(inquilino)/mi-contrato/[id]/pago-recibo',
  '(inquilino)/mi-contrato/[id]/pagos-anotados',
  '(inquilino)/mi-contrato/[id]/parte',
  '(inquilino)/mi-contrato/[id]/partes',
  '(inquilino)/mi-contrato/[id]/proponer-acuerdo',
  '(inquilino)/mi-contrato/[id]/reclamar',
  '(inquilino)/mi-contrato/[id]/saldo',
  '(inquilino)/mi-contrato/[id]/servicio',
  '(inquilino)/mi-contrato/[id]/subir-recibo',
  '(inquilino)/mi-que-hacer',
  '(inquilino)/mis-arriendos',
  '(inquilino)/mis-avisos',
  '(inquilino)/mis-bloqueados',
  '(inquilino)/mis-datos',
  '(inquilino)/solicitud/[id]/agregar',
  '(inquilino)/solicitud/[id]/cobro',
  '(inquilino)/solicitud/[id]/descuento',
  '(inquilino)/solicitud/[id]/sigue',
  // Del portal (EA3).
  '(arrendador)/inmueble/[id]/unidad/[unidadId]/publicar',
  '(arrendador)/inmueble/[id]/unidad/[unidadId]/vista-previa',
  '(arrendador)/interesado/[id]/contrato',
  '(arrendador)/interesado/[id]/index',
  '(arrendador)/interesado/[id]/proponer',
  '(arrendador)/interesado/[id]/visita',
  '(arrendador)/interesados',
  '(arrendador)/mi-anuncio/[id]/compartir',
  '(arrendador)/mi-anuncio/[id]/index',
  '(arrendador)/mi-anuncio/[id]/letrero',
  '(arrendador)/mi-anuncio/[id]/publicado',
  '(arrendador)/mi-anuncio/[id]/quitar',
  '(arrendador)/mi-anuncio/[id]/textos',
  '(arrendador)/mis-anuncios',
  '(inquilino)/charla/[id]/contrato',
  '(inquilino)/charla/[id]/index',
  '(inquilino)/charla/[id]/visita',
  '(inquilino)/mis-busquedas',
];
/** No carga nada al abrir, o lo suyo se ve sin esperar. */
const SIN_CARGA = [
  '(arrendador)/invitacion',
  '(arrendador)/contrato/ya-vive',
  '(arrendador)/que-hacer/[momento]',
  '(arrendador)/inmueble/[id]/repartir',
];

const original = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
beforeEach(() => {
  fijarReloj();
  mockLlavero.clear();
  servidor.reiniciar();
  servidor.caer(new ErrorSinConexion());
  const medidas = { width: 360, height: 740, scale: 3, fontScale: 1.6 };
  Dimensions.set({ window: medidas, screen: medidas });
});
afterEach(() => {
  restaurarReloj();
  Dimensions.set(original);
});

it.each(PANTALLAS)('%s', async (ruta) => {
  const Pantalla = jest.requireActual<{ default: ComponentType }>(`../../app/${ruta}`).default;
  const rol = ruta.startsWith('(arrendador)') ? 'arrendador' : 'inquilino';
  navegacion.reiniciar({
    id: 'c1',
    unidadId: 'u1',
    contratoId: 'c1',
    inmuebleId: 'i1',
    facturaId: 'r1',
    reclamoId: 'x1',
    fotoId: 'f1',
    servicio: 'AGUA',
    // Con su mes, un enlace viejo va derecho a esa pantalla: se abre sin él, que es cuando pregunta.
    ...(/\/(al-dia|cierre)$/.test(ruta) ? {} : { mes: '2026-09' }),
    periodo: '2026-09',
    momento: 'pagos',
    accion: 'subir',
  });
  navegacion.puedeVolver = false;
  const { raiz } = await renderizarPantalla(
    rol === 'inquilino' ? (
      <ContratoSeleccionadoProvider>
        <Pantalla />
      </ContratoSeleccionadoProvider>
    ) : (
      <Pantalla />
    ),
    {
      token: crearToken({ id: 'x1', exp: 4_102_444_800 }),
      rol,
      usuario: { id: 'x1', nombre: 'Quien Mira', correo: 'mira@ejemplo.com' },
    },
  );
  await act(async () => void (await new Promise((r) => setTimeout(r, 20))));
  expect({ ruta, reintentar: hayBoton(raiz, 'Probar otra vez'), textos: textosDe(raiz) }).toMatchObject({
    ruta,
    reintentar: !SIN_CARGA.includes(ruta),
  });

  // Nunca una pantalla en blanco: además del título, algo que leer.
  expect(textosDe(raiz).filter(Boolean).length).toBeGreaterThan(2);

  const volver = raiz.root.findAll(
    (n) => n.props.accessibilityLabel === 'Volver' && typeof n.props.onPress === 'function',
  )[0];
  await act(async () => volver.props.onPress());
  expect(navegacion.back).not.toHaveBeenCalled();
  expect(navegacion.replace).toHaveBeenCalledTimes(1);
  await act(async () => raiz.unmount());
});
