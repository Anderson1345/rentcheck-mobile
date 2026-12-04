// Revisar un pago (arrendador), rediseño v2 (RD2): quién, qué período, el comprobante sobre un bloque de
// tinta, esperado frente a reportado y, si el pago está PENDIENTE, aprobar deslizando la llave o rechazar
// con un motivo en una hoja inferior. La lógica no cambió: todo valor (estado del período, saldo, motivo
// del rechazo) lo manda el servidor; las mismas mutaciones, validaciones y mensajes (409, «sin respuesta»).
// El diseño también muestra «lo que paga cada mes» y un historial del inquilino: el servidor no los
// entrega, así que no existen aquí.

import { type ReactNode, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  aprobarPago,
  type MotivoRechazoPago,
  type PagoRespuesta,
  rechazarPago,
} from '../../api/pagos';
import { useAccionPago } from '../../consultas/pagos';
import { mesDePeriodo } from '../../contratos/acciones';
import {
  AVISO_APROBAR_MAYOR,
  AVISO_APROBAR_PARCIAL,
  comparacionDePago,
  efectoDeAprobar,
  MAXIMO_MENSAJE_RECHAZO,
  MOTIVOS_RECHAZO,
  textoMotivoRechazo,
  validarRechazo,
} from '../../pagos/reglas';
import { v2 } from '../../tema';
import { centavosAPesosTexto } from '../../utilidades/dinero';
import { formatearFechaCorta } from '../../utilidades/fechas';
import { Aviso } from '../Aviso';
import { CampoTexto } from '../CampoTexto';
import { confirmarAccion, MensajeAccion, OpcionesRadio } from '../contratos/AccionesContrato';
import { ESTADOS_PAGO, ESTADOS_PERIODO } from '../estados';
import { BloqueRecibo } from '../recibos/Recibos';
import { AccionPrincipal } from '../v2/AccionPrincipal';
import { AccionTexto } from '../v2/AccionTexto';
import { DeslizarParaConfirmar } from '../v2/DeslizarParaConfirmar';
import { Fachada } from '../v2/Fachada';
import { HojaInferior } from '../v2/HojaInferior';
import { TextoV2 } from '../v2/TextoV2';
import { Ventana, type EstadoVentana } from '../v2/Ventana';
import { VolverV2 } from '../v2/VolverV2';
import { ComprobantePago } from './ComprobantePago';

interface Props {
  pago: PagoRespuesta;
  /** Vuelve a pedir el pago (para tener la URL del comprobante fresca). */
  refrescar: () => Promise<PagoRespuesta | undefined>;
  alVolver: () => void;
}

const ocupado = (fase: string) => fase === 'enviando' || fase === 'verificando';

/** El glifo con que se dice el estado del pago (siempre símbolo y texto). */
const GLIFO_ESTADO: Record<string, EstadoVentana> = {
  PENDIENTE: 'revision',
  APROBADO: 'pagado',
  RECHAZADO: 'sinReportar',
  REEMPLAZADO: 'libre',
};

function signo(centavos: number): string {
  return centavos > 0 ? `+${centavosAPesosTexto(centavos)}` : centavosAPesosTexto(centavos);
}

/** "Esperado $ 600.000", con lo que falta o sobra si el monto reportado difiere. */
function textoEsperado(saldo: number, diferencia: number): string {
  const base = `Esperado ${centavosAPesosTexto(saldo)}`;
  if (diferencia < 0) return `${base} · faltan ${centavosAPesosTexto(-diferencia)}`;
  if (diferencia > 0) return `${base} · ${centavosAPesosTexto(diferencia)} de más`;
  return base;
}

/**
 * Cabecera: el estado, el monto reportado en grande frente a lo esperado del período (solo en revisión: ya
 * resuelto, el saldo de hoy no dice nada de ese pago), quién, qué unidad, qué mes y cuándo lo reportó, la
 * referencia que el comprobante debe mostrar (P1-A1, solo informativa), el estado del período y, si se
 * rechazó, el motivo.
 */
