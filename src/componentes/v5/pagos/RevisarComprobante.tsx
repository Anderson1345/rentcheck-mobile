// Revisar comprobante del arrendador, rediseño v5 (RD5-1): el comprobante sobre la mesa, lo reportado frente
// a lo esperado, la decisión (Rechazar | Aprobar pago, siempre con una hoja de confirmación) y, ya resuelto,
// el sello que cae: PAGADO o ABONO sobre el recibo en papel, RECHAZADO sobre el comprobante. La lógica no
// cambió: mismas mutaciones, recuperación tras «sin respuesta», 409 y URL firmada siempre fresca. Todo valor
// (saldo esperado, estado del período) lo manda el servidor; aquí solo se dice con palabras.
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  aprobarPago,
  type MotivoRechazoPago,
  type PagoRespuesta,
  rechazarPago,
} from '../../../api/pagos';
import { useAccionPago, usePagos } from '../../../consultas/pagos';
import { mesDePeriodo } from '../../../contratos/acciones';
import {
  compararReportadoEsperado,
  conMayuscula,
  fraseTrasRechazo,
  mesDelPeriodo,
  primerNombre,
  selloDePeriodo,
  siguienteEnCola,
} from '../../../pagos/presentacion';
import { efectoDeAprobar, textoMotivoRechazo, validarRechazo } from '../../../pagos/reglas';
import { fuentes, v5 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaAbreviada, formatearFechaCorta } from '../../../utilidades/fechas';
import { MensajeAccion } from '../../contratos/AccionesContrato';
import { ESTADOS_PAGO } from '../../estados';
import { Ventana, type EstadoVentana } from '../../v2/Ventana';
import { Boton } from '../Boton';
import { BotonTexto } from '../BotonTexto';
import { Ceja } from '../Ceja';
import { Cifra } from '../Cifra';
import { IconoV5 } from '../iconos/IconoV5';
import { Sello } from '../Sello';
import { Titular } from '../Titular';
import { ComprobanteMesa } from './ComprobanteMesa';
import { HojaAprobar, HojaRechazar } from './HojasPago';
import { ReciboEnPapel } from './ReciboEnPapel';

interface Props {
  pago: PagoRespuesta;
  /** Vuelve a pedir el pago (para tener la URL del comprobante fresca). */
  refrescar: () => Promise<PagoRespuesta | undefined>;
  alVolver: () => void;
  /** Abre otro comprobante de la cola (reemplaza esta pantalla). */
  alIrA: (pagoId: string) => void;
}

const GLIFO_ESTADO: Record<string, EstadoVentana> = {
  PENDIENTE: 'revision',
  APROBADO: 'pagado',
  RECHAZADO: 'sinReportar',
  REEMPLAZADO: 'libre',
};

const ocupado = (fase: string) => fase === 'enviando' || fase === 'verificando';

/** Quién, qué unidad, qué mes y la referencia que debe aparecer en el comprobante. */
function Cabecera({ pago }: { pago: PagoRespuesta }) {
  const { inquilino, unidad } = pago.contrato;
  const pendiente = pago.estado === 'PENDIENTE';
  const estado = ESTADOS_PAGO[pago.estado as keyof typeof ESTADOS_PAGO];
  return (
    <View testID="protagonista-pago" style={estilos.cabecera}>
      <View style={estilos.estado}>
        <Ventana estado={GLIFO_ESTADO[pago.estado] ?? 'libre'} tamano="encabezado" />
        <Ceja>{estado?.etiqueta ?? pago.estado}</Ceja>
      </View>
      <Titular nivel="seccion" numberOfLines={2}>
        {inquilino.nombre}
      </Titular>
      <Text style={estilos.linea}>{`${unidad.nombre} · ${unidad.inmueble.direccion}`}</Text>
      <Text style={estilos.linea} selectable>{`Teléfono ${inquilino.telefono}`}</Text>
      <Text style={estilos.linea}>
        {pendiente
          ? mesDePeriodo(pago.periodo)
          : `${mesDePeriodo(pago.periodo)} · reportado el ${formatearFechaCorta(pago.fecha_reportada)}`}
      </Text>
      {!pendiente && pago.estado !== 'APROBADO' ? (
        <Cifra tamano={20} fuerte>
          {centavosAPesosTexto(pago.monto_centavos)}
        </Cifra>
      ) : null}
      {pago.referencia ? (
        <View style={estilos.referencia}>
          <Cifra tamano={14} selectable>{`Referencia: ${pago.referencia}`}</Cifra>
          <Text style={estilos.nota}>Debe aparecer en el comprobante.</Text>
        </View>
      ) : null}
    </View>
  );
}

