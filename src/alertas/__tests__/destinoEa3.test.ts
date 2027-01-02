// EA3 P0: los avisos del portal llevan a su lugar, para los dos roles (BK3, sección 10).
import type { RecursoAlerta, TipoAlerta } from '../../api/alertas';
import { destinoDeAlerta } from '../destino';

const charla: RecursoAlerta = { tipo: 'CONVERSACION', id: 'c1', contrato_id: null };
const anuncio: RecursoAlerta = { tipo: 'ANUNCIO', id: 'a1', contrato_id: null };

it.each<TipoAlerta>([
  'MENSAJE_NUEVO',
  'WHATSAPP_COMPARTIDO',
  'CONVERSACION_CERRADA',
  'VISITA_CANCELADA',
  'VISITA_HOY',
])('%s abre la conversación de cada rol', (tipo) => {
  expect(destinoDeAlerta(charla, 'arrendador', tipo)).toEqual({ pathname: '/interesado/[id]', params: { id: 'c1' } });
  expect(destinoDeAlerta(charla, 'inquilino', tipo)).toEqual({ pathname: '/charla/[id]', params: { id: 'c1' } });
});

it('a quien busca: la visita propuesta, el contrato listo y el que ya se arrendó', () => {
  expect(destinoDeAlerta(charla, 'inquilino', 'VISITA_PROPUESTA')).toEqual({ pathname: '/charla/[id]', params: { id: 'c1' } });
  expect(destinoDeAlerta(charla, 'inquilino', 'ANUNCIO_ARRENDADO')).toEqual({ pathname: '/charla/[id]', params: { id: 'c1' } });
  expect(destinoDeAlerta(charla, 'inquilino', 'CONTRATO_PARA_ACEPTAR')).toEqual({
    pathname: '/charla/[id]/contrato',
    params: { id: 'c1' },
  });
});

it.each<TipoAlerta>(['ANUNCIO_POR_CONFIRMAR', 'ANUNCIO_EN_REVISION', 'ANUNCIO_REVISADO'])(
  '%s abre el anuncio de quien arrienda',
  (tipo) =>
    expect(destinoDeAlerta(anuncio, 'arrendador', tipo)).toEqual({ pathname: '/mi-anuncio/[id]', params: { id: 'a1' } }),
);

it('lo que buscaba: uno lo abre y varios llevan a «Mis búsquedas»', () => {
  expect(destinoDeAlerta(anuncio, 'inquilino', 'BUSQUEDA_CON_ANUNCIOS')).toEqual({
    pathname: '/mis-busquedas',
    params: { anuncio: 'a1' },
  });
  expect(destinoDeAlerta(null, 'inquilino', 'BUSQUEDA_CON_ANUNCIOS')).toBe('/mis-busquedas');
});

it('un arreglo perdonado abre el arreglo, y una invitación anulada no lleva a ninguna parte', () => {
  const arreglo: RecursoAlerta = { tipo: 'SOLICITUD_MANTENIMIENTO', id: 's1', contrato_id: null };
  expect(destinoDeAlerta(arreglo, 'inquilino', 'COBRO_ARREGLO_PERDONADO')).toEqual({
    pathname: '/solicitud/[id]',
    params: { id: 's1' },
  });
  expect(destinoDeAlerta(null, 'arrendador', 'INVITACION_ARRIENDO_ANULADA')).toBeNull();
});
