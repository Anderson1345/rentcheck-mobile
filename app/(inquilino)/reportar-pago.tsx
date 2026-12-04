import { Fila } from '@/componentes/v2/Fila';
import { Ventana } from '@/componentes/v2/Ventana';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import { DeslizarParaConfirmar } from '@/componentes/v2/DeslizarParaConfirmar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import type { ContratoInquilinoResumen } from '@/api/inquilino';
import type { PeriodoCuenta } from '@/api/contratos';
import { Aviso } from '@/componentes/Aviso';
import { BotonInquilino as Boton, PantallaInquilino as PantallaPila, TextoInquilino as Texto } from '@/componentes/v2/inquilino/BaseInquilino';
import { CampoDinero } from '@/componentes/CampoDinero';
import { OpcionesRadio } from '@/componentes/contratos/AccionesContrato';
import { SelectorFecha } from '@/componentes/contratos/PasoFechas';
import { EsqueletoCarga } from '@/componentes/EsqueletoCarga';
import { ContratoNoEncontrado, ErrorConReintento } from '@/componentes/inquilino/PortalInquilino';
import { NOTA_REFERENCIA_COMPROBANTE, ReferenciaPago } from '@/componentes/pagos/ReferenciaPago';
import { RevisionComprobanteIa } from '@/componentes/pagos/RevisionComprobanteIa';
import { SelectorComprobante } from '@/componentes/pagos/SelectorComprobante';
import {
  useEstadoCuentaInquilino,
  usePanelInquilino,
  useRefrescarSiNoEncontrado,
} from '@/consultas/inquilino';
import { mesDePeriodo } from '@/contratos/acciones';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { datosLeidosAplicables, esFotoParaIa } from '@/pagos/lecturaComprobante';
import {
  AVISO_MAYOR,
  AVISO_PARCIAL,
  AVISO_REEMPLAZO,
  avisoDeMonto,
  diaDePeriodo,
  montoSugerido,
  periodoInicial,
  periodosReportables,
} from '@/pagos/reglas';
import { useReportarPago } from '@/pagos/useReportarPago';
import { useRevisionComprobante } from '@/pagos/useRevisionComprobante';
import { colores, espaciado, radios, v2 } from '@/tema';
import type { Comprobante } from '@/utilidades/comprobante';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaCorta, formatearFechaLarga, hoyBogota } from '@/utilidades/fechas';

// Pantalla de pila propia (el reporte necesita todo el ancho y el teclado; dos grupos de rutas no
// pueden compartir URL, por eso no se llama "pago"). Recibe el contrato y, opcionalmente, el período.
export default function ReportarPago() {
  const router = useRouter();
  const { contratoId, periodo } = useLocalSearchParams<{ contratoId?: string; periodo?: string }>();
  const { lista } = useContratoSeleccionado();

  function volver() {
    if (router.canGoBack()) router.back();
    else router.replace('/pagos');
  }

  const contrato = lista.data?.find((c) => c.id === contratoId);
  if (lista.data === undefined) {
    return (
      <PantallaPila>
        {lista.isPending ? (
          <EsqueletoCarga filas={3} />
        ) : (
          <ErrorConReintento error={lista.error} onReintentar={() => void lista.refetch()} />
        )}
      </PantallaPila>
    );
  }
  if (!contrato) {
    return (
      <PantallaPila>
        <ContratoNoEncontrado textoBoton="Volver" onPress={volver} />
      </PantallaPila>
    );
  }
  return <Formulario contrato={contrato} periodoParam={periodo} onListo={volver} />;
}