/** Reportado (monto y fecha) frente a esperado (el saldo del período), y qué pasa si se aprueba. */
function PanelComparacion({ pago }: { pago: PagoRespuesta }) {
  const c = compararReportadoEsperado(pago);
  const colorFrase = c.tipo === 'falta' ? v5.colores.ladrilloTexto : v5.colores.tinta;
  return (
    <View style={estilos.bloque}>
      <View testID="panel-comparacion" style={estilos.columnas}>
        <View style={estilos.columna}>
          <Ceja>Reportado</Ceja>
          <Cifra tamano={22} fuerte>
            {centavosAPesosTexto(c.reportado)}
          </Cifra>
          <Cifra tamano={13} color={v5.colores.texto}>
            {formatearFechaCorta(pago.fecha_reportada)}
          </Cifra>
        </View>
        <View style={estilos.divisor} />
        <View style={estilos.columna}>
          <Ceja>Esperado</Ceja>
          <Cifra tamano={22} fuerte>
            {c.esperado === null ? '—' : centavosAPesosTexto(c.esperado)}
          </Cifra>
        </View>
      </View>
      <Text style={[estilos.frase, { color: colorFrase }]}>{c.frase}</Text>
      <View style={estilos.aviso}>
        <View style={estilos.barraAviso} />
        <Text style={estilos.textoAviso}>
          Mira en tu banco que el dinero llegó antes de aprobar.
        </Text>
      </View>
    </View>
  );
}

