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
  conMayuscula,
  fraseTrasRechazo,
  primerNombre,
  selloDePeriodo,
  siguienteEnCola,
} from '../../../pagos/presentacion';
import { comoSePago, estaAbierto } from '../../../pagos/desacuerdo';
import { efectoDeAprobar, validarRechazo } from '../../../pagos/reglas';
import { deLoQueCubre, esDeUnMes, esEfectivo, queCubre } from '../../../pagos/situacion';
import { v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { MensajeAccion } from '../../contratos/AccionesContrato';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { CabeceraCifra, CabeceraMomento } from '../Cabeceras';
import { AvisoV6, Etiqueta, Pasos } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { Seccion } from '../Textos';
import { CajaComprobante } from './CajaComprobante';
import { DatosDelPago } from './DatosDelPago';
import { VerMas } from '../VerMas';
import { vibrarAdvertencia, vibrarExito } from '../vibrar';
import { HojaAprobar, HojaRechazar } from './HojasPago';
import { PagoResuelto } from './PagoResuelto';

interface Props {
  pago: PagoRespuesta;
  /** Vuelve a pedir el pago (para tener la URL del comprobante fresca). */
  refrescar: () => Promise<PagoRespuesta | undefined>;
  alVolver: () => void;
  /** Abre otro comprobante de la cola (reemplaza esta pantalla). */
  alIrA: (pagoId: string) => void;
}

const ocupado = (fase: string) => fase === 'enviando' || fase === 'verificando';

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
  const mes = queCubre(pago);
  const monto = centavosAPesosTexto(pago.monto_centavos);
  const efectivo = esEfectivo(pago);
  const conFoto = pago.comprobante_url !== null || pago.comprobante_tipo !== null;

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
  const quedo = esDeUnMes(pago) ? selloDePeriodo(estadoPeriodo) : null;
  const { siguiente } = posicion;

  // ---- Recién resuelto ----
  // Dijo que la plata no llegó: de una vez se ven las dos versiones y cómo aclararlo.
  if (rechazadoAhora && respuestaRechazar && estaAbierto(respuestaRechazar.desacuerdo)) {
    // Con lo último que se leyó, para que lo que se agregue aquí mismo se vea.
    const alDia = estaAbierto(pago.desacuerdo) || !pendiente ? pago : respuestaRechazar;
    return (
      <PagoResuelto
        pago={alDia}
        refrescar={refrescar}
        alVolver={alVolver}
        siguiente={
          siguiente ? (
            <Enlace titulo="Revisar el siguiente" onPress={() => alIrA(siguiente.id)} />
          ) : null
        }
      />
    );
  }
  if (aprobadoAhora || rechazadoAhora) {
    const despues =
      siguiente !== null ? (
        <Boton
          variante={aprobadoAhora ? 'secundario' : 'principal'}
          titulo="Revisar el siguiente"
          detalle={`${primerNombre(siguiente.contrato.inquilino.nombre)}, ${queCubre(siguiente)}`}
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
          `${nombre} verá por qué y podrá enviar otro ${efectivo ? 'pago' : 'comprobante'}.`,
          esDeUnMes(pago)
            ? fraseTrasRechazo(
                respuestaRechazar?.periodo_cuenta?.estado ?? pago.periodo_cuenta?.estado,
              )
            : null,
        ]
          .filter(Boolean)
          .join(' ')
      : `${nombre} ya tiene su recibo ${deLoQueCubre(pago)} por ${monto}.`;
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

  // ---- Ya procesado, o recién dicho que la plata no llegó ----
  if (!puedeDecidir) {
    return (
      <PagoResuelto
        pago={pago}
        refrescar={refrescar}
        alVolver={alVolver}
        mensajes={
          <>
            {mensajesAprobar}
            {mensajesRechazar}
          </>
        }
      />
    );
  }

  // ---- Por decidir ----
  const valor = avisoDeValor(pago);
  const hojaRechazoAbierta = hojaRechazo;
  const comoFue = comoSePago(pago);
  // Lo que no es el arriendo de un mes no tiene con qué comparar el valor.
  const avisoValor =
    !esDeUnMes(pago) || (efectivo && valor.tipo === 'correcto') ? null : (
      <AvisoV6
        testID="aviso-valor"
        dibujo={valor.tipo === 'correcto' ? 'medalla' : 'alerta'}
        titulo={valor.titulo}
        texto={efectivo ? undefined : valor.texto}
      />
    );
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
            frase={efectivo ? '¿Los recibiste?' : '¿Te llegaron?'}
            cifra={monto}
            explicacion={
              efectivo
                ? `${inquilino.nombre} dice que los entregó en efectivo, por ${mes}, ${unidad.nombre}`
                : `${inquilino.nombre} dice que pagó ${mes}${comoFue ? ` ${comoFue}` : ''}, ${unidad.nombre}`
            }
          />
        }
        pie={
          <View testID="pie-decidir" style={estilos.pie}>
            <Boton
              titulo={efectivo ? 'Sí, los recibí' : 'Sí, ya me llegó'}
              detalle={`${nombre} recibe su recibo`}
              cargando={ocupado(aprobar.fase)}
              tituloCargando="Aprobando…"
              deshabilitado={bloqueada}
              onPress={() => {
                if (!bloqueada) setHojaAprobar(true);
              }}
            />
            <Boton
              variante="secundario"
              titulo={efectivo ? 'No los he recibido' : 'No me ha llegado'}
              detalle={efectivo ? 'Le decimos que no coincide' : 'Le dices qué pasó'}
              testID="rechazar-con-motivo"
              deshabilitado={bloqueada}
              onPress={() => {
                if (bloqueada) return;
                if (efectivo && motivo === null) setMotivo('EFECTIVO_NO_RECIBIDO');
                setHojaRechazo(true);
              }}
            />
          </View>
        }
      >
        {mensajesAprobar}
        {hojaRechazoAbierta ? null : mensajesRechazar}
        {efectivo ? (
          <>
            <Grupo testID="lo-que-anoto">
              <Seccion>{`Lo que anotó ${nombre}`}</Seccion>
              <Pasos
                sueltos
                pasos={[
                  { dibujo: 'reloj', cuando: 'Cuándo', que: formatearFechaLarga(pago.fecha_reportada) },
                  { dibujo: 'cedula', cuando: 'A quién', que: pago.recibido_por ?? 'A ti' },
                  ...(pago.entregado_por
                    ? [
                        {
                          dibujo: 'billetes' as const,
                          cuando: 'Quién la entregó',
                          que: pago.entregado_por,
                        },
                      ]
                    : []),
                  {
                    dibujo: 'camara',
                    cuando: 'Prueba',
                    que: conFoto ? 'Puso una foto' : 'No puso foto',
                  },
                ]}
              />
            </Grupo>
            {conFoto ? comprobante : null}
            {avisoValor}
            <AvisoV6
              testID="cuenta-la-plata"
              tono="ambar"
              dibujo="alerta"
              titulo="Cuenta la plata primero"
              texto={
                !esDeUnMes(pago)
                  ? 'Al decir que sí, el pago cuenta y sale el recibo.'
                  : efectoDeAprobar(pago) === 'PARCIAL'
                    ? `Al decir que sí, ${mes} queda pagado en parte y sale el recibo.`
                    : `Al decir que sí, ${mes} queda pagado y sale el recibo.`
              }
            />
          </>
        ) : (
          <>
            {comprobante}
            {avisoValor}
          </>
        )}
        <VerMas testID="ver-datos-pago" titulo="Ver los datos del pago" tituloAbierto="Ocultar los datos">
          <DatosDelPago pago={pago} />
        </VerMas>
        {siguiente ? (
          <Enlace titulo="Dejar este y ver el siguiente" onPress={() => alIrA(siguiente.id)} />
        ) : null}
      </Pantalla>

      <HojaAprobar
        visible={hojaAprobar}
        titulo={efectivo ? '¿Ya contaste la plata?' : undefined}
        boton={efectivo ? 'Sí, los recibí' : undefined}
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
        efectivo={efectivo}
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
  const mes = queCubre(pago);
  const monto = centavosAPesosTexto(pago.monto_centavos);
  const efecto = esDeUnMes(pago) ? efectoDeAprobar(pago) : null;
  if (!efecto) return `${nombre} recibe su recibo ${deLoQueCubre(pago)} por ${monto}.`;
  const como = efecto === 'PAGADO' ? 'pagado' : 'pagado en parte';
  return `${unidad.nombre} queda con ${mes} ${como} y ${nombre} recibe su recibo por ${monto}.`;
}

const estilos = StyleSheet.create({ pie: { gap: 8, backgroundColor: v6.colores.fondo } });
