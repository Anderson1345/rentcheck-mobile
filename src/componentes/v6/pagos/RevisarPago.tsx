// Revisar un pago (v6, pantallas 15 a 19): cuánto dicen que pagaron, el comprobante, si el valor es el que falta, y
// la decisión (siempre con una hoja de confirmación o con motivo). Ya resuelto, dice cómo quedó el mes. La lógica es
// la de siempre: mismas mutaciones, recuperación tras «sin respuesta», 409 y URL firmada siempre fresca. Todo valor
// (saldo del mes, estado del período) lo manda el servidor; aquí solo se dice con palabras.
import { type Href, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  aprobarPago,
  type MotivoRechazoPago,
  type PagoRespuesta,
  rechazarPago,
} from '../../../api/pagos';
import { useAccionPago, usePagos } from '../../../consultas/pagos';
import {
  avisoDeValor,
  compararReportadoEsperado,
  conMayuscula,
  fraseTrasRechazo,
  mesDelPeriodo,
  primerNombre,
  selloDePeriodo,
  siguienteEnCola,
} from '../../../pagos/presentacion';
import { efectoDeAprobar, textoMotivoRechazo, validarRechazo } from '../../../pagos/reglas';
import { v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { MensajeAccion } from '../../contratos/AccionesContrato';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { CabeceraCifra, CabeceraMomento } from '../Cabeceras';
import { AvisoV6, Dato, Etiqueta } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { Apoyo } from '../Textos';
import { CajaComprobante } from './CajaComprobante';
import { vibrarAdvertencia, vibrarExito } from '../vibrar';
import { HojaAprobar, HojaRechazar } from './HojasPago';

interface Props {
  pago: PagoRespuesta;
  /** Vuelve a pedir el pago (para tener la URL del comprobante fresca). */
  refrescar: () => Promise<PagoRespuesta | undefined>;
  alVolver: () => void;
  /** Abre otro comprobante de la cola (reemplaza esta pantalla). */
  alIrA: (pagoId: string) => void;
}

const ocupado = (fase: string) => fase === 'enviando' || fase === 'verificando';

/** Qué se dice encima de la cifra de un pago que ya se resolvió. */
const FRASE_RESUELTO: Record<string, string> = {
  APROBADO: 'Pago aprobado',
  RECHAZADO: 'No aprobaste este pago',
  REEMPLAZADO: 'Lo reemplazó otro comprobante',
};

/** Lo que hay que comparar con el banco: fecha, referencia, dónde, teléfono y cuánto falta del mes. */
function DatosDelPago({ pago }: { pago: PagoRespuesta }) {
  const { inquilino, unidad } = pago.contrato;
  const { esperado } = compararReportadoEsperado(pago);
  const pendiente = pago.estado === 'PENDIENTE';
  return (
    <Grupo testID="datos-pago">
      {pendiente && esperado !== null ? (
        <Dato
          testID="falta-del-mes"
          nombre={`Lo que falta de ${mesDelPeriodo(pago.periodo)}`}
          valor={centavosAPesosTexto(esperado)}
        />
      ) : null}
      <Dato nombre="Dice que pagó el" valor={formatearFechaLarga(pago.fecha_reportada)} />
      {pago.referencia ? (
        <View>
          <Dato nombre="Referencia" valor={pago.referencia} />
          {pendiente ? <Apoyo>Debe aparecer en el comprobante.</Apoyo> : null}
        </View>
      ) : null}
      <Dato nombre="Lugar" valor={`${unidad.nombre}, ${unidad.inmueble.direccion}`} />
      <Dato nombre="Teléfono" valor={inquilino.telefono} />
    </Grupo>
  );
}

export function RevisarPago({ pago, refrescar, alVolver, alIrA }: Props) {
  const router = useRouter();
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

  // Dónde estaba este pago en la cola: al resolverse sale de ella y «el siguiente» sigue en su lugar.
  const [indicePrevio, setIndicePrevio] = useState<number | null>(null);
  const posicion = siguienteEnCola(cola.data, pago.id, indicePrevio);
  if (posicion.indice !== null && posicion.indice !== indicePrevio) setIndicePrevio(posicion.indice);

  const pendiente = pago.estado === 'PENDIENTE';
  const aprobadoAhora = aprobar.fase === 'exito';
  const rechazadoAhora = rechazar.fase === 'exito';
  useEffect(() => {
    if (aprobadoAhora) vibrarExito();
  }, [aprobadoAhora]);
  useEffect(() => {
    if (rechazadoAhora) vibrarAdvertencia();
  }, [rechazadoAhora]);
  const trabajando = ocupado(aprobar.fase) || ocupado(rechazar.fase);
  const bloqueada = trabajando || aprobar.fase === 'incierto' || rechazar.fase === 'incierto';
  const puedeDecidir = pendiente && !aprobadoAhora && !rechazadoAhora;
  const { inquilino, unidad } = pago.contrato;
  const nombre = primerNombre(inquilino.nombre);
  const mes = mesDelPeriodo(pago.periodo);
  const monto = centavosAPesosTexto(pago.monto_centavos);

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

  const verRecibo = () =>
    router.push({ pathname: '/pago/[id]/recibo', params: { id: pago.id } } as unknown as Href);

  const estadoPeriodo =
    (aprobadoAhora ? respuestaAprobar?.periodo_cuenta?.estado : undefined) ??
    pago.periodo_cuenta?.estado;
  const quedo = selloDePeriodo(estadoPeriodo);
  const { siguiente } = posicion;

  // ---- Recién resuelto ----
  if (aprobadoAhora || rechazadoAhora) {
    const despues =
      siguiente !== null ? (
        <Boton
          variante={aprobadoAhora ? 'secundario' : 'principal'}
          titulo="Revisar el siguiente"
          detalle={`${primerNombre(siguiente.contrato.inquilino.nombre)}, ${mesDelPeriodo(siguiente.periodo)}`}
          onPress={() => alIrA(siguiente.id)}
        />
      ) : null;
    const titulo = rechazadoAhora
      ? `Le contestaste a ${nombre}`
      : quedo === 'abono'
        ? `${conMayuscula(mes)} tiene un abono`
        : quedo === 'pagado'
          ? 'Quedó pagado'
          : 'Pago aprobado';
    const frase = rechazadoAhora
      ? [
          `${nombre} verá por qué y podrá enviar otro comprobante.`,
          fraseTrasRechazo(
            respuestaRechazar?.periodo_cuenta?.estado ?? pago.periodo_cuenta?.estado,
          ),
        ]
          .filter(Boolean)
          .join(' ')
      : `${nombre} ya tiene su recibo de ${mes} por ${monto}.`;
    return (
      <Pantalla
        testID="resultado-pago"
        cabecera={
          <CabeceraMomento
            tema={aprobadoAhora ? 'menta' : 'gris'}
            titulo={titulo}
            bajada={frase}
            dibujo={aprobadoAhora ? 'recibo' : 'sobre'}
            onVolver={alVolver}
          />
        }
        pie={
          <>
            {aprobadoAhora ? <Boton titulo="Ver el recibo" onPress={verRecibo} /> : null}
            {despues}
            {siguiente === null || rechazadoAhora ? (
              <Boton
                variante={rechazadoAhora && siguiente === null ? 'principal' : 'secundario'}
                titulo="Volver a Pagos"
                onPress={alVolver}
              />
            ) : null}
          </>
        }
      />
    );
  }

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
  const comprobante = (
    <CajaComprobante
      pagoId={pago.id}
      tipo={pago.comprobante_tipo}
      url={pago.comprobante_url}
      obtenerFresco={refrescar}
    />
  );

  // ---- Ya procesado: solo lectura ----
  if (!puedeDecidir) {
    const rechazo =
      pago.estado === 'RECHAZADO'
        ? textoMotivoRechazo(pago.motivo_rechazo, pago.mensaje_rechazo)
        : null;
    const comoQuedo =
      pago.estado !== 'APROBADO' || quedo === null
        ? null
        : quedo === 'pagado'
          ? `${conMayuscula(mes)} quedó pagado`
          : `${conMayuscula(mes)} tiene un abono`;
    return (
      <Pantalla
        cabecera={
          <CabeceraCifra
            onVolver={alVolver}
            frase={FRASE_RESUELTO[pago.estado] ?? 'Pago'}
            cifra={monto}
            explicacion={`${inquilino.nombre}, ${mes}, ${unidad.nombre}`}
          />
        }
        pie={
          pago.estado === 'APROBADO' ? <Boton titulo="Ver el recibo" onPress={verRecibo} /> : undefined
        }
      >
        {mensajesAprobar}
        {mensajesRechazar}
        {comoQuedo ? <AvisoV6 dibujo="medalla" titulo={comoQuedo} /> : null}
        {rechazo?.motivo || rechazo?.mensaje ? (
          <AvisoV6
            testID="motivo-rechazo"
            dibujo="sobre"
            titulo={rechazo.motivo ?? 'Le escribiste'}
            texto={rechazo.mensaje ?? undefined}
          />
        ) : null}
        {comprobante}
        <DatosDelPago pago={pago} />
      </Pantalla>
    );
  }

  // ---- Por decidir ----
  const valor = avisoDeValor(pago);
  const hojaRechazoAbierta = hojaRechazo;
  return (
    <>
      <Pantalla
        cabecera={
          <CabeceraCifra
            onVolver={alVolver}
            derecha={
              posicion.n !== null && posicion.m > 1 ? (
                <Etiqueta sobreGris texto={`${posicion.n} de ${posicion.m}`} />
              ) : undefined
            }
            frase="¿Te llegaron?"
            cifra={monto}
            explicacion={`${inquilino.nombre} dice que pagó ${mes}, ${unidad.nombre}`}
          />
        }
        pie={
          <View testID="pie-decidir" style={estilos.pie}>
            <Boton
              titulo="Sí, ya me llegó"
              detalle={`${nombre} recibe su recibo`}
              icono="visto"
              cargando={ocupado(aprobar.fase)}
              tituloCargando="Aprobando…"
              deshabilitado={bloqueada}
              onPress={() => {
                if (!bloqueada) setHojaAprobar(true);
              }}
            />
            <Boton
              variante="secundario"
              titulo="No me ha llegado"
              detalle="Le dices qué pasó"
              icono="cerrar"
              testID="rechazar-con-motivo"
              deshabilitado={bloqueada}
              onPress={() => {
                if (!bloqueada) setHojaRechazo(true);
              }}
            />
          </View>
        }
      >
        {mensajesAprobar}
        {hojaRechazoAbierta ? null : mensajesRechazar}
        {comprobante}
        <AvisoV6
          testID="aviso-valor"
          dibujo={valor.tipo === 'correcto' ? 'medalla' : 'alerta'}
          titulo={valor.titulo}
          texto={valor.texto}
        />
        <DatosDelPago pago={pago} />
        {siguiente ? (
          <Enlace titulo="Dejar este y ver el siguiente" onPress={() => alIrA(siguiente.id)} />
        ) : null}
      </Pantalla>

      <HojaAprobar
        visible={hojaAprobar}
        resumen={resumenDeAprobar(pago)}
        enviando={ocupado(aprobar.fase)}
        onConfirmar={() => void confirmarAprobar()}
        onCancelar={() => {
          if (!bloqueada) setHojaAprobar(false);
        }}
      />
      <HojaRechazar
        visible={hojaRechazoAbierta}
        nombre={nombre}
        motivo={motivo}
        onMotivo={(valorMotivo) => {
          setMotivo(valorMotivo);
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
    </>
  );
}

/** Lo que pasa al aprobar. Cómo queda el mes solo se dice si el servidor mandó los datos del período. */
function resumenDeAprobar(pago: PagoRespuesta): string {
  const { inquilino, unidad } = pago.contrato;
  const nombre = primerNombre(inquilino.nombre);
  const mes = mesDelPeriodo(pago.periodo);
  const monto = centavosAPesosTexto(pago.monto_centavos);
  const efecto = efectoDeAprobar(pago);
  if (!efecto) return `${nombre} recibe su recibo de ${mes} por ${monto}.`;
  const como = efecto === 'PAGADO' ? 'pagado' : 'pagado en parte';
  return `${unidad.nombre} queda con ${mes} ${como} y ${nombre} recibe su recibo por ${monto}.`;
}

const estilos = StyleSheet.create({ pie: { gap: 8, backgroundColor: v6.colores.fondo } });
