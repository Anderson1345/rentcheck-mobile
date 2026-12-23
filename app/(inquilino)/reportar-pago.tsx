import { useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactNode, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { PeriodoCuenta } from '@/api/contratos';
import type { ContratoInquilinoResumen } from '@/api/inquilino';
import type { RespuestaLecturaComprobante } from '@/api/lectorComprobante';
import { Aviso } from '@/componentes/Aviso';
import { CampoDinero } from '@/componentes/CampoDinero';
import { SelectorFecha } from '@/componentes/contratos/SelectorFecha';
import { EsqueletoCarga } from '@/componentes/EsqueletoCarga';
import { ContratoNoEncontrado } from '@/componentes/inquilino/PortalInquilino';
import { ErrorConReintento } from '@/componentes/v5/ErrorConReintento';
import { SelectorComprobante } from '@/componentes/pagos/SelectorComprobante';
import { Boton } from '@/componentes/v5/Boton';
import { BotonTexto } from '@/componentes/v5/BotonTexto';
import { CasillaAMano } from '@/componentes/v5/inquilino/CasillaAMano';
import { ComprobanteElegido } from '@/componentes/v5/inquilino/ComprobanteElegido';
import { ComprobanteEnviado } from '@/componentes/v5/inquilino/ComprobanteEnviado';
import { estilosInquilino } from '@/componentes/v5/inquilino/estilos';
import { nombreDelMes } from '@/componentes/v5/inquilino/formato';
import { LecturaDelComprobante } from '@/componentes/v5/inquilino/LecturaDelComprobante';
import { MarcoReporte } from '@/componentes/v5/inquilino/MarcoReporte';
import { PasoMes } from '@/componentes/v5/inquilino/PasoMes';
import { Titular } from '@/componentes/v5/Titular';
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
import { hoyBogota } from '@/utilidades/fechas';

const SIN_MES = 'Tu comprobante';

// Reportar pago (v5, RD5-7): mes y foto, datos (leídos por la IA o a mano) y enviado. Pantalla de pila
// propia; recibe el contrato y, opcionalmente, el período.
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
      <MarcoReporte titulo={SIN_MES} onCerrar={volver}>
        {lista.isPending ? (
          <EsqueletoCarga filas={3} />
        ) : (
          <ErrorConReintento error={lista.error} onReintentar={() => void lista.refetch()} />
        )}
      </MarcoReporte>
    );
  }
  if (!contrato) {
    return (
      <MarcoReporte titulo={SIN_MES} onCerrar={volver}>
        <ContratoNoEncontrado textoBoton="Volver" onPress={volver} />
      </MarcoReporte>
    );
  }
  return <Formulario contrato={contrato} periodoParam={periodo} onCerrar={volver} />;
}

function Formulario({
  contrato,
  periodoParam,
  onCerrar,
}: {
  contrato: ContratoInquilinoResumen;
  periodoParam: string | undefined;
  onCerrar: () => void;
}) {
  const router = useRouter();
  const id = contrato.id;
  const cuenta = useEstadoCuentaInquilino(id);
  // El panel solo sirve para sugerir el período cuando no llegó uno por parámetro.
  const necesitaPanel = !periodoParam && contrato.estado === 'ACTIVO';
  const panel = usePanelInquilino(id, necesitaPanel);
  // Solo para decir para quién es el comprobante; si falla, la barra lo omite.
  const detalle = useContratoInquilino(id, true);
  const noEncontrado = useRefrescarSiNoEncontrado(cuenta.error);
  const marco = (contenido: ReactNode) => (
    <MarcoReporte titulo={SIN_MES} onCerrar={onCerrar}>
      {contenido}
    </MarcoReporte>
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
        <EsqueletoCarga filas={3} />
      ) : (
        <ErrorConReintento error={cuenta.error} onReintentar={() => void cuenta.refetch()} />
      ),
    );
  }
  if (necesitaPanel && panel.isPending) return marco(<EsqueletoCarga filas={3} />);

  const proximo =
    panel.data && 'proximo_periodo' in panel.data ? panel.data.proximo_periodo?.periodo : undefined;
  const inicial = periodoInicial(cuenta.data.periodos, contrato.estado, [periodoParam, proximo]);
  if (inicial === null) {
    return marco(
      <Text style={estilosInquilino.parrafo}>Este contrato no tiene períodos para reportar.</Text>,
    );
  }
  const arrendador = detalle.data?.arrendador;
  return (
    <Campos
      contrato={contrato}
      periodos={periodosReportables(cuenta.data.periodos, contrato.estado)}
      inicial={inicial}
      arrendador={arrendador ? primerNombre(arrendador.nombre) : null}
      onCerrar={onCerrar}
    />
  );
}