function Cabecera({ pago }: { pago: PagoRespuesta }) {
  const { inquilino, unidad } = pago.contrato;
  const comparacion = pago.estado === 'PENDIENTE' ? comparacionDePago(pago) : null;
  const rechazo =
    pago.estado === 'RECHAZADO'
      ? textoMotivoRechazo(pago.motivo_rechazo, pago.mensaje_rechazo)
      : null;
  const estado = ESTADOS_PAGO[pago.estado as keyof typeof ESTADOS_PAGO];
  const periodo = pago.periodo_cuenta
    ? ESTADOS_PERIODO[pago.periodo_cuenta.estado as keyof typeof ESTADOS_PERIODO]
    : undefined;
  return (
    <View testID="protagonista-pago" style={estilos.cabecera}>
      <View style={estilos.estado}>
        <Ventana estado={GLIFO_ESTADO[pago.estado] ?? 'libre'} tamano="encabezado" />
        <TextoV2 variante="etiquetaGrupo" mayusculas color={v2.colores.textoTer}>
          {estado?.etiqueta ?? pago.estado}
        </TextoV2>
      </View>
      <TextoV2 variante="tituloFila" numberOfLines={2} accessibilityRole="header">
        {inquilino.nombre}
      </TextoV2>
      <TextoV2 variante="filaSubtitulo" color={v2.colores.textoSec}>
        {`${unidad.nombre} · ${unidad.inmueble.direccion}`}
      </TextoV2>
      <TextoV2 variante="filaSubtitulo" color={v2.colores.textoSec} selectable>
        {`Teléfono ${inquilino.telefono}`}
      </TextoV2>
      <TextoV2 variante="filaSubtitulo" color={v2.colores.textoSec}>
        {`${mesDePeriodo(pago.periodo)} · reportado el ${formatearFechaCorta(pago.fecha_reportada)}`}
      </TextoV2>

      <View style={estilos.monto}>
        <TextoV2 variante="etiquetaGrupo" mayusculas color={v2.colores.textoTer}>
          Monto reportado
        </TextoV2>
        <TextoV2
          variante="cifra"
          cifras
          numberOfLines={1}
          adjustsFontSizeToFit
          accessibilityLabel={`Monto reportado ${centavosAPesosTexto(pago.monto_centavos)}`}
        >
          {centavosAPesosTexto(pago.monto_centavos)}
        </TextoV2>
        {comparacion ? (
          <TextoV2 variante="enlace" color={v2.colores.textoSec}>
            {textoEsperado(comparacion.saldo, comparacion.diferencia)}
          </TextoV2>
        ) : null}
      </View>

      {pago.referencia ? (
        <View style={estilos.bloqueChico}>
          <TextoV2 variante="enlace" cifras selectable>{`Referencia: ${pago.referencia}`}</TextoV2>
          <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer}>
            Debe aparecer en el comprobante.
          </TextoV2>
        </View>
      ) : null}
      {pago.periodo_cuenta ? (
        <TextoV2 variante="filaSubtitulo" color={v2.colores.textoSec}>
          {`Estado del período: ${periodo?.etiqueta ?? pago.periodo_cuenta.estado}`}
        </TextoV2>
      ) : (
        <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer}>
          No hay datos del período
        </TextoV2>
      )}
      {rechazo?.motivo ? <TextoV2 variante="enlace">{rechazo.motivo}</TextoV2> : null}
      {rechazo?.mensaje ? <TextoV2 variante="cuerpo">{rechazo.mensaje}</TextoV2> : null}
    </View>
  );
}

function FilaCifra({
  etiqueta,
  valor,
  fuerte = false,
}: {
  etiqueta: string;
  valor: string;
  fuerte?: boolean;
}) {
  return (
    <View style={estilos.filaCifra} accessible accessibilityLabel={`${etiqueta}: ${valor}`}>
      <TextoV2 variante={fuerte ? 'enlace' : 'filaSubtitulo'} color={v2.colores.textoSec}>
        {etiqueta}
      </TextoV2>
      <TextoV2 variante={fuerte ? 'accionFila' : 'filaSubtitulo'} cifras>
        {valor}
      </TextoV2>
    </View>
  );
}

