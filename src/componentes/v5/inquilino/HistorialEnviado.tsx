// «Lo que he enviado»: todos los comprobantes del contrato, como se veían antes en Pagos: estado, motivo
// del rechazo, el visor del comprobante, «Ver recibo» (verificar y copiar la huella) y los reemplazados
// plegados por período. Plegado hasta que la persona lo abre.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { PagoRespuesta } from '../../../api/pagos';
import { mesDePeriodo } from '../../../contratos/acciones';
import { plegarReemplazados, textoReemplazados } from '../../../pagos/historial';
import { textoMotivoRechazo } from '../../../pagos/reglas';
import { v5 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaCorta } from '../../../utilidades/fechas';
import { ESTADOS_PAGO } from '../../estados';
import { ComprobantePago } from '../../pagos/ComprobantePago';
import { HojaRecibo } from '../../recibos/Recibos';
import { Ventana } from '../../v2/Ventana';
import { Ceja } from '../Ceja';
import { Cifra } from '../Cifra';
import { IconoV5 } from '../iconos/IconoV5';
import { estilosInquilino } from './estilos';

type ObtenerFresco = (pagoId: string) => Promise<PagoRespuesta | undefined>;

export function HistorialEnviado({
  contratoId,
  pagos,
  obtenerFresco,
}: {
  contratoId: string;
  pagos: readonly PagoRespuesta[];
  obtenerFresco: ObtenerFresco;
}) {
  const [abierto, setAbierto] = useState(false);
  const elementos = plegarReemplazados(pagos);

  return (
    <View style={estilos.renglon}>
      <Desplegable
        titulo="Lo que he enviado"
        abierto={abierto}
        onPress={() => setAbierto((v) => !v)}
      />
      {abierto ? (
        <View testID="historial-enviado" style={estilos.lista}>
          {elementos.length === 0 ? (
            <Text style={estilosInquilino.nota}>Aún no has reportado pagos</Text>
          ) : (
            elementos.map((elemento, indice) => {
              const periodo = elemento.tipo === 'pago' ? elemento.pago.periodo : elemento.periodo;
              const previo = elementos[indice - 1];
              const anterior = previo?.tipo === 'pago' ? previo.pago.periodo : previo?.periodo;
              return (
                <View key={elemento.tipo === 'pago' ? elemento.pago.id : `reemplazados-${periodo}`}>
                  {periodo !== anterior ? (
                    <Ceja style={estilos.mes}>{mesDePeriodo(periodo)}</Ceja>
                  ) : null}
                  {elemento.tipo === 'pago' ? (
                    <FilaPago
                      pago={elemento.pago}
                      contratoId={contratoId}
                      obtenerFresco={obtenerFresco}
                    />
                  ) : (
                    <Reemplazados
                      pagos={elemento.pagos}
                      contratoId={contratoId}
                      obtenerFresco={obtenerFresco}
                    />
                  )}
                </View>
              );
            })
          )}
        </View>
      ) : null}
    </View>
  );
}

function Desplegable({
  titulo,
  abierto,
  onPress,
  etiqueta,
}: {
  titulo: string;
  abierto: boolean;
  onPress: () => void;
  etiqueta?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta ?? titulo}
      accessibilityState={{ expanded: abierto }}
      onPress={onPress}
      style={estilos.fila}
    >
      <Text style={[estilosInquilino.fuerte, estilos.flex]}>{titulo}</Text>
      <View style={abierto ? estilos.arriba : estilos.abajo}>
        <IconoV5 nombre="adelante" tamano={18} />
      </View>
    </Pressable>
  );
}

function Reemplazados({
  pagos,
  contratoId,
  obtenerFresco,
}: {
  pagos: PagoRespuesta[];
  contratoId: string;
  obtenerFresco: ObtenerFresco;
}) {
  const [abierto, setAbierto] = useState(false);
  const texto = textoReemplazados(pagos.length);
  return (
    <View>
      <Desplegable
        titulo={texto}
        abierto={abierto}
        etiqueta={`${texto}, ${abierto ? 'expandido' : 'contraído'}`}
        onPress={() => setAbierto((v) => !v)}
      />
      {abierto
        ? pagos.map((p) => (
            <FilaPago key={p.id} pago={p} contratoId={contratoId} obtenerFresco={obtenerFresco} />
          ))
        : null}
    </View>
  );
}