export function RevisarComprobante({ pago, refrescar, alVolver, alIrA }: Props) {
  const { top, bottom } = useSafeAreaInsets();
  const aprobar = useAccionPago(pago.id, 'aprobarPago');
  const rechazar = useAccionPago(pago.id, 'rechazarPago');
  const cola = usePagos('PENDIENTE');
  const [hojaAprobar, setHojaAprobar] = useState(false);
  const [hojaRechazo, setHojaRechazo] = useState(false);
  const [motivo, setMotivo] = useState<MotivoRechazoPago | null>(null);
  const [mensaje, setMensaje] = useState('');
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null);
  // Un envío a la vez, aunque el toque llegue dos veces antes de que la pantalla se repinte.
  const aprobando = useRef(false);
  const rechazando = useRef(false);

  // Dónde estaba este pago en la cola: al resolverse sale de ella y «Siguiente» sigue en su lugar.
  const [indicePrevio, setIndicePrevio] = useState<number | null>(null);
  const posicion = siguienteEnCola(cola.data, pago.id, indicePrevio);
  if (posicion.indice !== null && posicion.indice !== indicePrevio) setIndicePrevio(posicion.indice);

  const pendiente = pago.estado === 'PENDIENTE';
  const aprobadoAhora = aprobar.fase === 'exito';
  const rechazadoAhora = rechazar.fase === 'exito';
  const trabajando = ocupado(aprobar.fase) || ocupado(rechazar.fase);
  const bloqueada = trabajando || aprobar.fase === 'incierto' || rechazar.fase === 'incierto';
  const puedeDecidir = pendiente && !aprobadoAhora && !rechazadoAhora;
  const inquilino = pago.contrato.inquilino.nombre;
  const mes = mesDelPeriodo(pago.periodo);

  // Lo que respondió el servidor al resolver (o, tras «sin respuesta», lo que se leyó después).
  const respuestaAprobar = (aprobar.resultado as PagoRespuesta | null) ?? aprobar.despues ?? null;
  const respuestaRechazar = (rechazar.resultado as PagoRespuesta | null) ?? rechazar.despues ?? null;

  async function confirmarAprobar() {
    if (aprobando.current || bloqueada) return;
    aprobando.current = true;
    try {
      await aprobar.iniciar(() => aprobarPago(pago.id));
    } finally {
      aprobando.current = false;
      setHojaAprobar(false);
    }
  }

  async function confirmarRechazo() {
    if (rechazando.current || bloqueada) return;
    const validado = validarRechazo(motivo, mensaje);
    if (validado.error !== undefined) {
      setErrorFormulario(validado.error);
      return;
    }
    setErrorFormulario(null);
    const cuerpo = validado.cuerpo;
    rechazando.current = true;
    try {
      await rechazar.iniciar(() => rechazarPago(pago.id, cuerpo));
    } finally {
      rechazando.current = false;
    }
  }

  const hojaRechazoAbierta = puedeDecidir && hojaRechazo;
  const mensajesAprobar = (
    <MensajeAccion
      fase={aprobar.fase}
      error={aprobar.error}
      onVerificar={() => void aprobar.verificar()}
    />
  );
  const mensajesRechazar = (
    <MensajeAccion
      fase={rechazar.fase}
      error={rechazar.error}
      onVerificar={() => void rechazar.verificar()}
    />
  );

  // El sello de cada situación.
  let selloMesa: 'rechazado' | null = null;
  let animarSello = false;
  if (rechazadoAhora) {
    selloMesa = 'rechazado';
    animarSello = true;
  } else if (!aprobadoAhora && pago.estado === 'RECHAZADO') {
    selloMesa = 'rechazado';
  }
  const estadoPeriodo =
    (aprobadoAhora ? respuestaAprobar?.periodo_cuenta?.estado : undefined) ??
    pago.periodo_cuenta?.estado;
  const selloRecibo = aprobadoAhora || pago.estado === 'APROBADO' ? selloDePeriodo(estadoPeriodo) : null;
  const fechaSello = formatearFechaAbreviada(
    (aprobadoAhora ? respuestaAprobar?.actualizado_en : undefined) ??
      (rechazadoAhora ? respuestaRechazar?.actualizado_en : undefined) ??
      pago.actualizado_en,
  );

  const siguiente = posicion.siguiente;
  const textoSiguiente = siguiente
    ? `Siguiente: ${primerNombre(siguiente.contrato.inquilino.nombre)} · ${mesDelPeriodo(siguiente.periodo)}`
    : null;

  const acciones = (
    <View style={estilos.accionesResultado}>
      {siguiente && textoSiguiente ? (
        <Boton
          titulo={textoSiguiente}
          icono="flecha"
          onPress={() => alIrA(siguiente.id)}
        />
      ) : null}
      <Boton
        titulo="Volver a pagos"
        variante={siguiente ? 'linea' : 'tinta'}
        onPress={alVolver}
      />
    </View>
  );

  // ---- Lo que va debajo de la mesa, según la situación ----
  let cuerpo;
  if (aprobadoAhora) {
    const titulo =
      selloRecibo === 'abono'
        ? `${conMayuscula(mes)} tiene un abono`
        : selloRecibo === 'pagado'
          ? `${conMayuscula(mes)} quedó pagado`
          : 'Pago aprobado';
    cuerpo = (
      <View testID="resultado-pago" style={estilos.bloque}>
        <Titular nivel="seccion">{titulo}</Titular>
        <ReciboEnPapel
          pagoId={pago.id}
          montoCentavos={pago.monto_centavos}
          inquilino={inquilino}
          periodo={pago.periodo}
          alNoAprobado={() => void refrescar()}
        >
          {selloRecibo ? (
            <Sello
              tipo={selloRecibo}
              fecha={fechaSello}
              animar
              style={estilos.selloRecibo}
            />
          ) : null}
        </ReciboEnPapel>
        {acciones}
      </View>
    );
  } else if (rechazadoAhora) {
    const frase = fraseTrasRechazo(
      respuestaRechazar?.periodo_cuenta?.estado ?? pago.periodo_cuenta?.estado,
    );
    cuerpo = (
      <View testID="resultado-pago" style={estilos.bloque}>
        <Titular nivel="seccion">Comprobante rechazado</Titular>
        {frase ? <Text style={estilos.frase}>{frase}</Text> : null}
        <Text style={estilos.linea}>{`${inquilino} verá el motivo del rechazo.`}</Text>
        {acciones}
      </View>
    );
  } else if (pendiente) {
    cuerpo = (
      <>
        <Cabecera pago={pago} />
        <PanelComparacion pago={pago} />
        {mensajesAprobar}
        {hojaRechazoAbierta ? null : mensajesRechazar}
      </>
    );
  } else {
    // Ya procesado: solo lectura, con su sello y sin botones.
    const rechazo =
      pago.estado === 'RECHAZADO'
        ? textoMotivoRechazo(pago.motivo_rechazo, pago.mensaje_rechazo)
        : null;
    cuerpo = (
      <>
        <Cabecera pago={pago} />
        {rechazo?.motivo ? <Text style={estilos.motivo}>{`Motivo: ${rechazo.motivo}`}</Text> : null}
        {rechazo?.mensaje ? <Text style={estilos.linea}>{rechazo.mensaje}</Text> : null}
        {pago.estado === 'APROBADO' ? (
          <ReciboEnPapel
            pagoId={pago.id}
            montoCentavos={pago.monto_centavos}
            inquilino={inquilino}
            periodo={pago.periodo}
            alNoAprobado={() => void refrescar()}
          >
            {selloRecibo ? (
              <Sello tipo={selloRecibo} fecha={fechaSello} style={estilos.selloRecibo} />
            ) : null}
          </ReciboEnPapel>
        ) : null}
        {mensajesAprobar}
        {mensajesRechazar}
      </>
    );
  }

  return (
    <View style={estilos.pantalla}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: puedeDecidir ? 16 : bottom + 32 }}
      >
        <View style={[estilos.arriba, { paddingTop: top + 8 }]}>
          <View style={estilos.barra}>
            <Pressable
              testID="volver-pagos"
              accessibilityRole="button"
              accessibilityLabel="Volver a pagos"
              onPress={alVolver}
              hitSlop={6}
              style={estilos.atras}
            >
              <IconoV5 nombre="atras" tamano={22} color={v5.colores.crema} />
            </Pressable>
            {puedeDecidir && posicion.n !== null && posicion.m > 1 ? (
              <>
                <Ceja sobreTinta style={estilos.contador}>
                  {`Comprobante ${posicion.n} de ${posicion.m}`}
                </Ceja>
                {siguiente ? (
                  <BotonTexto
                    titulo="Siguiente"
                    icono="adelante"
                    iconoAlFinal
                    color={v5.colores.crema}
                    onPress={() => alIrA(siguiente.id)}
                  />
                ) : null}
              </>
            ) : null}
          </View>
          <ComprobanteMesa
            pagoId={pago.id}
            tipo={pago.comprobante_tipo}
            url={pago.comprobante_url}
            obtenerFresco={refrescar}
          >
            {selloMesa ? (
              <Sello
                tipo={selloMesa}
                fecha={fechaSello}
                animar={animarSello}
                style={estilos.selloMesa}
              />
            ) : null}
          </ComprobanteMesa>
        </View>
        <View style={estilos.panel}>{cuerpo}</View>
      </ScrollView>

      {puedeDecidir ? (
        <View testID="pie-decidir" style={[estilos.pie, { paddingBottom: Math.max(bottom, 16) + 8 }]}>
          <Boton
            titulo="Rechazar"
            variante="linea"
            testID="rechazar-con-motivo"
            deshabilitado={bloqueada}
            onPress={() => {
              if (!bloqueada) setHojaRechazo(true);
            }}
            style={estilos.botonPie}
          />
          <Boton
            titulo="Aprobar pago"
            cargando={ocupado(aprobar.fase)}
            tituloCargando="Aprobando…"
            deshabilitado={bloqueada}
            onPress={() => {
              if (!bloqueada) setHojaAprobar(true);
            }}
            style={estilos.botonPie}
          />
        </View>
      ) : null}

      <HojaAprobar
        visible={puedeDecidir && hojaAprobar}
        resumen={`Aprobar ${centavosAPesosTexto(pago.monto_centavos)} de ${inquilino} para ${mes}`}
        efecto={textoEfecto(pago)}
        enviando={ocupado(aprobar.fase)}
        onConfirmar={() => void confirmarAprobar()}
        onCancelar={() => {
          if (!bloqueada) setHojaAprobar(false);
        }}
      />
      <HojaRechazar
        visible={hojaRechazoAbierta}
        motivo={motivo}
        onMotivo={(valor) => {
          setMotivo(valor);
          setErrorFormulario(null);
        }}
        mensaje={mensaje}
        onMensaje={(texto) => {
          setMensaje(texto);
          setErrorFormulario(null);
        }}
        error={errorFormulario}
        enviando={ocupado(rechazar.fase)}
        mensajes={mensajesRechazar}
        onConfirmar={() => void confirmarRechazo()}
        onCancelar={() => {
          if (!bloqueada) setHojaRechazo(false);
        }}
      />
    </View>
  );
}

