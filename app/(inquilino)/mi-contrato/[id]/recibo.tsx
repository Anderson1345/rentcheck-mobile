import { useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ErrorApi, esFallaDeConexion } from '@/api/cliente';
import { esCodigo, mensajeDeError } from '@/api/errores';
import { obtenerReciboInquilino, rutaMiReciboAnulado } from '@/api/recibos';
import { Aviso } from '@/componentes/Aviso';
import { ContratoNoEncontrado } from '@/componentes/inquilino/PortalInquilino';
import {
  abrirVerificacion,
  huellaCorta,
  nombreArchivoRecibo,
  useDescarga,
} from '@/componentes/recibos/Recibos';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { DescargarPdf } from '@/componentes/v6/DescargarPdf';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace } from '@/componentes/v6/Acciones';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraMomento, CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Dato } from '@/componentes/v6/Listas';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { PapelRecibo } from '@/componentes/v6/PapelRecibo';
import { Apoyo, Monto, Seccion } from '@/componentes/v6/Textos';
import {
  useContratoInquilino,
  useEstadoCuentaInquilino,
  useRefrescarSiNoEncontrado,
} from '@/consultas/inquilino';
import { useMisPagos } from '@/consultas/pagos';
import { clavesRecibos, useReciboInquilino, useRecibosInquilino } from '@/consultas/recibos';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { mesDelPeriodo } from '@/pagos/presentacion';
import { diaDePeriodo } from '@/pagos/reglas';
import { conceptoDeRecibo, deLoQueCubre, esDeUnMes, esSaldoAnterior, textoMedio } from '@/pagos/situacion';
import { v6 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaLarga } from '@/utilidades/fechas';

