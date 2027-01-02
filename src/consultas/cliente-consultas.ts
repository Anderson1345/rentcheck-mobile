import { QueryClient } from '@tanstack/react-query';

import { ErrorApi, ErrorCancelado, esFallaDeConexion } from '../api/cliente';
import { conexionDeLaApp } from '../api/conexion';
import { claveCapacidades } from './capacidades';
import { clavesPanel } from './panel';

const MAX_REINTENTOS = 2;

/**
 * Reintentos de las consultas: nunca ante un error 4xx (la API ya respondió y repetir
 * no lo cambia), ni ante una falla de conexión (el cliente ya esperó y volvió a enviar;
 * después de eso decide la persona). Sí ante un 5xx del servidor, hasta MAX_REINTENTOS veces.
 */
export function debeReintentar(intentosFallidos: number, error: unknown): boolean {
  if (error instanceof ErrorApi && error.status >= 400 && error.status < 500) return false;
  if (esFallaDeConexion(error) || error instanceof ErrorCancelado) return false;
  return intentosFallidos < MAX_REINTENTOS;
}

/**
 * ¿Esta consulta es de lo que alimenta el Panel del arrendador? Contratos y pagos (raíz "contratos"),
 * inmuebles y unidades (raíz "inmuebles") y solicitudes de mantenimiento ("arrendador", "solicitudes").
 */
function alimentaAlPanel(clave: readonly unknown[]): boolean {
  return (
    clave[0] === 'contratos' ||
    clave[0] === 'inmuebles' ||
    (clave[0] === 'arrendador' && clave[1] === 'solicitudes')
  );
}

/** Las raíces de clavesPortal.ts. */
const DEL_PORTAL: ReadonlySet<string> = new Set(['portal', 'anuncios', 'conversaciones']);
const PORTAL_RECIEN_MS = 20_000;

export function crearClienteDeConsultas(): QueryClient {
  const cliente = new QueryClient({
    defaultOptions: {
      queries: {
        retry: debeReintentar,
        staleTime: 30_000,
        refetchOnWindowFocus: false,
      },
      mutations: { retry: false },
    },
  });

  // Aprobar un pago, aplicar un incremento, crear un contrato, cambiar una solicitud… ya invalidan sus
  // propias consultas. Con eso el Panel (y la insignia de Pagos, que lee la misma consulta) también se
  // refresca, sin que cada mutación tenga que acordarse de él. `cancelRefetch: false`: si varias
  // consultas se invalidan juntas, se pide un solo refresco y no uno por consulta.
  cliente.getQueryCache().subscribe((evento) => {
    if (
      evento.type === 'updated' &&
      evento.action.type === 'invalidate' &&
      alimentaAlPanel(evento.query.queryKey)
    ) {
      void cliente.invalidateQueries({ queryKey: clavesPanel.todos }, { cancelRefetch: false });
    }
  });

  // Un 404 en algo del portal puede ser que lo apagaron con la app abierta (R32): se vuelve a preguntar si sigue activo, sin
  // insistir. Las pantallas lo dicen solas (ConPortal).
  cliente.getQueryCache().subscribe((evento) => {
    if (evento.type !== 'updated' || evento.action.type !== 'error') return;
    const { error } = evento.action;
    if (!DEL_PORTAL.has(String(evento.query.queryKey[0])) || !(error instanceof ErrorApi) || error.status !== 404) return;
    const ultima = cliente.getQueryState(claveCapacidades)?.dataUpdatedAt ?? 0;
    if (Date.now() - ultima > PORTAL_RECIEN_MS) void cliente.invalidateQueries({ queryKey: claveCapacidades });
  });

  // Se había acabado la espera y volvió el servidor, o la red: lo que está a la vista y falló por eso se pide solo.
  let huboFalla = false;
  let faltabaInternet = false;
  conexionDeLaApp.suscribir(() => {
    const { estado, sinInternet } = conexionDeLaApp.leer();
    const volvioLaRed = faltabaInternet && !sinInternet;
    faltabaInternet = sinInternet;
    if (estado === 'sinRespuesta') huboFalla = true;
    if (!huboFalla || (estado !== 'despierto' && !volvioLaRed)) return;
    huboFalla = false;
    void pedirLoQueFallo(cliente);
  });

  return cliente;
}

/** Vuelve a pedir todo lo que está a la vista y falló por la conexión, sin repetir lo que ya va en camino. */
export function pedirLoQueFallo(cliente: QueryClient): Promise<void> {
  return cliente.refetchQueries(
    { type: 'active', predicate: (consulta) => esFallaDeConexion(consulta.state.error) },
    { cancelRefetch: false },
  );
}

/** «Probar otra vez»: pregunta ya por el servidor y vuelve a pedir lo que falló. */
export function probarOtraVez(cliente: QueryClient | undefined): void {
  if (cliente) void pedirLoQueFallo(cliente);
  conexionDeLaApp.insistir();
}