function Campos({
  contrato,
  periodos,
  inicial,
  arrendador,
  onCerrar,
}: {
  contrato: ContratoInquilinoResumen;
  periodos: PeriodoCuenta[];
  inicial: PeriodoCuenta;
  /** Primer nombre del arrendador, si el detalle lo trae. */
  arrendador: string | null;
  onCerrar: () => void;
}) {
  const router = useRouter();
  const reporte = useReportarPago(contrato.id);
  const lector = useLectorIa();
  // Sin lector con IA en el servidor, todo va a mano (RD5-8d).
  const iaActiva = useIaActiva();
  const hoy = useMemo(() => hoyBogota(), []);
  const [periodoElegido, setPeriodoElegido] = useState(inicial.periodo);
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
  // Volvió al primer paso a cambiar el mes, sin soltar la foto.
  const [enMes, setEnMes] = useState(false);
  const [aplicado, setAplicado] = useState<RespuestaLecturaComprobante | null>(null);

  const periodo = periodos.find((p) => p.periodo === periodoElegido) ?? inicial;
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
  function leer(foto: Comprobante, datos: { monto: number | null; fecha: string }) {
    if (aMano || !esFotoParaIa(foto)) return;
    revision.revisar({
      contratoId: contrato.id,
      comprobante: foto,
      periodo: diaDePeriodo(periodo.periodo),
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
    setEnMes(false);
    if (foto) leer(foto, { monto: limpio, fecha: fechaEscrita ? fecha : hoy });
  }

  function cambiarPeriodo(clave: string) {
    const nuevo = periodos.find((p) => p.periodo === clave);
    if (!nuevo) return;
    sinLectura();
    setPeriodoElegido(clave);
    setMonto(montoSugerido(nuevo));
    setMontoEscrito(false);
  }

  function continuar() {
    setEnMes(false);
    if (comprobante && !revision.resultado && !revision.revisando) {
      leer(comprobante, { monto, fecha });
    }
  }

  function escribirAMano() {
    setCasilla(true);
    sinLectura();
  }

  function enviar() {
    if (!comprobante) return;
    const nuevos: typeof errores = {};
    if (monto === null || monto < 1) nuevos.monto = 'Escribe el monto pagado.';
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

  const barra = {
    titulo: `Comprobante de ${mes.toLowerCase()}`,
    subtitulo: arrendador ? `para ${arrendador} · ${contrato.unidad.nombre}` : null,
    onCerrar,
  };
  const reemplazo =
    periodo.estado === 'EN_REVISION' ? (
      <Aviso tono="advertencia" mensaje={AVISO_REEMPLAZO} />
    ) : null;

  if (reporte.fase === 'exito') {
    return (
      <MarcoReporte {...barra}>
        <ComprobanteEnviado
          mes={mes}
          anio={periodo.periodo.slice(0, 4)}
          nombre={arrendador ?? 'tu arrendador'}
          onVerReporte={() => router.dismissTo('/pagos')}
          onInicio={() => router.dismissTo('/mi-panel')}
        />
      </MarcoReporte>
    );
  }

  if (comprobante === null || enMes) {
    return (
      <MarcoReporte
        {...barra}
        pie={
          comprobante ? (
            <Boton titulo="Continuar" onPress={continuar} />
          ) : (
            <Text style={estilosInquilino.nota}>
              Elige el mes y toma o sube la foto para seguir.
            </Text>
          )
        }
      >
        <PasoMes periodos={periodos} periodo={periodo} hoy={hoy} onCambiar={cambiarPeriodo} />
        {reemplazo}
        <View style={estilos.grupo}>
          <Titular nivel="seccion">Foto del comprobante</Titular>
          <Text style={estilosInquilino.nota}>
            El pantallazo de la transferencia o la foto del recibo de consignación.
          </Text>
          <SelectorComprobante
            valor={comprobante}
            onCambio={cambiarFoto}
            deshabilitado={lector.activo === null}
          />
          <CasillaAMano
            marcada={aMano}
            deshabilitada={!iaActiva || lector.activo === null}
            onCambiar={(marcada) => {
              setCasilla(marcada);
              if (marcada) sinLectura();
            }}
          />
          {aMano ? null : (
            <View>
              <Text style={estilosInquilino.nota}>
                {`${arrendador ?? 'Tu arrendador'} verá la foto al revisar tu pago.`}
              </Text>
              <Text style={estilosInquilino.nota}>{NOTA_PRIVACIDAD_IA}</Text>
            </View>
          )}
        </View>
      </MarcoReporte>
    );
  }

  const leyendo = revision.revisando;
  const leido = revision.resultado !== null && revision.resultado.semaforo !== 'SIN_LECTURA';
  const frase = fraseContraLoQueFalta(monto, falta, mes.toLowerCase());
  return (
    <MarcoReporte
      {...barra}
      pie={
        leyendo ? undefined : (
          <>
            {reporte.error ? <Aviso mensaje={reporte.error} /> : null}
            <Boton
              titulo="Enviar comprobante"
              tituloCargando="Enviando…"
              variante="ambar"
              cargando={enviando}
              onPress={enviar}
            />
          </>
        )
      }
    >
      <ComprobanteElegido
        comprobante={comprobante}
        leyendo={leyendo}
        deshabilitado={enviando}
        onCambiarFoto={() => cambiarFoto(null)}
        onCambiarMes={periodos.length > 1 ? () => setEnMes(true) : undefined}
      />
      {leyendo ? (
        <View accessibilityLiveRegion="polite" style={estilos.grupo}>
          <Titular>Leyendo el comprobante…</Titular>
          <Text style={estilosInquilino.parrafo}>
            Tarda unos segundos. Después revisas y corriges lo que haga falta.
          </Text>
          <Text style={estilosInquilino.nota}>{NOTA_PRIVACIDAD_IA}</Text>
          <BotonTexto titulo="Escribir los datos a mano" onPress={escribirAMano} />
        </View>
      ) : (
        <View style={estilos.grupo}>
          <Titular>{leido ? 'Esto leímos. Revísalo' : 'Escribe los datos del pago'}</Titular>
          <Text style={estilosInquilino.parrafo}>
            {leido
              ? 'Si algo no coincide con tu comprobante, corrígelo aquí.'
              : `${arrendador ?? 'Tu arrendador'} verá la foto junto con estos datos.`}
          </Text>
          {revision.error ? (
            <>
              <Aviso tono="advertencia" mensaje={revision.error} />
              <BotonTexto
                titulo="Volver a leer la foto"
                deshabilitado={enviando}
                onPress={() => leer(comprobante, { monto, fecha })}
              />
            </>
          ) : null}
          {revision.resultado ? <LecturaDelComprobante resultado={revision.resultado} /> : null}
          {reemplazo}
          <CampoDinero
            etiqueta="Monto pagado"
            valorCentavos={monto}
            onCambio={(valor) => {
              setMonto(valor);
              setMontoEscrito(true);
              setErrores((e) => ({ ...e, monto: undefined }));
            }}
            error={errores.monto}
            ayuda={`Saldo del período: ${centavosAPesosTexto(falta)}`}
          />
          {frase ? <Text style={estilosInquilino.fuerte}>{frase}</Text> : null}
          {aviso === 'parcial' ? <Aviso tono="advertencia" mensaje={AVISO_PARCIAL} /> : null}
          {aviso === 'mayor' ? <Aviso tono="informacion" mensaje={AVISO_MAYOR} /> : null}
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
      )}
    </MarcoReporte>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 12 },
});