// El recibo de un pago aprobado, del lado del inquilino (v6, pantalla 76). Pedirlo lo crea si no existía. La URL
// firmada del PDF nunca se guarda: «Descargar o enviar» vuelve a pedir el recibo justo antes.
export default function ReciboInquilino() {
  const { id, pagoId } = useLocalSearchParams<{ id: string; pagoId: string }>();
  const router = useRouter();
  const cliente = useQueryClient();
  const volver = useVolver('/pagos');
  const consulta = useReciboInquilino(id, pagoId);
  const { data: recibo, error, refetch } = consulta;
  const recibos = useRecibosInquilino(id);
  const cuenta = useEstadoCuentaInquilino(id);
  const detalle = useContratoInquilino(id);
  const { lista } = useContratoSeleccionado();
  // Cómo se pagó y si se anuló: el recibo no lo trae.
  const misPagos = useMisPagos(id);
  const contrato = lista.data?.find((c) => c.id === id);
  const noEncontrado = useRefrescarSiNoEncontrado(recibos.error);
  const descarga = useDescarga();
  const [aviso, setAviso] = useState<{ tono: 'exito' | 'peligro'; texto: string } | null>(null);

  const pago = recibos.data?.find((p) => p.pago_id === pagoId);
  const delPago = misPagos.data?.find((p) => p.id === pagoId);
  // Se acaba de crear: la lista todavía dice que no existe.
  const recienCreado = recibo !== undefined && pago !== undefined && pago.recibo === null;
  useEffect(() => {
    if (recienCreado) {
      void cliente.invalidateQueries({
        queryKey: clavesRecibos.recibosInquilino(id),
        exact: true,
      });
    }
  }, [recienCreado, cliente, id]);

  const sinPago = pago === undefined;
  const anulado = delPago?.estado === 'ANULADO';
  if (noEncontrado || anulado || (sinPago && recibo === undefined)) {
    const noExiste = error instanceof ErrorApi && error.status === 404;
    return (
      <Pantalla
        cabecera={<CabeceraTitulo titulo="Recibo" onVolver={volver} />}
        pie={
          anulado && !noEncontrado ? (
            <DescargarPdf
              variante="principal"
              titulo="Descargar el recibo anulado"
              ruta={rutaMiReciboAnulado(id, pagoId)}
              archivo="recibo-anulado.pdf"
            />
          ) : undefined
        }
      >
        {noEncontrado ? (
          <ContratoNoEncontrado />
        ) : anulado ? (
          <EstadoVacio
            dibujo="recibosolo"
            titulo="Este recibo ya no vale"
            detalle="Anularon ese pago: ya no cuenta."
            accion={{
              titulo: 'Ver qué pasó',
              onPress: () =>
                router.push({
                  pathname: '/enviado/[id]',
                  params: { id: pagoId, contratoId: id },
                } as unknown as Href),
            }}
          />
        ) : consulta.isPending ? (
          <Esqueleto filas={4} />
        ) : noExiste || (error instanceof ErrorApi && error.codigo === 'PAGO_NO_APROBADO') ? (
          <EstadoVacio
            dibujo="recibosolo"
            titulo="Este pago no tiene recibo"
            detalle="El recibo sale cuando aprueban el pago."
          />
        ) : (
          <ErrorConReintento que="el recibo" error={error} onReintentar={() => void refetch()} />
        )}
      </Pantalla>
    );
  }

  async function copiar(huella: string) {
    try {
      await Clipboard.setStringAsync(huella);
      setAviso({ tono: 'exito', texto: 'Huella copiada' });
    } catch {
      setAviso({ tono: 'peligro', texto: 'No pudimos copiar la huella.' });
    }
  }

  async function comprobar(url: string) {
    const fallo = await abrirVerificacion(url);
    setAviso(fallo ? { tono: 'peligro', texto: fallo } : null);
  }

  const otraCosa = pago === undefined ? null : conceptoDeRecibo(pago);
  const mes = pago && !otraCosa ? mesDelPeriodo(pago.periodo) : null;
  const medio = textoMedio(delPago?.medio);
  const dia = pago ? diaDePeriodo(pago.periodo) : null;
  // Un abono paga solo una parte: con varios recibos del mismo mes o el mes sin terminar de pagar.
  const esParte =
    pago !== undefined &&
    !otraCosa &&
    ((recibos.data ?? []).filter((r) => diaDePeriodo(r.periodo) === dia && esDeUnMes(r))
      .length > 1 ||
      cuenta.data?.periodos.find((p) => diaDePeriodo(p.periodo) === dia)?.estado === 'PARCIAL');

  return (
    <Pantalla
      cabecera={
        <View style={estilos.cabecera}>
          <CabeceraMomento
            tema="menta"
            recta
            onVolver={volver}
            titulo={pago ? `Recibo ${deLoQueCubre(pago)}` : 'Recibo'}
            bajada="Guárdalo como prueba"
          />
          <View style={estilos.bajoElPapel} />
        </View>
      }
      pie={
        recibo ? (
          <Boton
            titulo="Descargar o enviar"
            icono="compartir"
            cargando={descarga.ocupado}
            tituloCargando="Descargando…"
            onPress={() =>
              void descarga.descargar(
                () =>
                  obtenerReciboInquilino(id, pagoId).catch((falla: unknown) => {
                    // Lo anularon con el recibo abierto: se vuelve a leer y la pantalla dice que ya no vale.
                    if (esCodigo(falla, 'PAGO_NO_APROBADO')) void misPagos.refetch();
                    throw falla;
                  }),
                (fresco) => nombreArchivoRecibo(fresco.etiqueta),
                'Compartir recibo',
              )
            }
          />
        ) : undefined
      }
    >
      <AvisoSinConexion hayDatos />
      <View style={estilos.papel}>
        <PapelRecibo>
          <View style={estilos.encabezado}>
            <Seccion>RentCheck</Seccion>
            <Apoyo>
              {recibo ? recibo.etiqueta : error ? 'Sin número por ahora' : 'Generando recibo…'}
            </Apoyo>
          </View>
          {pago ? (
            <>
              <Apoyo>Recibo por</Apoyo>
              <Monto>{centavosAPesosTexto(pago.monto_centavos)}</Monto>
              <View style={estilos.corte} />
              <Dato
                nombre="Pagaste"
                valor={
                  otraCosa
                    ? esSaldoAnterior(pago)
                      ? 'Abono al saldo de antes'
                      : otraCosa
                    : `${esParte ? 'Parte del arriendo' : 'Arriendo'} de ${mes} de ${pago.periodo.slice(0, 4)}`
                }
              />
              {medio ? (
                <Dato
                  nombre="Cómo"
                  valor={`${medio}, el ${formatearFechaLarga(delPago!.fecha_reportada)}`}
                />
              ) : null}
              {delPago?.entregado_por ? (
                <Dato nombre="Entregó" valor={delPago.entregado_por} />
              ) : null}
            </>
          ) : null}
          {contrato ? (
            <Dato nombre={contrato.unidad.nombre} valor={contrato.inmueble.direccion} />
          ) : null}
          {detalle.data?.arrendador ? (
            <Dato nombre="Recibió" valor={delPago?.recibido_por ?? detalle.data.arrendador.nombre} />
          ) : null}
          {recibo ? (
            <>
              <Dato nombre="Emitido el" valor={formatearFechaLarga(recibo.emitido_en)} />
              <Text selectable style={estilos.huella}>
                <Apoyo>{`Huella ${huellaCorta(recibo.hash_sha256)}`}</Apoyo>
              </Text>
            </>
          ) : null}
        </PapelRecibo>
      </View>
      {!recibo && error && esFallaDeConexion(error) ? (
        <ErrorConReintento que="el recibo" error={error} onReintentar={() => void refetch()} />
      ) : !recibo && error ? (
        <View style={estilos.acciones}>
          <Aviso mensaje={mensajeDeError(error)} />
          <Enlace titulo="Reintentar" onPress={() => void refetch()} />
        </View>
      ) : null}
      {descarga.mensaje ? <Aviso mensaje={descarga.mensaje} /> : null}
      {aviso ? <Aviso tono={aviso.tono} mensaje={aviso.texto} /> : null}
      <Apoyo>Es una constancia de RentCheck, no una factura.</Apoyo>
      {recibo ? (
        <View style={estilos.acciones}>
          <Enlace
            titulo="Comprobar que es auténtico"
            onPress={() => void comprobar(recibo.url_verificacion)}
          />
          <Enlace titulo="Copiar huella" onPress={() => void copiar(recibo.hash_sha256)} />
        </View>
      ) : null}
    </Pantalla>
  );
}

/** Cuánto de la franja queda detrás del papel. */
const TRASLAPO = 64;

const estilos = StyleSheet.create({
  cabecera: { backgroundColor: v6.colores.menta },
  bajoElPapel: { height: TRASLAPO },
  papel: { marginTop: -TRASLAPO - 14 },
  encabezado: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 12,
    marginBottom: 12,
  },
  corte: {
    marginVertical: 14,
    borderBottomWidth: 2,
    borderStyle: 'dashed',
    borderColor: v6.colores.bordeCampo,
  },
  huella: { marginTop: 8 },
  acciones: { gap: 8 },
});