function Formulario({
  contrato,
  periodoParam,
  onListo,
}: {
  contrato: ContratoInquilinoResumen;
  periodoParam: string | undefined;
  onListo: () => void;
}) {
  const router = useRouter();
  const id = contrato.id;
  const cuenta = useEstadoCuentaInquilino(id);
  // El panel solo sirve para sugerir el período cuando no llegó uno por parámetro.
  const necesitaPanel = !periodoParam && contrato.estado === 'ACTIVO';
  const panel = usePanelInquilino(id, necesitaPanel);
  const noEncontrado = useRefrescarSiNoEncontrado(cuenta.error);

  if (noEncontrado) {
    return (
      <PantallaPila>
        <ContratoNoEncontrado
          textoBoton="Ver mis contratos"
          onPress={() => router.push('/mis-contratos')}
        />
      </PantallaPila>
    );
  }
  if (cuenta.data === undefined) {
    return (
      <PantallaPila>
        {cuenta.isPending ? (
          <EsqueletoCarga filas={3} />
        ) : (
          <ErrorConReintento error={cuenta.error} onReintentar={() => void cuenta.refetch()} />
        )}
      </PantallaPila>
    );
  }
  if (necesitaPanel && panel.isPending) {
    return (
      <PantallaPila>
        <EsqueletoCarga filas={3} />
      </PantallaPila>
    );
  }

  const proximo =
    panel.data && 'proximo_periodo' in panel.data ? panel.data.proximo_periodo?.periodo : undefined;
  const inicial = periodoInicial(cuenta.data.periodos, contrato.estado, [periodoParam, proximo]);
  if (inicial === null) {
    return (
      <PantallaPila>
        <Texto variante="cuerpo" color={colores.textoSecundario}>
          Este contrato no tiene períodos para reportar.
        </Texto>
      </PantallaPila>
    );
  }
  return (
    <Campos
      contrato={contrato}
      periodos={periodosReportables(cuenta.data.periodos, contrato.estado)}
      inicial={inicial}
      onListo={onListo}
    />
  );
}

