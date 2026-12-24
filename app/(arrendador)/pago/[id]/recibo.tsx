import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ErrorApi } from '@/api/cliente';
import { mensajeDeError } from '@/api/errores';
import { obtenerRecibo } from '@/api/recibos';
import { Aviso } from '@/componentes/Aviso';
import {
  abrirVerificacion,
  huellaCorta,
  nombreArchivoRecibo,
  useDescarga,
} from '@/componentes/recibos/Recibos';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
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
import { usePago } from '@/consultas/pagos';
import { useRecibo } from '@/consultas/recibos';
import { mesDelPeriodo } from '@/pagos/presentacion';
import { useSesion } from '@/sesion/SesionProvider';
import { v6 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaLarga } from '@/utilidades/fechas';

// El recibo de un pago aprobado (v6, pantalla 21). El número sale del servidor, que lo emite si falta: mientras llega
// dice «Generando recibo…» y si falla, el papel sale sin número y con «Reintentar». La URL firmada del PDF nunca se
// guarda: «Enviar o descargar» vuelve a pedir el recibo justo antes.
export default function ReciboDelPago() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const volver = useVolver('/pagos-arrendador');
  const { usuario } = useSesion();
  const consultaPago = usePago(id);
  const pago = consultaPago.data;
  const aprobado = pago?.estado === 'APROBADO';
  const consulta = useRecibo(id, aprobado);
  const { data: recibo, error, refetch } = consulta;
  const refrescarPago = consultaPago.refetch;
  const descarga = useDescarga();
  const [aviso, setAviso] = useState<{ tono: 'exito' | 'peligro'; texto: string } | null>(null);

  useEffect(() => {
    // El servidor dice que ya no está aprobado: se vuelve a leer el pago.
    if (error instanceof ErrorApi && error.codigo === 'PAGO_NO_APROBADO') void refrescarPago();
  }, [error, refrescarPago]);

  if (pago === undefined || !aprobado) {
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

  const mes = mesDelPeriodo(pago.periodo);
  return (
    <Pantalla
      cabecera={
        <View style={estilos.cabecera}>
          <CabeceraMomento
            tema="menta"
            recta
            onVolver={volver}
            titulo={`Recibo de ${mes}`}
            bajada={pago.contrato.unidad.nombre}
          />
          <View style={estilos.bajoElPapel} />
        </View>
      }
      pie={
        recibo ? (
          <Boton
            titulo="Enviar o descargar"
            icono="compartir"
            cargando={descarga.ocupado}
            tituloCargando="Descargando…"
            onPress={() =>
              void descarga.descargar(
                () => obtenerRecibo(id),
                (fresco) => nombreArchivoRecibo(fresco.etiqueta),
                'Compartir recibo',
              )
            }
          />
        ) : undefined
      }
    >
      <View style={estilos.papel}>
        <PapelRecibo>
          <View style={estilos.encabezado}>
            <Seccion>RentCheck</Seccion>
            <Apoyo>{recibo ? recibo.etiqueta : error ? 'Sin número por ahora' : 'Generando recibo…'}</Apoyo>
          </View>
          <Apoyo>Recibo por</Apoyo>
          <Monto>{centavosAPesosTexto(pago.monto_centavos)}</Monto>
          <View style={estilos.corte} />
          <Dato nombre="Pagó" valor={pago.contrato.inquilino.nombre} />
          <Dato nombre="Por" valor={`Arriendo de ${mes} de ${pago.periodo.slice(0, 4)}`} />
          {usuario?.nombre ? <Dato nombre="Recibió" valor={usuario.nombre} /> : null}
          {recibo ? <Dato nombre="Emitido el" valor={formatearFechaLarga(recibo.emitido_en)} /> : null}
          {recibo ? (
            <Text selectable style={estilos.huella}>
              <Apoyo>{`Huella ${huellaCorta(recibo.hash_sha256)}`}</Apoyo>
            </Text>
          ) : null}
        </PapelRecibo>
      </View>
      {!recibo && error ? (
        <View style={estilos.acciones}>
          <Aviso mensaje={mensajeDeError(error)} />
          <Enlace titulo="Reintentar" onPress={() => void refetch()} />
        </View>
      ) : null}
      {descarga.mensaje ? <Aviso mensaje={descarga.mensaje} /> : null}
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
  acciones: { gap: 4 },
});
