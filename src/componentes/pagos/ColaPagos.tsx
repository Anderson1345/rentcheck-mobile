// Cola de validación del arrendador (rediseño v2, RD2): sus pagos por estado, del más reciente al más
// antiguo (el orden lo da el servidor), en pestañas de texto. "Por revisar" (PENDIENTE) es la pestaña por
// defecto; REEMPLAZADO no se ofrece (es un comprobante que el inquilino ya sustituyó). Las tres listas se
// piden al abrir: cada pestaña tiene su conteo para el lector de pantalla y cambiar de pestaña no vuelve a
// cargar nada (a8). El diseño también muestra una pestaña del mes con el estado de cada unidad: el
// servidor no la entrega, así que no existe.

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { FiltroPagos, PagoRespuesta } from '../../api/pagos';
import { usePagos } from '../../consultas/pagos';
import { mesDePeriodo } from '../../contratos/acciones';
import { comparacionDePago } from '../../pagos/reglas';
import { fuentes, v2 } from '../../tema';
import { centavosAPesosTexto } from '../../utilidades/dinero';
import { formatearFechaCorta } from '../../utilidades/fechas';
import { ErrorConReintento } from '../inquilino/PortalInquilino';
import { AccionTexto } from '../v2/AccionTexto';
import { EsqueletoV2 } from '../v2/EsqueletoV2';
import { PestanasTexto } from '../v2/PestanasTexto';
import { TextoV2 } from '../v2/TextoV2';
import { Ventana, type EstadoVentana } from '../v2/Ventana';

type Segmento = Extract<FiltroPagos, 'PENDIENTE' | 'APROBADO' | 'RECHAZADO'>;

const SEGMENTOS: { valor: Segmento; etiqueta: string }[] = [
  { valor: 'PENDIENTE', etiqueta: 'Por revisar' },
  { valor: 'APROBADO', etiqueta: 'Aprobados' },
  { valor: 'RECHAZADO', etiqueta: 'Rechazados' },
];

/** Vacío de cada pestaña: qué pasa y qué hacer. */
const VACIO: Record<Segmento, { titulo: string; mensaje: string }> = {
  PENDIENTE: {
    titulo: 'No hay comprobantes por validar',
    mensaje:
      'Cuando un inquilino reporte un pago, aparecerá aquí para que lo apruebes o lo rechaces.',
  },
  APROBADO: {
    titulo: 'Aún no hay pagos aprobados',
    mensaje: 'Los pagos que apruebes quedan aquí.',
  },
  RECHAZADO: {
    titulo: 'No hay pagos rechazados',
    mensaje: 'Los pagos que rechaces quedan aquí, con su motivo.',
  },
};

/** El glifo, el texto y el color con que se dice el estado del pago (siempre símbolo y texto). */
const ESTADO_PAGO: Record<string, { ventana: EstadoVentana; texto: string; color: string }> = {
  PENDIENTE: { ventana: 'revision', texto: 'En revisión', color: v2.colores.tinta },
  APROBADO: { ventana: 'pagado', texto: 'Aprobado', color: v2.colores.ambarTexto },
  RECHAZADO: { ventana: 'sinReportar', texto: 'Rechazado', color: v2.colores.textoSec },
  REEMPLAZADO: { ventana: 'libre', texto: 'Reemplazado', color: v2.colores.textoTer },
};

/**
 * Un pago: glifo del estado, el inquilino, «unidad · mes» y la fecha reportada, y a la derecha el monto,
 * «esperado $X» solo si difiere del saldo del período (dato del servidor, solo por revisar) y el estado.
 * Toca → detalle.
 */