/** «Al aprobar, el período queda Pagado.» (o Parcial); nada sin los datos del período. */
function textoEfecto(pago: PagoRespuesta): string | null {
  const efecto = efectoDeAprobar(pago);
  if (!efecto) return null;
  return `Al aprobar, el período queda ${efecto === 'PAGADO' ? 'Pagado' : 'Parcial'}.`;
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v5.colores.crema },
  arriba: { backgroundColor: v5.colores.tinta, paddingHorizontal: 18, paddingBottom: 34, gap: 10 },
  barra: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  atras: {
    width: v5.medidas.areaTactil,
    height: v5.medidas.areaTactil,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -10,
  },
  contador: { flex: 1 },
  panel: {
    marginTop: -22,
    backgroundColor: v5.colores.crema,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 22,
    paddingTop: 22,
    gap: 16,
  },
  cabecera: { gap: 3 },
  estado: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  linea: { fontFamily: fuentes.regular, fontSize: 15, lineHeight: 22, color: v5.colores.texto },
  nota: { fontFamily: fuentes.regular, fontSize: 14, lineHeight: 20, color: v5.colores.textoTer },
  motivo: { fontFamily: fuentes.negrita, fontSize: 16, lineHeight: 22, color: v5.colores.tinta },
  referencia: { marginTop: 8, gap: 1 },
  bloque: { gap: 14 },
  columnas: {
    flexDirection: 'row',
    borderTopWidth: 1.5,
    borderBottomWidth: 1,
    borderColor: v5.colores.tinta,
    paddingVertical: 12,
  },
  columna: { flex: 1, gap: 4, paddingHorizontal: 4 },
  divisor: { width: 1, backgroundColor: v5.colores.divisor, marginHorizontal: 8 },
  frase: {
    fontFamily: fuentes.negrita,
    fontSize: 16,
    lineHeight: 23,
    color: v5.colores.tinta,
  },
  aviso: { flexDirection: 'row', gap: 10, alignItems: 'stretch' },
  barraAviso: { width: 3, backgroundColor: v5.colores.ambar },
  textoAviso: {
    flex: 1,
    fontFamily: fuentes.regular,
    fontSize: 15,
    lineHeight: 22,
    color: v5.colores.texto,
  },
  accionesResultado: { gap: 10, marginTop: 4 },
  selloMesa: { position: 'absolute', top: 16, right: 12 },
  selloRecibo: { position: 'absolute', top: 14, right: 12 },
  pie: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 22,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: v5.colores.divisor,
    backgroundColor: v5.colores.crema,
  },
  botonPie: { flex: 1 },
});
