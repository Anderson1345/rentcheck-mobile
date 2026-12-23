// El recibo de un pago aprobado, como papel troquelado (el mismo en Revisar comprobante y en el cuaderno).
// El número sale del servidor (GET /pagos/:id/recibo, que lo emite si falta): mientras llega dice
// «Generando recibo…»; si falla, el recibo sale sin número y con «Reintentar». La URL firmada del PDF
// nunca se guarda: «Descargar PDF» vuelve a pedir el recibo justo antes. Si la lista de recibos ya trajo el
// número (`emitido`), no se pide nada más: la huella y el enlace se piden al tocar su botón.
import * as Clipboard from 'expo-clipboard';
import { type ReactNode, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ErrorApi } from '../../../api/cliente';
import { mensajeDeError } from '../../../api/errores';
import { obtenerRecibo, type PagoConReciboVista } from '../../../api/recibos';
import { useRecibo } from '../../../consultas/recibos';
import { mesDePeriodo } from '../../../contratos/acciones';
import { fuentes, v5 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaCorta } from '../../../utilidades/fechas';
import {
  abrirVerificacion,
  huellaCorta,
  nombreArchivoRecibo,
  useDescarga,
} from '../../recibos/Recibos';
import { BotonTexto } from '../BotonTexto';
import { Ceja } from '../Ceja';
import { Cifra } from '../Cifra';
import { Papel } from '../Papel';

interface Props {
  pagoId: string;
  montoCentavos: number;
  /** Lo que ya se sabe del recibo por la lista; null o sin él, se pide (y el servidor lo emite). */
  emitido?: PagoConReciboVista['recibo'];
  inquilino?: string;
  /** Primer día del mes que cubre ("2026-10-01T00:00:00.000Z"). */
  periodo: string;
  /** El servidor dijo que el pago ya no está aprobado (409 PAGO_NO_APROBADO): quien lo usa lo refresca. */
  alNoAprobado?: () => void;
  /** El sello, encima del papel. */
  children?: ReactNode;
}

export function ReciboEnPapel({
  pagoId,
  montoCentavos,
  emitido = null,
  inquilino,
  periodo,
  alNoAprobado,
  children,
}: Props) {
  const consulta = useRecibo(pagoId, emitido === null);
  const { data: recibo, error, refetch } = consulta;
  const vista = recibo ?? emitido;
  const descarga = useDescarga();
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    if (error instanceof ErrorApi && error.codigo === 'PAGO_NO_APROBADO') alNoAprobado?.();
    // Solo cuando llega un error nuevo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error]);

  /** El recibo con huella y enlace; null (y el porqué) si no se pudo traer. */
  async function completo() {
    if (recibo) return recibo;
    setAviso(null);
    const pedido = await refetch();
    if (!pedido.data) setAviso(mensajeDeError(pedido.error));
    return pedido.data ?? null;
  }

  async function copiar() {
    const traido = await completo();
    if (!traido) return;
    try {
      await Clipboard.setStringAsync(traido.hash_sha256);
      setAviso('Huella copiada');
    } catch {
      setAviso('No pudimos copiar la huella.');
    }
  }

  async function verificar() {
    const traido = await completo();
    if (traido) setAviso(await abrirVerificacion(traido.url_verificacion));
  }

  return (
    <View style={estilos.contenedor}>
      <Papel>
        <Ceja>{vista ? `Recibo ${vista.etiqueta}` : 'Recibo de arriendo'}</Ceja>
        {!vista && !error ? <Text style={estilos.nota}>Generando recibo…</Text> : null}
        {!vista && error ? (
          <View style={estilos.grupo}>
            <Text style={estilos.nota}>Recibo sin número por ahora.</Text>
            <Text accessibilityRole="alert" style={estilos.error}>
              {mensajeDeError(error)}
            </Text>
            <BotonTexto titulo="Reintentar" icono="flecha" iconoAlFinal onPress={() => void refetch()} />
          </View>
        ) : null}

        <View style={estilos.campos}>
          {inquilino ? (
            <>
              <Ceja>Inquilino</Ceja>
              <Text style={estilos.valor}>{inquilino}</Text>
            </>
          ) : null}
          <Ceja>Período</Ceja>
          <Text style={estilos.valor}>{mesDePeriodo(periodo)}</Text>
          <Ceja>Valor</Ceja>
          <Cifra tamano={24} fuerte>
            {centavosAPesosTexto(montoCentavos)}
          </Cifra>
        </View>

        {vista ? (
          <View style={estilos.grupo}>
            <Text style={estilos.nota}>{`Emitido el ${formatearFechaCorta(vista.emitido_en)}`}</Text>
            {recibo ? (
              <Cifra tamano={13} selectable>
                {`Huella ${huellaCorta(recibo.hash_sha256)}`}
              </Cifra>
            ) : null}
            <View style={estilos.acciones}>
              <BotonTexto
                titulo="Descargar PDF"
                icono="documento"
                deshabilitado={descarga.ocupado}
                onPress={() =>
                  void descarga.descargar(
                    () => obtenerRecibo(pagoId),
                    (fresco) => nombreArchivoRecibo(fresco.etiqueta),
                    'Compartir recibo',
                  )
                }
              />
              <BotonTexto titulo="Verificar autenticidad" onPress={() => void verificar()} />
              <BotonTexto titulo="Copiar huella" onPress={() => void copiar()} />
            </View>
            {descarga.mensaje ? (
              <Text accessibilityRole="alert" style={estilos.error}>
                {descarga.mensaje}
              </Text>
            ) : null}
            {aviso ? <Text style={estilos.nota}>{aviso}</Text> : null}
          </View>
        ) : null}
      </Papel>
      {children}
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: { position: 'relative' },
  campos: { marginTop: 10, gap: 2 },
  grupo: { marginTop: 10, gap: 4 },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 },
  valor: { fontFamily: fuentes.extranegrita, fontSize: 17, color: v5.colores.tinta, marginBottom: 6 },
  nota: { fontFamily: fuentes.media, fontSize: 14, lineHeight: 20, color: v5.colores.texto },
  error: { fontFamily: fuentes.negrita, fontSize: 14, lineHeight: 20, color: v5.colores.ladrilloTexto },
});