function FilaPagoArrendador({ pago, conEsperado }: { pago: PagoRespuesta; conEsperado: boolean }) {
  const router = useRouter();
  const comparacion = conEsperado ? comparacionDePago(pago) : null;
  const esperado =
    comparacion && comparacion.saldo !== pago.monto_centavos ? comparacion.saldo : null;
  const { inquilino, unidad } = pago.contrato;
  const fecha = `Reportado el ${formatearFechaCorta(pago.fecha_reportada)}`;
  const estado = ESTADO_PAGO[pago.estado] ?? ESTADO_PAGO.REEMPLAZADO;
  return (
    <Pressable
      testID="fila-pago"
      accessibilityRole="button"
      accessibilityHint={`${unidad.nombre}, ${mesDePeriodo(pago.periodo)}. ${fecha}.`}
      onPress={() => router.push({ pathname: '/pago/[id]', params: { id: pago.id } })}
      style={estilos.fila}
    >
      <Ventana estado={estado.ventana} tamano="lista" />
      <View style={estilos.textos}>
        <TextoV2 variante="filaTitulo" numberOfLines={1}>
          {inquilino.nombre}
        </TextoV2>
        <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer} numberOfLines={1}>
          {`${unidad.nombre} · ${mesDePeriodo(pago.periodo)}`}
        </TextoV2>
        <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer} numberOfLines={1}>
          {fecha}
        </TextoV2>
      </View>
      <View style={estilos.derecha}>
        <TextoV2 variante="accionFila" cifras>
          {centavosAPesosTexto(pago.monto_centavos)}
        </TextoV2>
        {esperado !== null ? (
          <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer} cifras>
            {`esperado ${centavosAPesosTexto(esperado)}`}
          </TextoV2>
        ) : null}
        <TextoV2 variante="filaSubtitulo" color={estado.color} style={estilos.estado}>
          {estado.texto}
        </TextoV2>
      </View>
    </Pressable>
  );
}

export function ColaPagos() {
  const router = useRouter();
  const [estado, setEstado] = useState<Segmento>('PENDIENTE');
  const consultas: Record<Segmento, ReturnType<typeof usePagos>> = {
    PENDIENTE: usePagos('PENDIENTE'),
    APROBADO: usePagos('APROBADO'),
    RECHAZADO: usePagos('RECHAZADO'),
  };
  const consulta = consultas[estado];
  const primero = estado === 'PENDIENTE' ? consulta.data?.[0] : undefined;

  return (
    <View>
      <PestanasTexto
        pestanas={SEGMENTOS.map((s) => {
          const n = consultas[s.valor].data?.length;
          return {
            clave: s.valor,
            // El diseño solo cuenta lo que espera una decisión: los comprobantes por revisar.
            etiqueta: s.valor === 'PENDIENTE' && n !== undefined ? `${s.etiqueta} · ${n}` : s.etiqueta,
            etiquetaAccesible: n !== undefined ? `${s.etiqueta}, ${n}` : s.etiqueta,
          };
        })}
        activa={estado}
        onCambio={(clave) => setEstado(clave as Segmento)}
      />
      {consulta.data === undefined ? (
        <View style={estilos.bloque}>
          {consulta.isPending ? (
            <EsqueletoV2 filas={3} />
          ) : (
            <ErrorConReintento
              error={consulta.error}
              onReintentar={() => void consulta.refetch()}
            />
          )}
        </View>
      ) : consulta.data.length === 0 ? (
        <View style={estilos.bloque}>
          <TextoV2 variante="tituloFila" style={estilos.vacioTitulo}>
            {VACIO[estado].titulo}
          </TextoV2>
          <TextoV2 variante="filaSubtitulo" color={v2.colores.textoSec} style={estilos.vacioTexto}>
            {VACIO[estado].mensaje}
          </TextoV2>
        </View>
      ) : (
        <View style={estilos.lista}>
          {consulta.data.map((p) => (
            <FilaPagoArrendador key={p.id} pago={p} conEsperado={estado === 'PENDIENTE'} />
          ))}
          {primero ? (
            <View style={estilos.revisar}>
              <AccionTexto
                titulo="Revisar ahora"
                alineacion="fin"
                onPress={() =>
                  router.push({ pathname: '/pago/[id]', params: { id: primero.id } })
                }
              />
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  bloque: { marginTop: 18 },
  lista: { marginTop: 4 },
  vacioTitulo: { fontSize: 18 },
  vacioTexto: { marginTop: 6 },
  fila: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: v2.colores.linea,
  },
  textos: { flex: 1, minWidth: 0, gap: 1 },
  derecha: { alignItems: 'flex-end', gap: 2, maxWidth: '42%' },
  estado: { fontFamily: fuentes.negrita, fontSize: 12 },
  revisar: { paddingTop: 6 },
});