function Campos({
  contrato,
  periodos,
  inicial,
  onListo,
}: {
  contrato: ContratoInquilinoResumen;
  periodos: PeriodoCuenta[];
  inicial: PeriodoCuenta;
  onListo: () => void;
}) {
  const reporte = useReportarPago(contrato.id);
  const hoy = useMemo(() => hoyBogota(), []);
  const [periodoElegido, setPeriodoElegido] = useState(inicial.periodo);
  const [monto, setMonto] = useState<number | null>(montoSugerido(inicial));
  const [fecha, setFecha] = useState(hoy);
  const [comprobante, setComprobante] = useState<Comprobante | null>(null);
  const [errores, setErrores] = useState<{ comprobante?: string; monto?: string; fecha?: string }>(
    {},
  );
  // La lista de períodos que ya existía se abre con "Cambiar" (maqueta Formulario).
  const [reinicio, setReinicio] = useState(0);
  const [opcionesAdjunto, setOpcionesAdjunto] = useState(false);
  const [cambiando, setCambiando] = useState(false);
  // RP20-B: "Usar datos leídos" solo llena lo que la persona no ha escrito (vacío o valor automático).
  const [montoEscrito, setMontoEscrito] = useState(false);
  const [fechaEscrita, setFechaEscrita] = useState(false);

  const periodo = periodos.find((p) => p.periodo === periodoElegido) ?? inicial;
  const aviso = avisoDeMonto(monto, periodo);
  const minimo = diaDePeriodo(contrato.fecha_inicio);
  const revision = useRevisionComprobante({
    comprobante,
    periodo: diaDePeriodo(periodo.periodo),
  });
  const datosLeidos = revision.resultado
    ? datosLeidosAplicables({
        lectura: revision.resultado.lectura,
        monto,
        montoEscrito,
        fecha,
        fechaEscrita,
        minimo,
        hoy,
      })
    : null;

  function cambiarPeriodo(clave: string) {
    const nuevo = periodos.find((p) => p.periodo === clave);
    if (!nuevo) return;
    setPeriodoElegido(clave);
    setMonto(montoSugerido(nuevo));
    setMontoEscrito(false);
    // Lo esperado cambia con el período: la revisión anterior ya no aplica.
    revision.reiniciar();
  }

  function revisarConIa() {
    if (!esFotoParaIa(comprobante)) return;
    revision.revisar({
      contratoId: contrato.id,
      comprobante,
      periodo: diaDePeriodo(periodo.periodo),
      montoCentavos: monto,
      fechaReportada: fecha,
    });
  }

  // Nunca envía el reporte: solo llena los campos, que la persona puede editar.
  function usarDatosLeidos() {
    if (!datosLeidos) return;
    if (datosLeidos.monto !== undefined) {
      setMonto(datosLeidos.monto);
      setErrores((e) => ({ ...e, monto: undefined }));
    }
    if (datosLeidos.fecha !== undefined) {
      setFecha(datosLeidos.fecha);
      setErrores((e) => ({ ...e, fecha: undefined }));
    }
  }

  function enviar() {
    const nuevos: typeof errores = {};
    if (!comprobante) nuevos.comprobante = 'Adjunta el comprobante del pago.';
    if (monto === null || monto < 1) nuevos.monto = 'Escribe el monto pagado.';
    if (fecha > hoy || fecha < minimo) {
      nuevos.fecha = 'La fecha del pago debe estar entre el inicio del contrato y hoy.';
    }
    setErrores(nuevos);
    if (!comprobante || monto === null || monto < 1 || nuevos.fecha) {
      setReinicio((actual) => actual + 1);
      return;
    }

    const tipo = comprobante.type === 'application/pdf' ? 'PDF' : 'foto';
    Alert.alert(
      'Reportar pago',
      `Período: ${mesDePeriodo(periodo.periodo)}. Monto: ${centavosAPesosTexto(monto)}. Fecha del pago: ${formatearFechaLarga(fecha)}. Comprobante: ${tipo}.`,
      [
        { text: 'Cancelar', style: 'cancel', onPress: () => setReinicio((actual) => actual + 1) },
        { text: 'Enviar', onPress: () => {
          void reporte.enviar({
          periodo: diaDePeriodo(periodo.periodo),
          montoCentavos: monto,
          fechaReportada: fecha,
          comprobante,
        }).finally(() => setReinicio((actual) => actual + 1));
        } },
      ],
    );
  }

  if (reporte.fase === 'exito') {
    return (
      <PantallaPila>
        <View style={estilos.grupo}>
          <Ventana estado="revision" tamano="seleccion" />
          <TextoV2 variante="tituloPantalla" accessibilityRole="header">Listo. Tu pago quedó en revisión.</TextoV2>
          <Aviso tono="exito" mensaje="Pago reportado. Tu arrendador lo revisará." />
          <Boton titulo="Listo" ancho="completo" onPress={onListo} />
        </View>
      </PantallaPila>
    );
  }

  const enviando = reporte.fase === 'enviando';
  // El botón queda fijo abajo (maqueta Formulario); el error del envío va justo encima.
  const accionFija = (
    <View style={estilos.grupo}>
      {reporte.error ? <Aviso mensaje={reporte.error} /> : null}
      <DeslizarParaConfirmar
        texto={enviando ? "Enviando pago…" : "Desliza para enviar"}
        accessibilityLabel="Enviar comprobante"
        onConfirmar={enviar}
        deshabilitado={enviando}
        reinicio={reinicio}
      />
    </View>
  );
  return (
    <PantallaPila accionFija={accionFija}>
      <View style={estilos.formulario}>
        <TextoV2 variante="tituloPantalla" accessibilityRole="header">Cuéntale a tu arrendador que ya pagaste.</TextoV2>
        <ResumenPeriodo
          periodo={periodo}
          puedeCambiar={periodos.length > 1}
          cambiando={cambiando}
          onCambiar={() => setCambiando((actual) => !actual)}
        />
        {cambiando ? (
          <OpcionesRadio
            opciones={periodos.map((p) => ({
              valor: p.periodo,
              etiqueta: mesDePeriodo(p.periodo),
            }))}
            valor={periodo.periodo}
            onCambio={(clave) => {
              cambiarPeriodo(clave);
              setCambiando(false);
            }}
          />
        ) : null}
        {periodo.estado === 'EN_REVISION' ? (
          <Aviso tono="advertencia" mensaje={AVISO_REEMPLAZO} />
        ) : null}

        <View style={estilos.columnas}>
        <View style={estilos.flex}>
        <CampoDinero
          etiqueta="Monto pagado"
          valorCentavos={monto}
          onCambio={(valor) => {
            setMonto(valor);
            setMontoEscrito(true);
            setErrores((e) => ({ ...e, monto: undefined }));
          }}
          error={errores.monto}
          ayuda={`Saldo del período: ${centavosAPesosTexto(montoSugerido(periodo))}`}
        />
        </View>
        <View style={estilos.flex}>
        <SelectorFecha
          etiqueta="Fecha en que pagaste"
          valor={fecha}
          hoy={hoy}
          minimo={minimo}
          maximo={hoy}
          error={errores.fecha}
          onCambio={(f) => {
            setFecha(f);
            setFechaEscrita(true);
            setErrores((e) => ({ ...e, fecha: undefined }));
          }}
        />

        </View>
        </View>
        {aviso === 'parcial' ? <Aviso tono="advertencia" mensaje={AVISO_PARCIAL} /> : null}
        {aviso === 'mayor' ? <Aviso tono="informacion" mensaje={AVISO_MAYOR} /> : null}

        <View style={estilos.campo}>
          <Texto variante="etiqueta" color={colores.textoFuerte}>
            Comprobante
          </Texto>
          {!opcionesAdjunto && !comprobante ? (
            <Fila titulo="Adjuntar comprobante" derecha="+" onPress={() => setOpcionesAdjunto(true)} />
          ) : (
          <SelectorComprobante
            valor={comprobante}
            onCambio={(c) => {
              setComprobante(c);
              if (!c) setOpcionesAdjunto(false);
              setErrores((e) => ({ ...e, comprobante: undefined }));
              // Otra foto (o ninguna): el resultado anterior de la IA se borra.
              revision.reiniciar();
            }}
            deshabilitado={enviando}
            error={errores.comprobante}
          />
          )}
          {errores.comprobante && !opcionesAdjunto && !comprobante ? <Aviso mensaje={errores.comprobante} /> : null}
          {esFotoParaIa(comprobante) ? (
            <RevisionComprobanteIa
              revisando={revision.revisando}
              resultado={revision.resultado}
              error={revision.error}
              deshabilitado={enviando}
              onRevisar={revisarConIa}
              puedeUsarDatos={datosLeidos !== null}
              onUsarDatos={usarDatosLeidos}
            />
          ) : null}
        </View>
      </View>
    </PantallaPila>
  );
}

