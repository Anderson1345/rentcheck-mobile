import type { Href } from 'expo-router';

import type { Alerta, RecursoAlerta, RolAlertas } from '../api/alertas';

/** De un pago, las que piden mirar ese pago y no la cuenta: responder, aclarar o ver por qué se anuló. */
const ABREN_EL_PAGO: ReadonlySet<string> = new Set<Alerta['tipo']>([
  'PAGO_ANOTADO',
  'PAGO_ANULADO',
  'DESACUERDO_ABIERTO',
  'DESACUERDO_NUEVA_VERSION',
  'DESACUERDO_RESUELTO',
]);

const DEL_SALDO: ReadonlySet<string> = new Set<Alerta['tipo']>([
  'DESACUERDO_ABIERTO',
  'DESACUERDO_NUEVA_VERSION',
  'DESACUERDO_RESUELTO',
]);

/** De los recibos que se reparten. La alerta solo trae el contrato: la lista de cada rol lleva a la parte. */
const DE_LAS_PARTES: ReadonlySet<string> = new Set<Alerta['tipo']>([
  'REGLA_REPARTO_CAMBIADA',
  'PARTE_ENVIADA',
  'PARTE_CAMBIO',
  'PARTE_DICHA',
  'PARTE_RESPONDIDA',
  'PARTE_RECLAMADA',
  'RECLAMO_RESPONDIDO',
]);

/**
 * A qué pantalla lleva una alerta, según el `recurso` que deriva el servidor y el rol de quien la lee.
 * Devuelve null cuando la alerta es informativa: no tiene recurso, el tipo es uno que esta versión no
 * conoce, o faltan los parámetros que la ruta necesita (entonces solo se marca leída).
 *
 * Función pura: no consulta nada. Si el destino responde 404 (recurso ya no visible), la pantalla
 * destino muestra su propio estado de "no encontrado".
 *
 * Rutas de cada rol (los dos grupos no pueden compartir URL, por eso los nombres distintos):
 *  - arrendador: /pago/[id], /mantenimiento/[id], /contrato/[id]/estado-cuenta, /contrato/[id], /contrato/[id]/saldo;
 *  - de los recibos que se reparten: /pagos-arrendador y /mi-contrato/[id]/partes;
 *  - inquilino: /mi-contrato/[id]/estado-cuenta, /pagos, /solicitud/[id], /mi-contrato/[id], /mi-contrato/[id]/saldo.
 * Las alertas de pago del inquilino llevan al estado de cuenta del contrato (o, sin contrato, a la
 * pestaña Pagos), salvo las que piden mirar ese pago (`ABREN_EL_PAGO`).
 */
export function destinoDeAlerta(
  recurso: RecursoAlerta | null,
  rol: RolAlertas,
  tipo?: string,
): Href | null {
  if (!recurso) return null;
  const { id, contrato_id: contratoId } = recurso;

  switch (recurso.tipo) {
    case 'PAGO':
      if (rol === 'arrendador') {
        return id ? { pathname: '/pago/[id]', params: { id } } : null;
      }
      if (id && contratoId && tipo && ABREN_EL_PAGO.has(tipo)) {
        return { pathname: '/enviado/[id]', params: { id, contratoId } };
      }
      return contratoId
        ? {
            pathname: '/mi-contrato/[id]/estado-cuenta',
            params: { id: contratoId },
          }
        : { pathname: '/pagos' };

    case 'SOLICITUD_MANTENIMIENTO':
      if (!id) return null;
      return rol === 'arrendador'
        ? { pathname: '/mantenimiento/[id]', params: { id } }
        : { pathname: '/solicitud/[id]', params: { id } };

    case 'PERIODO':
      if (!contratoId) return null;
      return rol === 'arrendador'
        ? {
            pathname: '/contrato/[id]/estado-cuenta',
            params: { id: contratoId },
          }
        : {
            pathname: '/mi-contrato/[id]/estado-cuenta',
            params: { id: contratoId },
          };

    case 'CONTRATO':
      if (!id) return null;
      if (tipo && DE_LAS_PARTES.has(tipo)) {
        return (rol === 'arrendador'
          ? { pathname: '/pagos-arrendador' }
          : { pathname: '/mi-contrato/[id]/partes', params: { id } }) as unknown as Href;
      }
      if (tipo === 'CONTRATO_POR_DECIDIR' && rol === 'arrendador') {
        return { pathname: '/contrato/[id]/decidir', params: { id } } as unknown as Href;
      }
      // Un desacuerdo que no es de un pago es del saldo de antes.
      if (tipo && DEL_SALDO.has(tipo)) {
        return {
          pathname: rol === 'arrendador' ? '/contrato/[id]/saldo' : '/mi-contrato/[id]/saldo',
          params: { id },
        } as unknown as Href;
      }
      return rol === 'arrendador'
        ? { pathname: '/contrato/[id]', params: { id } }
        : { pathname: '/mi-contrato/[id]', params: { id } };

    default:
      // Un tipo de recurso nuevo del servidor: informativa hasta que la app lo conozca.
      return null;
  }
}
