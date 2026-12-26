import { useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactNode, useMemo, useState } from 'react';
import { View } from 'react-native';

import type { PeriodoCuenta } from '@/api/contratos';
import type { ContratoInquilinoResumen } from '@/api/inquilino';
import type { RespuestaLecturaComprobante } from '@/api/lectorComprobante';
import { Aviso } from '@/componentes/Aviso';
import { CampoDinero } from '@/componentes/CampoDinero';
import { SelectorFecha } from '@/componentes/contratos/SelectorFecha';
import { ContratoNoEncontrado } from '@/componentes/inquilino/PortalInquilino';
import { SelectorComprobante } from '@/componentes/pagos/SelectorComprobante';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { ErrorDeEnvio } from '@/componentes/v6/ErrorDeEnvio';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace } from '@/componentes/v6/Acciones';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { LineaResultado, ResultadoAccion } from '@/componentes/v6/contratos/ResultadoAccion';
import { ComprobanteElegido } from '@/componentes/v6/inquilino/ComprobanteElegido';
import { nombreDelMes, nombreOArrendador } from '@/componentes/v6/inquilino/formato';
import { LecturaDelComprobante } from '@/componentes/v6/inquilino/LecturaDelComprobante';
import { MesesParaEscoger, PasoMes } from '@/componentes/v6/inquilino/PasoMes';
import { ReportarEfectivo } from '@/componentes/v6/inquilino/ReportarEfectivo';
import { AvisoV6 } from '@/componentes/v6/Listas';
import { Interruptor } from '@/componentes/v6/Opciones';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { RespuestaPuesta } from '@/componentes/v6/RespuestaPuesta';
import { Apoyo, Cuerpo, Seccion } from '@/componentes/v6/Textos';
import { useIaActiva } from '@/consultas/capacidades';
import {
  useContratoInquilino,
  useEstadoCuentaInquilino,
  usePanelInquilino,
  useRefrescarSiNoEncontrado,
} from '@/consultas/inquilino';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { fraseContraLoQueFalta } from '@/inquilino/mesQueManda';
import {
  datosLeidosAplicables,
  esFotoParaIa,
  NOTA_PRIVACIDAD_IA,
} from '@/pagos/lecturaComprobante';
import { primerNombre } from '@/pagos/presentacion';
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
import { useLectorIa } from '@/preferencias/lectorIa';
import type { Comprobante } from '@/utilidades/comprobante';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaLarga, hoyBogota } from '@/utilidades/fechas';

const TITULO = 'Envía el comprobante';
const TITULO_EFECTIVO = 'Pagaste en efectivo';

// Enviar el comprobante (v6, pantallas 70 a 72): mes y foto, datos (leídos por la IA o a mano) y enviado. Recibe el
// contrato y, opcionalmente, el período. Con `medio=EFECTIVO` es otro formulario: sin comprobante obligatorio ni IA.
export default function ReportarPago() {
  const { contratoId, periodo, medio } = useLocalSearchParams<{
    contratoId?: string;
    periodo?: string;
    medio?: string;
  }>();
  const efectivo = medio === 'EFECTIVO';
  const { lista } = useContratoSeleccionado();
  const volver = useVolver('/pagos');

  const contrato = lista.data?.find((c) => c.id === contratoId);
  if (!contrato) {
    return (
      <Pantalla
        cabecera={<CabeceraTitulo titulo={efectivo ? TITULO_EFECTIVO : TITULO} onVolver={volver} />}
      >
        {lista.data !== undefined ? (
          <ContratoNoEncontrado />
        ) : lista.isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento
            que="tus contratos"
            error={lista.error}
            onReintentar={() => void lista.refetch()}
          />
        )}
      </Pantalla>
    );
  }
  return (
    <Formulario contrato={contrato} periodoParam={periodo} efectivo={efectivo} onVolver={volver} />
  );
}

