import type { Href } from 'expo-router';

import type { Alerta, RecursoAlerta, RolAlertas } from '../api/alertas';
import { rutaCompartido, rutaMiParte } from '../componentes/v6/reparto/rutas';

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

/** De los recibos que se reparten: con `factura_id` se abre esa parte; sin él, la lista de cada rol. */
const DE_LAS_PARTES: ReadonlySet<string> = new Set<Alerta['tipo']>([
  'REGLA_REPARTO_CAMBIADA',
  'PARTE_ENVIADA',
  'PARTE_CAMBIO',
  'PARTE_DICHA',
  'PARTE_RESPONDIDA',
  'PARTE_RECLAMADA',
  'RECLAMO_RESPONDIDO',
]);

const DEL_PAZ_Y_SALVO: ReadonlySet<string> = new Set<Alerta['tipo']>([
  'ANULACION_PAZ_Y_SALVO_PEDIDA',
  'ANULACION_PAZ_Y_SALVO_RESPONDIDA',
]);

const DE_LA_ENTREGA: ReadonlySet<string> = new Set<Alerta['tipo']>([
  'ENTREGA_ENVIADA',
  'ENTREGA_RESPONDIDA',
  'ENTREGA_SIN_RESPONDER',
]);

const DEL_ACUERDO: ReadonlySet<string> = new Set<Alerta['tipo']>([
  'ACUERDO_PROPUESTO',
  'ACUERDO_RESPONDIDO',
  'ACUERDO_RETIRADO',
  'ACUERDO_TERMINAR_PEDIDO',
  'ACUERDO_TERMINAR_NO_ACEPTADO',
  'ACUERDO_TERMINADO',
  'ACUERDO_CUMPLIDO',
  'CUOTA_POR_VENCER',
  'CUOTA_VENCIDA',
]);

/** Los de un cobro que el servidor manda con el contrato y no con el arreglo. */
const DE_OTROS_COBROS: ReadonlySet<string> = new Set<Alerta['tipo']>([
  'COBRO_ARREGLO_PROPUESTO',
  'COBRO_ARREGLO_RESPONDIDO',
  'COBRO_ARREGLO_RETIRADO',
  'DESCUENTO_QUITAR_PEDIDO',
  'DESCUENTO_QUITAR_RESPONDIDO',
]);

/** Sobre una invitación: todavía no hay contrato, así que el servidor no manda a dónde ir. */
const DE_UNA_INVITACION: ReadonlySet<string> = new Set<Alerta['tipo']>([
  'INVITACION_ARRIENDO_MARCADA',
  'INVITACION_ARRIENDO_TOMADA',
  'INVITACION_ARRIENDO_RESPONDIDA',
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
 *  - del portal: /interesado/[id] y /mi-anuncio/[id]; /charla/[id], /charla/[id]/contrato y /mis-busquedas;
 *  - inquilino: /mi-contrato/[id]/estado-cuenta, /pagos, /solicitud/[id], /mi-contrato/[id], /mi-contrato/[id]/saldo.
 * Las alertas de pago del inquilino llevan al estado de cuenta del contrato (o, sin contrato, a la
 * pestaña Pagos), salvo las que piden mirar ese pago (`ABREN_EL_PAGO`).
 */
export function destinoDeAlerta(
  recurso: RecursoAlerta | null,
  rol: RolAlertas,
  tipo?: string,
  facturaId?: string | null,
): Href | null {
  if (!recurso) {
    // Salió más de un lugar parecido.
    if (tipo === 'BUSQUEDA_CON_ANUNCIOS') return '/mis-busquedas' as Href;
    if (!tipo || !DE_UNA_INVITACION.has(tipo)) return null;
    return (rol === 'arrendador' ? '/invitaciones' : '/mis-arriendos') as Href;
  }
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

    case 'CONTRATO': {
      if (!id) return null;
      if (tipo && DE_LAS_PARTES.has(tipo)) {
        // Con el recibo se abre esa parte; un aviso de antes no lo trae.
        if (facturaId) {
          return rol === 'arrendador'
            ? rutaCompartido(facturaId, 'parte', { contratoId: id })
            : rutaMiParte(id, facturaId);
        }
        return (rol === 'arrendador'
          ? { pathname: '/pagos-arrendador' }
          : { pathname: '/mi-contrato/[id]/partes', params: { id } }) as unknown as Href;
      }
      const pantalla = !tipo
        ? null
        : DEL_PAZ_Y_SALVO.has(tipo)
          ? 'paz-y-salvo'
          : DE_LA_ENTREGA.has(tipo)
            ? rol === 'arrendador'
              ? 'inventario'
              : 'fotos'
            : DEL_ACUERDO.has(tipo)
              ? 'acuerdo'
              : DE_OTROS_COBROS.has(tipo)
                ? 'otros-cobros'
              : null;
      if (pantalla) {
        return {
          pathname: `/${rol === 'arrendador' ? 'contrato' : 'mi-contrato'}/[id]/${pantalla}`,
          params: { id },
        } as unknown as Href;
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
    }

    case 'CONVERSACION': {
      if (!id) return null;
      if (rol === 'arrendador') return { pathname: '/interesado/[id]', params: { id } } as unknown as Href;
      const pantalla = tipo === 'CONTRATO_PARA_ACEPTAR' ? '/contrato' : '';
      return { pathname: `/charla/[id]${pantalla}`, params: { id } } as unknown as Href;
    }

    case 'ANUNCIO':
      if (!id) return null;
      // Quien busca recibe el id, no el código: «Mis búsquedas» sabe cuál es y lo abre.
      return (rol === 'arrendador'
        ? { pathname: '/mi-anuncio/[id]', params: { id } }
        : { pathname: '/mis-busquedas', params: { anuncio: id } }) as unknown as Href;

    default:
      // Un tipo de recurso nuevo del servidor: informativa hasta que la app lo conozca.
      return null;
  }
}
