import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { ErrorApi } from '@/api/cliente';
import { NoEncontradoContrato } from '@/componentes/contratos/AccionesContrato';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace } from '@/componentes/v6/Acciones';
import { EnlaceOtrosCobros, TirasAparte } from '@/componentes/v6/acuerdos/TirasAparte';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraMomento, CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Fachada, LeyendaVentanas } from '@/componentes/v6/Escena';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { DosCampos } from '@/componentes/v6/Formulario';
import { comoSeVe, ventanasDeMeses } from '@/componentes/v6/pagos/meses';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { rutaMes } from '@/componentes/v6/servicios/ConArriendo';
import { Tira } from '@/componentes/v6/Tira';
import { useContrato, useEstadoCuenta } from '@/consultas/contratos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { usePagosDeContrato } from '@/consultas/pagos';
import { esCerrado } from '@/contratos/lectura';
import { yaExistia } from '@/existente/reglas';
import { comoVaElAcuerdo } from '@/pagos/cuenta';
import { deudaDelContrato, enumerar, mesDelPeriodo, primerNombre } from '@/pagos/presentacion';
import { deLoQueCubre } from '@/pagos/situacion';

/** Con más meses que estos, se dice cuántos son en vez de nombrarlos. */
const MESES_NOMBRADOS = 4;

// Los pagos de una persona: cada mes del arriendo es una ventana y tocarla abre ese mes. Los meses y sus estados son
// los del estado de cuenta del servidor; los que no han llegado solo completan la fila. El nombre sale del contrato; si
// este falla, lo demás se ve igual.
export default function EstadoCuenta() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const volver = useVolver('/pagos-arrendador');
  const cuenta = useEstadoCuenta(id);
  const contrato = useContrato(id);
  const pendientes = usePagosDeContrato(id, 'PENDIENTE');
  const [refrescando, setRefrescando] = useState(false);
  const [todos, setTodos] = useState(false);
  useRefrescarAlEnfocar(cuenta);
  const { data, isPending, error } = cuenta;
  const detalle = contrato.data;

  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([cuenta.refetch(), contrato.refetch(), pendientes.refetch()]);
    } finally {
      setRefrescando(false);
    }
  }

  // Un 404 manda sobre cualquier dato en caché.
  const noEncontrado = error instanceof ErrorApi && error.status === 404;
  const porRevisar = pendientes.data?.find((p) => p.estado === 'PENDIENTE');
  const revisar = () => {
    if (porRevisar) router.push({ pathname: '/pago/[id]', params: { id: porRevisar.id } });
  };
  const anotar = () =>
    router.push({ pathname: '/me-pago', params: { contratoId: id } } as unknown as Href);
  const abrirSaldo = () =>
    router.push({ pathname: '/contrato/[id]/saldo', params: { id } } as unknown as Href);
  // Solo quien arrienda, y mientras la otra persona no ha entrado, puede decir que le debían algo de antes.
  const puedeAnotarSaldo =
    data?.saldo_anterior === null &&
    detalle !== undefined &&
    yaExistia(detalle) &&
    !detalle.vinculado &&
    Boolean(detalle.cuentas_desde) &&
    !esCerrado(detalle);
  const saldo = puedeAnotarSaldo ? (
    <Enlace testID="cuentas-desde" titulo="¿Te debía algo de antes?" onPress={abrirSaldo} />
  ) : (
    <TirasAparte rol="arrendador" contratoId={id} cuenta={data} />
  );
  if (noEncontrado || data === undefined || data.periodos.length === 0) {
    return (
      <Pantalla
        cabecera={<CabeceraTitulo titulo="Pagos del contrato" onVolver={volver} />}
        refrescando={refrescando}
        onRefrescar={noEncontrado ? undefined : () => void arrastrar()}
        pie={
          !noEncontrado && data && porRevisar ? (
            <Boton titulo="Revisar el pago" onPress={revisar} />
          ) : undefined
        }
      >
        {noEncontrado ? (
          <NoEncontradoContrato />
        ) : data !== undefined ? (
          <>
            {saldo}
            <EstadoVacio
              dibujo="calendario"
              titulo="Todavía no hay meses por pagar"
              detalle={
                detalle && yaExistia(detalle) && detalle.cuentas_desde
                  ? `Las cuentas van desde ${mesDelPeriodo(detalle.cuentas_desde)}.`
                  : 'Cuando empiece el contrato, verás aquí cada mes.'
              }
            />
          </>
        ) : isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento
            que="los pagos del contrato"
            error={error}
            onReintentar={() => void cuenta.refetch()}
          />
        )}
      </Pantalla>
    );
  }

  const { periodos: deben } = deudaDelContrato(data.periodos);
  const debe = deben.length > 0;
  const { ventanas, ocultos, nombreDe, siguientes } = ventanasDeMeses(data.periodos, {
    todos,
    hasta: detalle?.fecha_fin ?? null,
    verDe: (p) => comoSeVe(p, data.acuerdo_vigente),
  });
  const nombre = detalle ? primerNombre(detalle.inquilino.nombre) : null;
  return (
    <Pantalla
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        <CabeceraMomento
          tema="cielo"
          recta
          onVolver={volver}
          titulo={nombre ? `Pagos de ${nombre}` : 'Pagos del contrato'}
          bajada={
            !debe
              ? (comoVaElAcuerdo(data, 'arrendador')?.texto ?? 'Toca un mes para ver su recibo')
              : deben.length > MESES_NOMBRADOS
                ? `Debe ${deben.length} meses`
                : `Debe ${enumerar(deben.map(nombreDe))}`
          }
        >
          <Fachada
            ventanas={ventanas}
            siguientes={siguientes}
            onElegir={(mes) => router.push(rutaMes({ rol: 'arrendador', contratoId: id }, mes))}
          />
        </CabeceraMomento>
      }
      pie={
        debe ? (
          <DosCampos>
            <Boton
              compacto
              titulo="Cobrar"
              onPress={() => router.push({ pathname: '/cobrar', params: { contratoId: id } })}
            />
            <Boton
              testID="ya-me-pago"
              compacto
              variante="secundario"
              titulo="Ya me pagó"
              onPress={anotar}
            />
          </DosCampos>
        ) : porRevisar ? (
          <Boton titulo="Revisar el pago" onPress={revisar} />
        ) : (
          <Boton testID="anotar-un-pago" icono="mas" titulo="Anotar un pago" onPress={anotar} />
        )
      }
    >
      <AvisoSinConexion hayDatos />
      <Grupo>
        <LeyendaVentanas />
        {ocultos > 0 ? (
          <Enlace titulo="Ver meses anteriores" onPress={() => setTodos(true)} />
        ) : null}
      </Grupo>
      {debe && porRevisar ? (
        <Tira
          testID="pago-por-revisar"
          fondo="azulSuave"
          dibujo="recibosolo"
          titulo="Te envió un pago"
          dato={`Falta revisar el ${deLoQueCubre(porRevisar)}`}
          tono="azul"
          onPress={revisar}
        />
      ) : null}
      {saldo}
      <EnlaceOtrosCobros rol="arrendador" contratoId={id} cuenta={data} />
    </Pantalla>
  );
}
