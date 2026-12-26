import * as Clipboard from 'expo-clipboard';
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ErrorApi, esFallaDeConexion } from '@/api/cliente';
import { esCodigo, mensajeDeError } from '@/api/errores';
import { obtenerRecibo, rutaReciboAnulado } from '@/api/recibos';
import { Aviso } from '@/componentes/Aviso';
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
import { HojaEnlace } from '@/componentes/v6/enlaces/HojaEnlace';
import { AvisoV6, Dato, Etiqueta } from '@/componentes/v6/Listas';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { PapelRecibo } from '@/componentes/v6/PapelRecibo';
import { Apoyo, Monto, Seccion } from '@/componentes/v6/Textos';
import { usePago } from '@/consultas/pagos';
import { useRecibo } from '@/consultas/recibos';
import { queRespondio } from '@/pagos/enlaces';
import { mesDelPeriodo, primerNombre } from '@/pagos/presentacion';
import { conceptoDeRecibo, deLoQueCubre, textoMedio } from '@/pagos/situacion';
import { useSesion } from '@/sesion/SesionProvider';
import { v6 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaLarga } from '@/utilidades/fechas';

// El recibo de un pago aprobado (v6, pantalla 21). El número sale del servidor, que lo emite si falta: mientras llega
// dice «Generando recibo…» y si falla, el papel sale sin número y con «Reintentar». La URL firmada del PDF nunca se
// guarda: «Enviar o descargar» vuelve a pedir el recibo justo antes.
export default function ReciboDelPago() {
  const { id, enviar } = useLocalSearchParams<{ id: string; enviar?: string }>();
  const router = useRouter();
  const volver = useVolver('/pagos-arrendador');
  const { usuario } = useSesion();
  const consultaPago = usePago(id);
  const pago = consultaPago.data;
  const aprobado = pago?.estado === 'APROBADO';
  const consulta = useRecibo(id, aprobado);
  const { data: recibo, error, refetch } = consulta;
  const refrescarPago = consultaPago.refetch;
  const descarga = useDescarga();
  // Recién anotado: llega a enviarlo. El enlace se crea cuando la persona lo pide.
  const [conEnlace, setConEnlace] = useState(enviar === '1');
  const [aviso, setAviso] = useState<{ tono: 'exito' | 'peligro'; texto: string } | null>(null);

  useEffect(() => {
    // El servidor dice que ya no está aprobado: se vuelve a leer el pago.
    if (error instanceof ErrorApi && error.codigo === 'PAGO_NO_APROBADO') void refrescarPago();
  }, [error, refrescarPago]);

  const anulado = pago?.estado === 'ANULADO';
  if (pago === undefined || !(aprobado || anulado)) {
    const noExiste = consultaPago.error instanceof ErrorApi && consultaPago.error.status === 404;
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Recibo" onVolver={volver} />}>
        {pago !== undefined || noExiste ? (
          <EstadoVacio
            dibujo="recibosolo"
            titulo={noExiste ? 'Pago no encontrado' : 'Este pago no tiene recibo'}
            detalle={
              noExiste
                ? 'Este pago no existe o no tienes acceso a él.'
                : 'El recibo sale cuando apruebas el pago.'
            }
          />
        ) : consultaPago.isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento
            que="el pago"
            error={consultaPago.error}
            onReintentar={() => void consultaPago.refetch()}
          />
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

  const nombre = pago.contrato.inquilino.nombre;
  const recibio = pago.recibido_por ?? usuario?.nombre;
  const como = textoMedio(pago.medio);
  return (
    <Pantalla
      cabecera={
        <View style={[estilos.cabecera, anulado && estilos.cabeceraAnulado]}>
          <CabeceraMomento
            tema={anulado ? 'gris' : 'menta'}
            recta
            onVolver={volver}
            titulo={`Recibo ${deLoQueCubre(pago)}`}
            bajada={pago.contrato.unidad.nombre}
          />
          <View style={estilos.bajoElPapel} />
        </View>
      }
      pie={
        recibo && !anulado ? (
          <>
            <Boton
              titulo="Enviar o descargar"
              icono="compartir"
              cargando={descarga.ocupado}
              tituloCargando="Descargando…"
              onPress={() =>
                void descarga.descargar(
                  () =>
                    obtenerRecibo(id).catch((falla: unknown) => {
                      // Se anuló con el recibo abierto: se vuelve a leer y la pantalla dice que ya no vale.
                      if (esCodigo(falla, 'PAGO_NO_APROBADO')) void refrescarPago();
                      throw falla;
                    }),
                  (fresco) => nombreArchivoRecibo(fresco.etiqueta),
                  'Compartir recibo',
                )
              }
            />
            <Boton
              testID="enviar-por-enlace"
              variante="secundario"
              titulo="Enviar por enlace"
              onPress={() => setConEnlace(true)}
            />
          </>
        ) : anulado ? (
          <DescargarPdf
            variante="principal"
            titulo="Descargar el recibo anulado"
            ruta={rutaReciboAnulado(id)}
            archivo="recibo-anulado.pdf"
          />
        ) : undefined
      }
    >
      <AvisoSinConexion hayDatos />
      <View style={estilos.papel}>
        <PapelRecibo>
          <View style={estilos.encabezado}>
            <Seccion>RentCheck</Seccion>
            {anulado ? (
              <Etiqueta tono="rojo" texto="Anulado" />
            ) : (
              <Apoyo>
                {recibo ? recibo.etiqueta : error ? 'Sin número por ahora' : 'Generando recibo…'}
              </Apoyo>
            )}
          </View>
          <Apoyo>Recibo por</Apoyo>
          <Monto>{centavosAPesosTexto(pago.monto_centavos)}</Monto>
          <View style={estilos.corte} />
          <Dato nombre="Pagó" valor={nombre} />
          <Dato
            nombre="Por"
            valor={
              conceptoDeRecibo(pago) ??
              `Arriendo de ${mesDelPeriodo(pago.periodo)} de ${pago.periodo.slice(0, 4)}`
            }
          />
          {como ? (
            <Dato
              nombre="Cómo"
              valor={`${como}, el ${formatearFechaLarga(pago.fecha_reportada)}`}
            />
          ) : null}
          {pago.entregado_por ? <Dato nombre="Entregó" valor={pago.entregado_por} /> : null}
          {recibio ? <Dato nombre="Recibió" valor={recibio} /> : null}
          {pago.anulado_en ? (
            <Dato nombre="Anulado el" valor={formatearFechaLarga(pago.anulado_en)} />
          ) : null}
          {recibo ? <Dato nombre="Emitido el" valor={formatearFechaLarga(recibo.emitido_en)} /> : null}
          {recibo ? (
            <Text selectable style={estilos.huella}>
              <Apoyo>{`Huella ${huellaCorta(recibo.hash_sha256)}`}</Apoyo>
            </Text>
          ) : null}
        </PapelRecibo>
      </View>
      {anulado ? (
        <AvisoV6
          testID="recibo-anulado"
          dibujo="recibosolo"
          titulo="Este recibo ya no vale"
          texto="No se borró: quien lo compruebe con su código verá que está anulado."
        />
      ) : pago.quien_anoto === 'ARRENDADOR' ? (
        <AvisoV6
          testID="quien-anoto"
          dibujo={pago.respuesta_inquilino === 'CONFIRMO' ? 'medalla' : 'lapiz'}
          titulo="Lo anotaste tú"
          texto={queRespondio(pago, primerNombre(nombre))}
        />
      ) : null}
      {!anulado && !recibo && error && esFallaDeConexion(error) ? (
        <ErrorConReintento que="el recibo" error={error} onReintentar={() => void refetch()} />
      ) : !anulado && !recibo && error ? (
        <View style={estilos.acciones}>
          <Aviso mensaje={mensajeDeError(error)} />
          <Enlace titulo="Reintentar" onPress={() => void refetch()} />
        </View>
      ) : null}
      {descarga.mensaje && !anulado ? <Aviso mensaje={descarga.mensaje} /> : null}
      {aviso ? <Aviso tono={aviso.tono} mensaje={aviso.texto} /> : null}
      {recibo ? (
        <View style={estilos.acciones}>
          <Enlace
            titulo="Comprobar que es auténtico"
            onPress={() => void comprobar(recibo.url_verificacion)}
          />
          <Enlace titulo="Copiar huella" onPress={() => void copiar(recibo.hash_sha256)} />
        </View>
      ) : null}
      {aprobado ? (
        <Enlace
          titulo="Anular este pago"
          onPress={() =>
            router.push({ pathname: '/pago/[id]/anular', params: { id } } as unknown as Href)
          }
        />
      ) : null}
      {conEnlace ? (
        <HojaEnlace
          pago={pago}
          onCerrar={() => setConEnlace(false)}
          onVerTodos={() => {
            setConEnlace(false);
            router.push('/enlaces' as unknown as Href);
          }}
        />
      ) : null}
    </Pantalla>
  );
}

/** Cuánto de la franja queda detrás del papel. */
const TRASLAPO = 64;

const estilos = StyleSheet.create({
  cabecera: { backgroundColor: v6.colores.menta },
  cabeceraAnulado: { backgroundColor: v6.colores.relleno },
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