function Formulario({
  contrato,
  periodoParam,
  efectivo,
  onVolver,
}: {
  contrato: ContratoInquilinoResumen;
  periodoParam: string | undefined;
  efectivo: boolean;
  onVolver: () => void;
}) {
  const router = useRouter();
  const id = contrato.id;
  const cuenta = useEstadoCuentaInquilino(id);
  // El panel solo sirve para sugerir el período cuando no llegó uno por parámetro.
  const necesitaPanel = !periodoParam && contrato.estado === 'ACTIVO';
  const panel = usePanelInquilino(id, necesitaPanel);
  // Solo para decir para quién es el comprobante; si falla, se dice «tu arrendador».
  const detalle = useContratoInquilino(id, true);
  const [abierto, setAbierto] = useState<PeriodoCuenta | null>(null);
  const noEncontrado = useRefrescarSiNoEncontrado(cuenta.error);
  const marco = (contenido: ReactNode) => (
    <Pantalla
      cabecera={<CabeceraTitulo titulo={efectivo ? TITULO_EFECTIVO : TITULO} onVolver={onVolver} />}
    >
      {contenido}
    </Pantalla>
  );

  if (noEncontrado) {
    return marco(
      <ContratoNoEncontrado
        textoBoton="Ver mis contratos"
        onPress={() => router.push('/mis-contratos')}
      />,
    );
  }
  if (cuenta.data === undefined) {
    return marco(
      cuenta.isPending ? (
        <Esqueleto filas={3} />
      ) : (
        <ErrorConReintento
          que="los meses por pagar"
          error={cuenta.error}
          onReintentar={() => void cuenta.refetch()}
        />
      ),
    );
  }
  if (necesitaPanel && panel.isPending) return marco(<Esqueleto filas={3} />);

  const proximo =
    panel.data && 'proximo_periodo' in panel.data ? panel.data.proximo_periodo?.periodo : undefined;
  const deHoy = periodoInicial(cuenta.data.periodos, contrato.estado, [periodoParam, proximo]);
  // Con el que se abrió: al enviar, la cuenta cambia y ese mes puede salir de los que se pueden pagar.
  if (deHoy !== null && abierto === null) setAbierto(deHoy);
  const inicial = abierto ?? deHoy;
  if (inicial === null) {
    return marco(<Cuerpo>Este contrato no tiene meses por pagar.</Cuerpo>);
  }
  const arrendador = detalle.data?.arrendador;
  if (efectivo) {
    return (
      <ReportarEfectivo
        contrato={contrato}
        periodos={periodosReportables(cuenta.data.periodos, contrato.estado)}
        inicial={inicial}
        arrendador={arrendador ? primerNombre(arrendador.nombre) : null}
        telefono={arrendador?.telefono}
        onVolver={onVolver}
        onInicio={() => router.dismissTo('/mi-panel')}
      />
    );
  }
  return (
    <Campos
      contrato={contrato}
      periodos={periodosReportables(cuenta.data.periodos, contrato.estado)}
      inicial={inicial}
      arrendador={arrendador ? primerNombre(arrendador.nombre) : null}
      onVolver={onVolver}
    />
  );
}