/**
 * Esperado vs. reportado, bajo la línea gruesa de tinta (el bloque que decide). Completo con el pago
 * PENDIENTE; ya procesado no tiene sentido hablar de saldo. Con un monto distinto, dice qué pasará al
 * aprobar (avisos del servidor, solo informativos).
 */
function Comparacion({ pago }: { pago: PagoRespuesta }) {
  const c = comparacionDePago(pago);
  if (!c) return null;
  const pendiente = pago.estado === 'PENDIENTE';
  const efecto = pendiente ? efectoDeAprobar(pago) : null;
  return (
    <View style={estilos.comparacion}>
      <TextoV2 variante="etiquetaGrupo" mayusculas color={v2.colores.textoTer} accessibilityRole="header">
        Esperado vs. reportado
      </TextoV2>
      <FilaCifra etiqueta="Canon del período" valor={centavosAPesosTexto(c.canon)} />
      <FilaCifra etiqueta="Ya aprobado" valor={centavosAPesosTexto(c.aprobado)} />
      {pendiente ? (
        <FilaCifra etiqueta="Saldo esperado" valor={centavosAPesosTexto(c.saldo)} />
      ) : null}
      <FilaCifra etiqueta="Monto reportado" valor={centavosAPesosTexto(c.reportado)} fuerte />
      {pendiente ? <FilaCifra etiqueta="Diferencia" valor={signo(c.diferencia)} /> : null}
      {pendiente && c.aviso === 'parcial' ? (
        <TextoV2 variante="filaSubtitulo" color={v2.colores.ladrilloTexto}>
          {AVISO_APROBAR_PARCIAL}
        </TextoV2>
      ) : null}
      {pendiente && c.aviso === 'mayor' ? (
        <TextoV2 variante="filaSubtitulo" color={v2.colores.textoSec}>
          {AVISO_APROBAR_MAYOR}
        </TextoV2>
      ) : null}
      {efecto ? (
        <TextoV2 variante="filaSubtitulo" color={v2.colores.textoSec}>
          {`Al aprobar, el período queda ${efecto === 'PAGADO' ? 'Pagado' : 'Parcial'}.`}
        </TextoV2>
      ) : null}
    </View>
  );
}

/** Pago resuelto en esta sesión: la fachada con sus ventanas encendidas (aprobado) o la nota (rechazado). */
function Resultado({
  aprobado,
  nombre,
  alVolver,
}: {
  aprobado: boolean;
  nombre: string;
  alVolver: () => void;
}) {
  return (
    <View style={estilos.resultado} testID="resultado-pago">
      {aprobado ? (
        <Fachada
          ancho={110}
          alto={128}
          columnas={2}
          ventanas={['pagado', 'pagado', 'pagado', 'pagado']}
          accessibilityLabel="Ventanas encendidas"
        />
      ) : null}
      <TextoV2 variante="tituloFila" accessibilityRole="header" style={estilos.centrado}>
        {aprobado ? 'Pago aprobado.' : 'Pago rechazado.'}
      </TextoV2>
      <TextoV2 variante="cuerpo" color={v2.colores.textoSec} style={estilos.centrado}>
        {aprobado
          ? `El recibo de ${nombre} quedó emitido.`
          : `${nombre} verá el motivo del rechazo.`}
      </TextoV2>
      <View style={estilos.ancho}>
        <AccionPrincipal titulo="Volver a pagos" onPress={alVolver} />
      </View>
    </View>
  );
}

