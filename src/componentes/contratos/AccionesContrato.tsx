// Piezas compartidas de las acciones sobre un contrato: confirmación, mensajes de una acción en curso y la carga
// del contrato para las pantallas de formulario, con sus estados «no encontrado» y «no disponible». Las acciones
// del detalle viven en v6/contratos/CambiarOTerminar.
import type { UseQueryResult } from '@tanstack/react-query';
import { type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Alert } from 'react-native';

import { ErrorApi } from '../../api/cliente';
import type { ContratoDetalle } from '../../api/contratos';
import { useContrato } from '../../consultas/contratos';
import { type FaseAccion, MENSAJE_VERIFICANDO } from '../../contratos/useAccionContrato';
import { Aviso } from '../Aviso';
import { Esqueleto } from '../v6/Esqueleto';
import { ErrorConReintento } from '../v6/ErrorConReintento';
import { EstadoVacio } from '../v6/EstadoVacio';
import { useVolver } from '../navegacion/useVolver';
import { Boton } from '../v6/Boton';
import { CabeceraTitulo } from '../v6/Cabeceras';
import { Pantalla } from '../v6/Pantalla';
import { Apoyo, Cuerpo } from '../v6/Textos';

/** Confirmación final con el resumen de lo que se hará (Alert nativo). */
export function confirmarAccion(
  titulo: string,
  mensaje: string,
  textoConfirmar: string,
  alConfirmar: () => void,
  destructiva = false,
) {
  Alert.alert(titulo, mensaje, [
    { text: 'Cancelar', style: 'cancel' },
    { text: textoConfirmar, style: destructiva ? 'destructive' : 'default', onPress: alConfirmar },
  ]);
}

/** Estado de una acción en curso: verificando, error o «Verificar» si no se pudo comprobar. */
export function MensajeAccion({
  fase,
  error,
  onVerificar,
  recargable = false,
  onRecargar,
}: {
  fase: FaseAccion;
  error: string | null;
  onVerificar: () => void;
  /** 409 por estado desactualizado: invita a recargar el contrato. */
  recargable?: boolean;
  onRecargar?: () => void;
}) {
  return (
    <>
      {fase === 'verificando' ? <Aviso tono="informacion" mensaje={MENSAJE_VERIFICANDO} /> : null}
      {error ? <Aviso mensaje={error} /> : null}
      {fase === 'incierto' ? (
        <Boton titulo="Verificar" icono="visto" variante="secundario" onPress={onVerificar} />
      ) : null}
      {recargable && onRecargar ? (
        <>
          <Apoyo>Puede que el contrato haya cambiado: recárgalo para ver su estado actual.</Apoyo>
          <Boton titulo="Recargar contrato" variante="secundario" onPress={onRecargar} />
        </>
      ) : null}
    </>
  );
}

/** 404 de una pantalla del arrendador: el contrato no existe o no es suyo. */
export function NoEncontradoContrato() {
  return (
    <EstadoVacio
      dibujo="contrato"
      titulo="No encontrado"
      detalle="Este contrato no existe o no tienes acceso a él."
    />
  );
}

/**
 * La acción no se ofrece porque el servidor no la permite (los mismos booleanos y estados con los que
 * opcionesContrato decide qué ofrecer): llegar por un enlace viejo no abre el formulario.
 */
export function AccionNoDisponible() {
  const volver = useVolver('/contratos-arrendador');
  return (
    <Pantalla
      cabecera={<CabeceraTitulo titulo="Esta acción no está disponible" onVolver={volver} />}
      pie={<Boton titulo="Volver al contrato" onPress={volver} />}
    >
      <Cuerpo>
        El contrato cambió o su estado ya no la permite. Vuelve al contrato para ver qué puedes
        hacer.
      </Cuerpo>
    </Pantalla>
  );
}

/**
 * Carga el contrato para las pantallas de formulario: cargando, 404, error con Reintentar o contenido (que
 * pone su propio marco). Por defecto lee el detalle del arrendador; el portal del inquilino pasa su propia
 * consulta (`usar`, siempre la misma función: es un hook) y qué mostrar ante un 404.
 */
export function CargaContrato<D = ContratoDetalle>({
  id,
  titulo,
  respaldo = '/contratos-arrendador',
  children,
  usar = useContrato as unknown as (id: string) => UseQueryResult<D>,
  noEncontrado = () => <NoEncontradoContrato />,
}: {
  id: string;
  /** El título mientras carga o si falla. */
  titulo: string;
  respaldo?: Href;
  children: (contrato: D) => ReactNode;
  usar?: (id: string) => UseQueryResult<D>;
  noEncontrado?: () => ReactNode;
}) {
  const { data, isPending, error, refetch } = usar(id);
  const volver = useVolver(respaldo);
  const noExiste = error instanceof ErrorApi && error.status === 404;
  if (data !== undefined && !noExiste) return <>{children(data)}</>;
  return (
    <Pantalla cabecera={<CabeceraTitulo titulo={titulo} onVolver={volver} />}>
      {noExiste ? (
        noEncontrado()
      ) : isPending ? (
        <Esqueleto filas={3} />
      ) : (
        <ErrorConReintento que="el contrato" error={error} onReintentar={() => void refetch()} />
      )}
    </Pantalla>
  );
}