function Campos({
  contrato,
  periodos,
  inicial,
  arrendador,
  onVolver,
}: {
  contrato: ContratoInquilinoResumen;
  periodos: PeriodoCuenta[];
  inicial: PeriodoCuenta;
  /** Primer nombre del arrendador, si el detalle lo trae. */
  arrendador: string | null;
  onVolver: () => void;
}) {
  const router = useRouter();
  const reporte = useReportarPago(contrato.id);
  const lector = useLectorIa();
  // Sin lector con IA en el servidor, todo va a mano (RD5-8d).
  const iaActiva = useIaActiva();
  const hoy = useMemo(() => hoyBogota(), []);
  const [elegido, setElegido] = useState(inicial);
  const [monto, setMonto] = useState<number | null>(montoSugerido(inicial));
  const [fecha, setFecha] = useState(hoy);
  const [comprobante, setComprobante] = useState<Comprobante | null>(null);
  const [errores, setErrores] = useState<{ monto?: string; fecha?: string }>({});
  // La lectura solo llena lo que la persona no ha escrito (vacío o valor automático).
  const [montoEscrito, setMontoEscrito] = useState(false);
  const [fechaEscrita, setFechaEscrita] = useState(false);
  // La casilla arranca según la preferencia guardada; lo que se toque aquí manda.
  const [casilla, setCasilla] = useState<boolean | null>(null);
  const aMano = !iaActiva || (casilla ?? lector.activo === false);
  const [aplicado, setAplicado] = useState<RespuestaLecturaComprobante | null>(null);

  // Si ya no se puede pagar (se pagó mientras tanto), sigue siendo ese: nunca se pasa solo a otro mes.
  const periodo = periodos.find((p) => p.periodo === elegido.periodo) ?? elegido;
  const falta = montoSugerido(periodo);
  const aviso = avisoDeMonto(monto, periodo);
  const minimo = diaDePeriodo(contrato.fecha_inicio);
  const revision = useRevisionComprobante({
    comprobante,
    periodo: diaDePeriodo(periodo.periodo),
  });
  const mes = nombreDelMes(periodo.periodo);
  const enviando = reporte.fase === 'enviando';

  // Llegó una lectura: monto y fecha quedan prellenados (se ajusta al pintar, una vez por respuesta).
  if (revision.resultado && revision.resultado !== aplicado) {
    setAplicado(revision.resultado);
    const leidos = datosLeidosAplicables({
      lectura: revision.resultado.lectura,
      monto,
      montoEscrito,
      fecha,
      fechaEscrita,
      minimo,
      hoy,
    });
    if (leidos?.monto !== undefined) {
      setMonto(leidos.monto);
      setErrores((e) => ({ ...e, monto: undefined }));
    }
    if (leidos?.fecha !== undefined) {
      setFecha(leidos.fecha);
      setErrores((e) => ({ ...e, fecha: undefined }));
    }
  }

  /** Lee la foto con IA (solo JPEG o PNG; un PDF va a mano). Nunca envía el reporte. */
  function leer(
    foto: Comprobante,
    datos: { monto: number | null; fecha: string },
    delMes = periodo,
  ) {
    if (aMano || !esFotoParaIa(foto)) return;
    revision.revisar({
      contratoId: contrato.id,
      comprobante: foto,
      periodo: diaDePeriodo(delMes.periodo),
      montoCentavos: datos.monto,
      fechaReportada: datos.fecha,
    });
  }

  /** Lo que llenó la lectura anterior no se queda para otra foto u otro mes. */
  function sinLectura() {
    revision.reiniciar();
    setAplicado(null);
    if (!fechaEscrita) setFecha(hoy);
  }

  function cambiarFoto(foto: Comprobante | null) {
    sinLectura();
    const limpio = montoEscrito ? monto : falta;
    setMonto(limpio);
    setComprobante(foto);
    if (foto) leer(foto, { monto: limpio, fecha: fechaEscrita ? fecha : hoy });
  }

  function cambiarPeriodo(clave: string) {
    const nuevo = periodos.find((p) => p.periodo === clave);
    if (!nuevo) return;
    sinLectura();
    setElegido(nuevo);
    setMonto(montoSugerido(nuevo));
    setMontoEscrito(false);
    // Con la foto puesta, se lee contra el mes que quedó.
    if (comprobante) {
      leer(comprobante, { monto: montoSugerido(nuevo), fecha: fechaEscrita ? fecha : hoy }, nuevo);
    }
  }

  function escribirAMano() {
    setCasilla(true);
    sinLectura();
  }

  function enviar() {
    if (!comprobante) return;
    const nuevos: typeof errores = {};
    if (monto === null || monto < 1) nuevos.monto = 'Escribe el valor que pagaste.';
    if (fecha > hoy || fecha < minimo) {
      nuevos.fecha = 'La fecha del pago debe estar entre el inicio del contrato y hoy.';
    }
    setErrores(nuevos);
    if (monto === null || monto < 1 || nuevos.fecha) return;
    // El doble toque y la clave de idempotencia los resuelve useReportarPago.
    void reporte.enviar({
      periodo: diaDePeriodo(periodo.periodo),
      montoCentavos: monto,
      fechaReportada: fecha,
      comprobante,
    });
  }

  const quien = nombreOArrendador(arrendador);
  const reemplazo =
    periodo.estado === 'EN_REVISION' ? (
      <Aviso tono="advertencia" mensaje={AVISO_REEMPLAZO} />
    ) : null;

  if (reporte.fase === 'exito') {
    return (
      <ResultadoAccion
        dibujo="sobre"
        titulo="Listo, ya lo enviaste"
        acciones={
          <>
            <Boton titulo="Volver al inicio" onPress={() => router.dismissTo('/mi-panel')} />
            <Boton
              variante="secundario"
              titulo="Ver mis pagos"
              onPress={() => router.dismissTo('/pagos')}
            />
          </>
        }
      >
        <LineaResultado>
          {`${arrendador ?? 'Tu arrendador'} recibe el aviso de ${mes.toLowerCase()}. Cuando lo apruebe, te llega el recibo. Si no lo aprueba, verás por qué y podrás enviar otro.`}
        </LineaResultado>
      </ResultadoAccion>
    );
  }

  if (comprobante === null) {
    return (
      <Pantalla
        cabecera={
          <CabeceraTitulo
            titulo={TITULO}
            bajada={`${arrendador ?? 'Tu arrendador'} lo va a revisar`}
            onVolver={onVolver}
          />
        }
      >
        <PasoMes periodos={periodos} periodo={periodo} hoy={hoy} onCambiar={cambiarPeriodo} />
        {reemplazo}
        <Grupo>
          <Seccion>Sube la foto o el PDF</Seccion>
          <Apoyo>El pantallazo de la transferencia o la foto del recibo de consignación.</Apoyo>
          <SelectorComprobante
            valor={comprobante}
            onCambio={cambiarFoto}
            deshabilitado={lector.activo === null}
          />
        </Grupo>
        {iaActiva ? (
          <Interruptor
            titulo="Llenar los datos con IA"
            detalle={NOTA_PRIVACIDAD_IA}
            valor={!aMano}
            deshabilitado={lector.activo === null}
            onCambiar={(conIa) => {
              setCasilla(!conIa);
              if (!conIa) sinLectura();
            }}
          />
        ) : null}
      </Pantalla>
    );
  }

  const leyendo = revision.revisando;
  const leido = revision.resultado !== null && revision.resultado.semaforo !== 'SIN_LECTURA';
  const frase = fraseContraLoQueFalta(monto, falta, mes.toLowerCase());
  const cabecera = leyendo
    ? {
        titulo: 'Leyendo tu comprobante…',
        bajada: 'Tarda unos segundos. Después revisas y corriges lo que haga falta.',
      }
    : leido
      ? { titulo: '¿Está bien así?', bajada: 'Lo leímos de tu comprobante' }
      : {
          titulo: 'Escribe los datos del pago',
          bajada: `${arrendador ?? 'Tu arrendador'} verá la foto junto con estos datos`,
        };
  return (
    <Pantalla
      cabecera={<CabeceraTitulo {...cabecera} onVolver={onVolver} />}
      pie={
        leyendo ? undefined : (
          <>
            <ErrorDeEnvio envio={reporte} rol="inquilino" contratoId={contrato.id} />
            <Boton
              testID="enviar-comprobante"
              titulo={`Enviar a ${quien}`}
              tituloCargando="Enviando…"
              cargando={enviando}
              onPress={enviar}
            />
            <Boton
              variante="secundario"
              icono="camara"
              titulo={
                comprobante.type === 'application/pdf' ? 'Cambiar el archivo' : 'Cambiar la foto'
              }
              deshabilitado={enviando}
              onPress={() => cambiarFoto(null)}
            />
          </>
        )
      }
    >
      <ComprobanteElegido comprobante={comprobante} leyendo={leyendo} />
      {leyendo ? (
        <View accessibilityLiveRegion="polite" style={{ gap: 12 }}>
          <Apoyo>{NOTA_PRIVACIDAD_IA}</Apoyo>
          <Enlace titulo="Prefiero escribirlos yo" onPress={escribirAMano} />
        </View>
      ) : (
        <>
          {revision.error ? (
            <Grupo>
              <Aviso tono="advertencia" mensaje={revision.error} />
              <Enlace
                titulo="Volver a leer la foto"
                deshabilitado={enviando}
                onPress={() => leer(comprobante, { monto, fecha })}
              />
            </Grupo>
          ) : null}
          {revision.resultado ? <LecturaDelComprobante resultado={revision.resultado} /> : null}
          {reemplazo}
          <CampoDinero
            etiqueta="Cuánto pagaste"
            valorCentavos={monto}
            onCambio={(valor) => {
              setMonto(valor);
              setMontoEscrito(true);
              setErrores((e) => ({ ...e, monto: undefined }));
            }}
            error={errores.monto}
            ayuda={`De ${mes.toLowerCase()} faltan ${centavosAPesosTexto(falta)}`}
          />
          <View>
            {periodos.length > 1 ? (
              <RespuestaPuesta testID="respuesta-mes" pregunta="Es el pago de" respuesta={mes}>
                {(cerrar) => (
                  <MesesParaEscoger
                    periodos={periodos}
                    elegido={periodo.periodo}
                    onElegir={(clave) => {
                      cerrar();
                      cambiarPeriodo(clave);
                    }}
                  />
                )}
              </RespuestaPuesta>
            ) : null}
            <RespuestaPuesta
              testID="respuesta-fecha"
              pregunta="Lo pagaste"
              respuesta={fecha === hoy ? 'Hoy' : formatearFechaLarga(fecha)}
              conListo
              abierta={errores.fecha !== undefined}
            >
              {() => (
                <SelectorFecha
                  etiqueta="Qué día"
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
              )}
            </RespuestaPuesta>
          </View>
          {frase && aviso === null ? <AvisoV6 dibujo="medalla" texto={frase} /> : null}
          {frase && aviso !== null ? (
            <Grupo>
              <Cuerpo>{frase}</Cuerpo>
              <Aviso
                tono={aviso === 'parcial' ? 'advertencia' : 'informacion'}
                mensaje={aviso === 'parcial' ? AVISO_PARCIAL : AVISO_MAYOR}
              />
            </Grupo>
          ) : null}
        </>
      )}
    </Pantalla>
  );
}