export function DetallePago({ pago, refrescar, alVolver }: Props) {
  const { top, bottom } = useSafeAreaInsets();
  const aprobar = useAccionPago(pago.id, 'aprobarPago');
  const rechazar = useAccionPago(pago.id, 'rechazarPago');
  const [formulario, setFormulario] = useState(false);
  const [motivo, setMotivo] = useState<MotivoRechazoPago | null>(null);
  const [mensaje, setMensaje] = useState('');
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null);
  // La llave vuelve al inicio si el servidor no aplicó la aprobación (estado derivado al pintar).
  const [faseVista, setFaseVista] = useState(aprobar.fase);
  const [reinicio, setReinicio] = useState(0);
  if (faseVista !== aprobar.fase) {
    setFaseVista(aprobar.fase);
    if (aprobar.fase === 'inactivo') setReinicio((n) => n + 1);
  }

  const pendiente = pago.estado === 'PENDIENTE';
  const trabajando = ocupado(aprobar.fase) || ocupado(rechazar.fase);
  const terminado = aprobar.fase === 'exito' || rechazar.fase === 'exito';
  const bloqueada = trabajando || aprobar.fase === 'incierto' || rechazar.fase === 'incierto';
  const inquilino = pago.contrato.inquilino.nombre;
  const resumen = `${inquilino}. Período: ${mesDePeriodo(pago.periodo)}. Monto: ${centavosAPesosTexto(pago.monto_centavos)}.`;

  function aprobarPagoDeslizado() {
    // Un solo envío: la llave se dispara una vez, pero la acción se protege también aquí.
    if (bloqueada || terminado) return;
    void aprobar.iniciar(() => aprobarPago(pago.id));
  }

  function pedirRechazar() {
    const validado = validarRechazo(motivo, mensaje);
    if (validado.error !== undefined) {
      setErrorFormulario(validado.error);
      return;
    }
    setErrorFormulario(null);
    const cuerpo = validado.cuerpo;
    const etiqueta = MOTIVOS_RECHAZO.find((m) => m.valor === cuerpo.motivo)?.etiqueta ?? '';
    confirmarAccion(
      'Rechazar pago',
      `${resumen} Motivo: ${etiqueta}${cuerpo.mensaje ? `. Mensaje: ${cuerpo.mensaje}` : ''}. El inquilino verá el motivo.`,
      'Rechazar',
      () => void rechazar.iniciar(() => rechazarPago(pago.id, cuerpo)),
      true,
    );
  }

  const mensajes = (
    <>
      {/* Fuera de los botones: un 409 refresca el pago y el mensaje debe seguir a la vista. */}
      <MensajeAccion
        fase={aprobar.fase}
        error={aprobar.error}
        onVerificar={() => void aprobar.verificar()}
      />
      <MensajeAccion
        fase={rechazar.fase}
        error={rechazar.error}
        onVerificar={() => void rechazar.verificar()}
      />
    </>
  );

  const conPie = pendiente && !terminado;
  let pie: ReactNode = null;
  if (conPie) {
    pie = (
      <View testID="pie-aprobar" style={[estilos.pie, { paddingBottom: Math.max(bottom, 16) + 8 }]}>
        {mensajes}
        <DeslizarParaConfirmar
          texto="Desliza para aprobar y emitir recibo"
          accessibilityLabel={`Aprobar pago de ${inquilino}`}
          deshabilitado={bloqueada}
          reinicio={reinicio}
          onConfirmar={aprobarPagoDeslizado}
        />
        <AccionTexto
          titulo="Rechazar con un motivo"
          variante="subrayado"
          alineacion="centro"
          color={v2.colores.ladrilloTexto}
          testID="rechazar-con-motivo"
          accessibilityRole="button"
          accessibilityLabel="Rechazar con un motivo"
          onPress={() => {
            if (!bloqueada) setFormulario(true);
          }}
        />
      </View>
    );
  }

  return (
    <View style={estilos.pantalla}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          estilos.contenido,
          { paddingTop: top + 8, paddingBottom: conPie ? 24 : bottom + 32 },
        ]}
      >
        <VolverV2 titulo="Pagos" onPress={alVolver} />
        {terminado ? (
          <Resultado aprobado={aprobar.fase === 'exito'} nombre={inquilino} alVolver={alVolver} />
        ) : (
          <>
            <Cabecera pago={pago} />
            <View style={estilos.bloqueComprobante}>
              <ComprobantePago
                pagoId={pago.id}
                tipo={pago.comprobante_tipo}
                url={pago.comprobante_url}
                obtenerFresco={refrescar}
                vistaPrevia
                variante="v2"
              />
            </View>
            <Comparacion pago={pago} />
            {/* El recibo solo existe con el pago APROBADO; un 409 PAGO_NO_APROBADO refresca el pago. */}
            {pago.estado === 'APROBADO' ? (
              <BloqueRecibo pagoId={pago.id} alNoAprobado={() => void refrescar()} />
            ) : null}
            {/* Sin pie (pago ya resuelto tras un 409, por ejemplo), lo que pasó va aquí. */}
            {pie === null ? mensajes : null}
          </>
        )}
      </ScrollView>
      {pie}
      <HojaInferior
        visible={conPie && formulario}
        onCerrar={() => setFormulario(false)}
        accessibilityLabel="Rechazar comprobante"
      >
        <View style={estilos.hoja}>
          <TextoV2 variante="tituloFila" accessibilityRole="header">
            Rechazar comprobante
          </TextoV2>
          <TextoV2 variante="enlace">Motivo del rechazo</TextoV2>
          <OpcionesRadio
            opciones={MOTIVOS_RECHAZO}
            valor={motivo ?? ('' as MotivoRechazoPago)}
            onCambio={(valor) => {
              setMotivo(valor);
              setErrorFormulario(null);
            }}
          />
          <CampoTexto
            etiqueta="Mensaje"
            valor={mensaje}
            onCambio={(texto) => {
              setMensaje(texto);
              setErrorFormulario(null);
            }}
            ayuda={motivo === 'OTRO' ? 'Obligatorio con "Otro".' : 'Opcional.'}
            keyboardType="default"
            autoCapitalize="sentences"
            maxLength={MAXIMO_MENSAJE_RECHAZO}
            returnKeyType="done"
          />
          <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer} cifras>
            {`${mensaje.length} / ${MAXIMO_MENSAJE_RECHAZO}`}
          </TextoV2>
          {errorFormulario ? <Aviso mensaje={errorFormulario} /> : null}
          {mensajes}
          <Pressable
            testID="confirmar-rechazo"
            accessibilityRole="button"
            accessibilityLabel="Rechazar comprobante"
            accessibilityState={{ disabled: bloqueada, busy: ocupado(rechazar.fase) }}
            disabled={bloqueada}
            onPress={pedirRechazar}
            style={[estilos.rechazar, bloqueada && estilos.apagada]}
          >
            <TextoV2 variante="accionFila" color={v2.colores.yeso}>
              {ocupado(rechazar.fase) ? 'Rechazando…' : 'Rechazar comprobante'}
            </TextoV2>
          </Pressable>
          <AccionTexto
            titulo="Cancelar"
            variante="subrayado"
            accessibilityRole="button"
            alineacion="centro"
            onPress={() => {
              if (!bloqueada) setFormulario(false);
            }}
          />
        </View>
      </HojaInferior>
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v2.colores.yeso },
  contenido: { paddingHorizontal: 22, gap: 18 },
  cabecera: { gap: 3 },
  estado: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  monto: { marginTop: 14, gap: 2 },
  bloqueChico: { marginTop: 8, gap: 1 },
  bloqueComprobante: { marginTop: 2 },
  comparacion: {
    gap: 8,
    paddingTop: 14,
    borderTopWidth: 1.5,
    borderTopColor: v2.colores.tinta,
  },
  filaCifra: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 },
  pie: {
    paddingHorizontal: 22,
    paddingTop: 12,
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: v2.colores.linea,
    backgroundColor: v2.colores.yeso,
  },
  resultado: { alignItems: 'center', gap: 14, paddingTop: 24 },
  centrado: { textAlign: 'center' },
  ancho: { alignSelf: 'stretch' },
  hoja: { gap: 12 },
  rechazar: {
    minHeight: 58,
    borderRadius: 14,
    backgroundColor: v2.colores.ladrillo,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  apagada: { opacity: 0.5 },
});