/**
 * Resumen del período arriba (maqueta Formulario): el mes, "Cambiar" (si hay otro período reportable),
 * en dos columnas el canon del período y su fecha límite, y la referencia de pago del período que se
 * reporta (P1-A1: debe verse en el comprobante). Todo del servidor.
 */
function ResumenPeriodo({
  periodo,
  puedeCambiar,
  cambiando,
  onCambiar,
}: {
  periodo: PeriodoCuenta;
  puedeCambiar: boolean;
  cambiando: boolean;
  onCambiar: () => void;
}) {
  return (
    <View testID="resumen-periodo" style={estilos.resumen}>
      <View style={estilos.filaResumen}>
        <View style={estilos.flex}>
          <Texto variante="secundario" color={v2.colores.textoTer}>
            Período
          </Texto>
          <Texto variante="tituloSeccion" color={v2.colores.tinta} accessibilityRole="header">
            {mesDePeriodo(periodo.periodo)}
          </Texto>
        </View>
        {puedeCambiar ? (
          <Pressable
            accessibilityRole="button"
            accessibilityHint="Muestra los períodos que puedes reportar"
            accessibilityState={{ expanded: cambiando }}
            onPress={onCambiar}
            style={estilos.cambiar}
          >
            <Texto variante="etiqueta" color={v2.colores.tinta}>
              Cambiar
            </Texto>
          </Pressable>
        ) : null}
      </View>
      <View style={estilos.columnas}>
        <View style={estilos.flex}>
          <Texto variante="secundario" color={v2.colores.textoTer}>
            Canon
          </Texto>
          <Texto variante="valor" color={v2.colores.tinta} cifras>
            {centavosAPesosTexto(periodo.canonVigenteCentavos)}
          </Texto>
        </View>
        <View style={estilos.flex}>
          <Texto variante="secundario" color={v2.colores.textoTer}>
            Fecha límite
          </Texto>
          <Texto variante="valor" color={v2.colores.tinta} cifras>
            {formatearFechaCorta(periodo.fechaLimite)}
          </Texto>
        </View>
      </View>
      <ReferenciaPago
        referencia={periodo.referencia}
        nota={NOTA_REFERENCIA_COMPROBANTE}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: espaciado.sm },
  formulario: { gap: espaciado.xl },
  campo: { gap: 10 },
  flex: { flex: 1, minWidth: 0 },
  resumen: {
    gap: 14,
    paddingVertical: 14,
    borderTopWidth: 1.5,
    borderBottomWidth: 1,
    borderTopColor: v2.colores.tinta,
    borderBottomColor: v2.colores.linea,
  },
  filaResumen: { flexDirection: 'row', alignItems: 'flex-start', gap: espaciado.sm },
  cambiar: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: espaciado.sm,
    borderRadius: radios.pildora,
    borderWidth: 1,
    borderColor: v2.colores.lineaFuerte,
  },
  columnas: { flexDirection: 'row', gap: espaciado.sm },
});
