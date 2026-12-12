// El recibo de un pago aprobado, como papel troquelado (el mismo en Revisar comprobante y en el cuaderno).
// El número sale del servidor (GET /pagos/:id/recibo, que lo emite si falta): mientras llega dice
// «Generando recibo…»; si falla, el recibo sale sin número y con «Reintentar». La URL firmada del PDF
// nunca se guarda: «Descargar PDF» vuelve a pedir el recibo justo antes.
import * as Clipboard from 'expo-clipboard';
import { type ReactNode, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ErrorApi } from '../../../api/cliente';
import { mensajeDeError } from '../../../api/errores';
import { obtenerRecibo } from '../../../api/recibos';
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
  inquilino: string;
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
  inquilino,
  periodo,
  alNoAprobado,
  children,
}: Props) {
  const consulta = useRecibo(pagoId, true);
  const { data: recibo, error, refetch } = consulta;
  const descarga = useDescarga();
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    if (error instanceof ErrorApi && error.codigo === 'PAGO_NO_APROBADO') alNoAprobado?.();
    // Solo cuando llega un error nuevo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error]);

  async function copiar() {
    if (!recibo) return;
    try {
      await Clipboard.setStringAsync(recibo.hash_sha256);
      setAviso('Huella copiada');
    } catch {
      setAviso('No pudimos copiar la huella.');
    }
  }

  async function verificar() {
    if (!recibo) return;
    setAviso(await abrirVerificacion(recibo.url_verificacion));
  }

  return (
    <View style={estilos.contenedor}>
      <Papel>
        <Ceja>{recibo ? `Recibo ${recibo.etiqueta}` : 'Recibo de arriendo'}</Ceja>
        {!recibo && !error ? <Text style={estilos.nota}>Generando recibo…</Text> : null}
        {!recibo && error ? (
          <View style={estilos.grupo}>
            <Text style={estilos.nota}>Recibo sin número por ahora.</Text>
            <Text accessibilityRole="alert" style={estilos.error}>
              {mensajeDeError(error)}
            </Text>
            <BotonTexto titulo="Reintentar" icono="flecha" iconoAlFinal onPress={() => void refetch()} />
          </View>
        ) : null}

        <View style={estilos.campos}>
          <Ceja>Inquilino</Ceja>
          <Text style={estilos.valor}>{inquilino}</Text>
          <Ceja>Período</Ceja>
          <Text style={estilos.valor}>{mesDePeriodo(periodo)}</Text>
          <Ceja>Valor</Ceja>
          <Cifra tamano={24} fuerte>
            {centavosAPesosTexto(montoCentavos)}
          </Cifra>
        </View>

        {recibo ? (
          <View style={estilos.grupo}>
            <Text style={estilos.nota}>{`Emitido el ${formatearFechaCorta(recibo.emitido_en)}`}</Text>
            <Cifra tamano={13} selectable>
              {`Huella ${huellaCorta(recibo.hash_sha256)}`}
            </Cifra>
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
