// EA2 B0: los avisos de la etapa 4 llevan a su cosa, para los dos roles.
import type { RecursoAlerta, TipoAlerta } from '../../api/alertas';
import { destinoDeAlerta } from '../destino';
import { PRESENTACION_ALERTA } from '../presentacion';

const NUEVOS = (Object.keys(PRESENTACION_ALERTA) as TipoAlerta[]).filter((t) =>
  /^(ANULACION_PAZ|ARREGLO_|COBRO_|DESCUENTO_|ENTREGA_|ACUERDO_|CUOTA_|INVITACION_)/.test(t) &&
  // Estos dos llegaron con el portal (ver destinoEa3.test.ts).
  !['COBRO_ARREGLO_PERDONADO', 'INVITACION_ARRIENDO_ANULADA'].includes(t),
);
const contrato: RecursoAlerta = { tipo: 'CONTRATO', id: 'c1', contrato_id: 'c1' };
const arreglo: RecursoAlerta = { tipo: 'SOLICITUD_MANTENIMIENTO', id: 's1', contrato_id: null };
const ruta = (r: RecursoAlerta | null, rol: 'arrendador' | 'inquilino', tipo: string) =>
  JSON.stringify(destinoDeAlerta(r, rol, tipo));

it('son 26', () => expect(NUEVOS).toHaveLength(26));

it.each(NUEVOS)('%s siempre lleva a alguna parte', (tipo) => {
  const recurso = tipo.startsWith('INVITACION_') ? null : contrato;
  expect(destinoDeAlerta(recurso, 'arrendador', tipo)).not.toBeNull();
  expect(destinoDeAlerta(recurso, 'inquilino', tipo)).not.toBeNull();
});

it.each(['ARREGLO_VISITA', 'ARREGLO_REABIERTO', 'COBRO_ARREGLO_PROPUESTO', 'DESCUENTO_QUITAR_PEDIDO'])(
  '%s de un arreglo abre ese arreglo',
  (tipo) => {
    expect(ruta(arreglo, 'arrendador', tipo)).toContain('/mantenimiento/[id]');
    expect(ruta(arreglo, 'inquilino', tipo)).toContain('/solicitud/[id]');
  },
);

it('la entrega y el paz y salvo abren su pantalla, no el contrato', () => {
  expect(ruta(contrato, 'inquilino', 'ENTREGA_ENVIADA')).toContain('/mi-contrato/[id]/fotos');
  expect(ruta(contrato, 'arrendador', 'ENTREGA_RESPONDIDA')).toContain('/contrato/[id]/inventario');
  expect(ruta(contrato, 'inquilino', 'ANULACION_PAZ_Y_SALVO_PEDIDA')).toContain('/mi-contrato/[id]/paz-y-salvo');
});