/** El inquilino no tiene pantalla de un pago (B-65): la fila se abre en el sitio. */
function FilaPago({
  pago,
  contratoId,
  obtenerFresco,
}: {
  pago: PagoRespuesta;
  contratoId: string;
  obtenerFresco: ObtenerFresco;
}) {
  // Si traía comprobante, el bloque se queda aunque al refrescar ya no haya URL.
  const [conComprobante] = useState(() => pago.comprobante_url !== null);
  const [expandido, setExpandido] = useState(false);
  const [reciboAbierto, setReciboAbierto] = useState(false);
  const rechazo =
    pago.estado === 'RECHAZADO'
      ? textoMotivoRechazo(pago.motivo_rechazo, pago.mensaje_rechazo)
      : null;
  const estado = ESTADOS_PAGO[pago.estado].etiqueta;
  const reportado = `Reportado el ${formatearFechaCorta(pago.fecha_reportada)}`;
  const monto = centavosAPesosTexto(pago.monto_centavos);
  return (
    <View>
      <Pressable
        testID={`pago-historial-${pago.id}`}
        accessibilityRole="button"
        accessibilityLabel={[estado, reportado, monto, rechazo?.motivo].filter(Boolean).join(', ')}
        accessibilityState={{ expanded: expandido }}
        onPress={() => setExpandido((v) => !v)}
        style={estilos.fila}
      >
        <Ventana
          estado={
            pago.estado === 'APROBADO'
              ? 'pagado'
              : pago.estado === 'PENDIENTE'
                ? 'revision'
                : 'libre'
          }
          tamano="lista"
        />
        <View style={estilos.flex}>
          <Text style={estilosInquilino.fuerte}>{estado}</Text>
          <Text style={estilosInquilino.nota}>{reportado}</Text>
          {rechazo?.motivo ? <Text style={estilosInquilino.alerta}>{rechazo.motivo}</Text> : null}
        </View>
        <Cifra tamano={15} fuerte>
          {monto}
        </Cifra>
      </Pressable>
      {expandido ? (
        <View style={estilos.detalle}>
          {rechazo?.mensaje ? (
            <Text style={estilosInquilino.parrafo}>{rechazo.mensaje}</Text>
          ) : null}
          {conComprobante ? (
            <ComprobantePago
              pagoId={pago.id}
              tipo={pago.comprobante_tipo}
              url={pago.comprobante_url}
              obtenerFresco={() => obtenerFresco(pago.id)}
            />
          ) : null}
          {/* N1-A: un pago aprobado tiene recibo; la hoja lo pide de nuevo al abrirse. */}
          {pago.estado === 'APROBADO' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Ver recibo de ${mesDePeriodo(pago.periodo)}`}
              onPress={() => setReciboAbierto(true)}
              style={estilos.verRecibo}
            >
              <Text style={estilosInquilino.fuerte}>Ver recibo</Text>
            </Pressable>
          ) : null}
          {reciboAbierto ? (
            <HojaRecibo
              contratoId={contratoId}
              pagoId={pago.id}
              pago={pago}
              alCerrar={() => setReciboAbierto(false)}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  renglon: { borderTopWidth: 1, borderTopColor: v5.colores.divisor },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingVertical: 8,
  },
  flex: { flex: 1, minWidth: 0 },
  lista: { paddingBottom: 8 },
  mes: { marginTop: 10 },
  detalle: { gap: 6, paddingLeft: 24, paddingBottom: 12 },
  verRecibo: { minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start' },
  abajo: { transform: [{ rotate: '90deg' }] },
  arriba: { transform: [{ rotate: '-90deg' }] },
});
