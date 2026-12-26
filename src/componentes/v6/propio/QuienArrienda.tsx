// Alguien con cuenta tomó la invitación: quién es, qué propone y cómo quedaría la cuenta. Solo quien vive ahí dice si es
// quien le arrienda; hasta entonces no se crea nada.
import { useRouter } from 'expo-router';
import { useState } from 'react';

import {
  type InvitacionDetalle,
  type MiArriendo,
  obtenerMiArriendo,
  responderInvitacion,
} from '../../../api/miArriendo';
import { esCodigo } from '../../../api/errores';
import { useInvitacion } from '../../../consultas/miArriendo';
import { useEnvio } from '../../../consultas/useEnvio';
import { useContratoSeleccionado } from '../../../inquilino/ContratoSeleccionado';
import { comoVaLaInvitacion } from '../../../miArriendo/textos';
import { conMayuscula, mesDelPeriodo, mesesDe } from '../../../pagos/presentacion';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { useVolver } from '../../navegacion/useVolver';
import { Boton } from '../Boton';
import { CabeceraMomento, CabeceraTitulo } from '../Cabeceras';
import { PieDecision } from '../contratos/PieDecision';
import { LineaResultado, ResultadoAccion } from '../contratos/ResultadoAccion';
import { CuentaPorMeses } from '../CuentaPorMeses';
import { ErrorConReintento } from '../ErrorConReintento';
import { EstadoVacio } from '../EstadoVacio';
import { Esqueleto } from '../Esqueleto';
import { Aviso } from '../../Aviso';
import { AvisoV6, Pasos, type PasoV6 } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../Textos';
import { rutaPropia } from './rutas';

const TITULO = '¿Es quien te arrienda?';
type Propuesta = NonNullable<InvitacionDetalle['propuesta']>;

const nombreDeMes = (mes: string) => conMayuscula(mesDelPeriodo(`${mes.slice(0, 7)}-01`));

export function QuienArrienda({ arriendo: a }: { arriendo: MiArriendo }) {
  const router = useRouter();
  const volver = useVolver(rutaPropia(a.id));
  const consulta = useInvitacion(a.id, a.invitacion?.id ?? null);
  const { seleccionar, lista } = useContratoSeleccionado();
  const envio = useEnvio('inquilino');
  const [entiendo, setEntiendo] = useState(false);
  const [cambio, setCambio] = useState(false);
  const [aceptados, setAcepto] = useState<number | null>(null);
  /** Cuántos de sus pagos pasaron con recibo. `null`: no ha aceptado. Si la respuesta se perdió, se sabe por el arriendo. */
  const acepto =
    aceptados ??
    (a.estado === 'PASO_A_CONTRATO' ? a.pagos.filter((p) => p.pago_id !== null).length : null);
  const [yaNoVale, setYaNoVale] = useState(false);
  const detalle = consulta.data;
  const propuesta = detalle?.propuesta ?? null;

  if (acepto !== null) {
    return (
      <ResultadoAccion
        dibujo="contrato"
        titulo="Ya tienes tu contrato"
        acciones={
          <Boton
            testID="entrar-al-contrato"
            titulo="Ir a mi inicio"
            onPress={() =>
              void (async () => {
                // Con mala señal puede no haber llegado todavía cuál es: con otro contrato, abriría el viejo.
                const contratoId =
                  a.contrato_id ??
                  (await obtenerMiArriendo(a.id).then(
                    (nuevo) => nuevo.contrato_id,
                    () => null,
                  ));
                if (contratoId) seleccionar(contratoId);
                router.dismissTo('/mi-panel');
              })()
            }
          />
        }
      >
        <LineaResultado>
          {`${
            acepto === 0
              ? ''
              : acepto === 1
                ? 'El pago que marcó ya tiene recibo. '
                : `Los ${acepto} pagos que marcó ya tienen recibo. `
          }Lo que anotaste queda guardado en Cuenta.`}
        </LineaResultado>
      </ResultadoAccion>
    );
  }

  // El error de ahora manda sobre lo que se alcanzó a ver antes.
  const vieja = yaNoVale || esCodigo(consulta.error, 'PROPUESTA_YA_NO_VALE');
  if (!detalle || !propuesta || vieja) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo={TITULO} onVolver={volver} />}>
        {vieja ? (
          <EstadoVacio
            dibujo="sobre"
            titulo="Lo que te propusieron ya no se puede hacer"
            detalle="Pídele que lo envíe otra vez desde su cuenta."
          />
        ) : a.invitacion?.estado === 'NO_ES' ? (
          <EstadoVacio dibujo="sobre" {...comoVaLaInvitacion(a.invitacion)} />
        ) : !a.invitacion || detalle ? (
          <EstadoVacio
            dibujo="sobre"
            titulo="No hay nada por responder"
            detalle="Cuando alguien tome tu invitación con su cuenta, sale aquí."
          />
        ) : consulta.isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento
            que="lo que te proponen"
            error={consulta.error}
            onReintentar={() => void consulta.refetch()}
          />
        )}
      </Pantalla>
    );
  }

  const responder = (respuesta: 'ES_QUIEN_ME_ARRIENDA' | 'NO_ES') =>
    void envio.enviar(
      () => responderInvitacion(a.id, detalle.id, { respuesta, huella: propuesta.huella }),
      {
        alExito: () => {
          if (respuesta === 'NO_ES') return volver();
          void lista.refetch();
          return setAcepto(propuesta.pagos_aceptados.length);
        },
        atender: (falla) => {
          if (!esCodigo(falla, 'PROPUESTA_CAMBIO', 'PROPUESTA_YA_NO_VALE')) return false;
          // Se muestra lo nuevo y hay que volver a mirarlo: la casilla se suelta.
          setEntiendo(false);
          if (esCodigo(falla, 'PROPUESTA_CAMBIO')) setCambio(true);
          else setYaNoVale(true);
          return true;
        },
      },
    );

  return (
    <Pantalla
      testID="quien-arrienda"
      cabecera={
        <CabeceraMomento
          tema="ambar"
          dibujo="cedula"
          titulo={`¿${propuesta.arrendador_nombre} es quien te arrienda?`}
          bajada="Abrió tu invitación con su cuenta"
          onVolver={volver}
        />
      }
      pie={
        <>
          {envio.error ? <Aviso mensaje={envio.error} /> : null}
          <PieDecision
            marcada={entiendo}
            onMarcar={setEntiendo}
            titulo="Sí, es quien me arrienda"
            enviando={envio.enviando}
            onConfirmar={() => responder('ES_QUIEN_ME_ARRIENDA')}
          />
          <Boton
            testID="no-es"
            variante="secundario"
            titulo="No es"
            deshabilitado={envio.enviando}
            onPress={() => responder('NO_ES')}
          />
        </>
      }
    >
      {cambio ? (
        <AvisoV6
          testID="propuesta-cambio"
          tono="ambar"
          dibujo="alerta"
          titulo="Cambió lo que te propone"
          texto="Esto es lo nuevo. Míralo otra vez antes de responder."
        />
      ) : null}
      <LoQuePropone propuesta={propuesta} />
      <TusPagos propuesta={propuesta} />
      <AvisoV6
        dibujo="contrato"
        titulo="Si dices que sí"
        texto="Se crea el contrato en RentCheck con estos datos y los dos ven lo mismo. Si no es, no se crea nada y la invitación se cierra."
      />
    </Pantalla>
  );
}

function LoQuePropone({ propuesta }: { propuesta: Propuesta }) {
  const c = propuesta.condiciones;
  const saldo = c.saldo_anterior_centavos ?? 0;
  const datos: PasoV6[] = [
    {
      dibujo: 'casa',
      cuando: 'Dónde queda',
      que: [c.lugar, c.direccion, c.ciudad].filter(Boolean).join(', '),
    },
    {
      dibujo: 'cedula',
      cuando: 'Tú, en el contrato',
      que: [c.inquilino_nombre, c.inquilino_telefono].filter(Boolean).join(', '),
    },
    {
      dibujo: 'billetes',
      cuando: 'Pagas al mes',
      que: `${centavosAPesosTexto(c.canon_centavos)}, el día ${c.dia_pago}`,
    },
    { dibujo: 'calendario', cuando: 'Empezó', que: formatearFechaLarga(c.fecha_inicio) },
    { dibujo: 'calendario_ok', cuando: 'Va hasta', que: formatearFechaLarga(c.fecha_fin) },
    {
      dibujo: 'contrato',
      cuando: 'Cómo lo acordaron',
      que: c.acuerdo === 'ESCRITO' ? 'Por escrito' : 'De palabra',
    },
    {
      dibujo: 'cuaderno',
      cuando: 'Las cuentas van desde',
      que: `${nombreDeMes(c.cuentas_desde)} de ${c.cuentas_desde.slice(0, 4)}`,
    },
    ...(saldo > 0
      ? [
          {
            dibujo: 'monedas',
            cuando: 'Dice que ya debías',
            que: centavosAPesosTexto(saldo),
          } as const,
        ]
      : []),
    ...(c.deposito_centavos
      ? [
          {
            dibujo: 'monedas',
            cuando: 'Depósito',
            que: centavosAPesosTexto(c.deposito_centavos),
          } as const,
        ]
      : []),
  ];
  return (
    <Grupo testID="lo-que-propone">
      <Seccion>Lo que propone</Seccion>
      <Pasos sueltos pasos={datos} />
    </Grupo>
  );
}

const ESTADO: Record<Propuesta['meses'][number]['estado'], { texto: string; tono?: 'verde' }> = {
  PAGADO: { texto: 'Pagado', tono: 'verde' },
  PARCIAL: { texto: 'Pagado en parte' },
  SIN_PAGAR: { texto: 'Sin pagar' },
  POR_VENIR: { texto: 'Por venir' },
};

function TusPagos({ propuesta: p }: { propuesta: Propuesta }) {
  return (
    <Grupo testID="tus-pagos">
      <Seccion>Así quedaría la cuenta</Seccion>
      <CuentaPorMeses
        renglones={p.meses.map((m) => ({
          clave: m.mes,
          mes: `${nombreDeMes(m.mes)} de ${m.mes.slice(0, 4)}`,
          cambio:
            m.estado === 'PARCIAL'
              ? `${centavosAPesosTexto(m.pagado_centavos)} de ${centavosAPesosTexto(m.arriendo_centavos)}`
              : centavosAPesosTexto(m.arriendo_centavos),
          valor: ESTADO[m.estado]?.texto ?? 'Por verificar',
          tono: ESTADO[m.estado]?.tono,
        }))}
      />
      {p.pagos_aceptados.length > 0 ? (
        <Cuerpo>
          {p.pagos_aceptados.length === 1
            ? `Dice que recibió el pago de ${mesesDe(p.pagos_aceptados)}. Queda con recibo.`
            : `Dice que recibió los pagos de ${mesesDe(p.pagos_aceptados)}. Quedan con recibo.`}
        </Cuerpo>
      ) : null}
      {p.pagos_no_aceptados.length > 0 ? (
        <AvisoV6
          testID="pagos-no-aceptados"
          tono="ambar"
          dibujo="alerta"
          titulo={`No marcó ${p.pagos_no_aceptados.length === 1 ? 'el pago' : 'los pagos'} de ${mesesDe(p.pagos_no_aceptados)}`}
          texto={`Si aceptas, no ${p.pagos_no_aceptados.length === 1 ? 'pasa' : 'pasan'} al contrato. Tu anotación se conserva.`}
        />
      ) : null}
      {p.sin_pagar_centavos > 0 ? (
        <Cuerpo>{`Saldrían sin pagar ${centavosAPesosTexto(p.sin_pagar_centavos)} de meses que ya se vencieron.`}</Cuerpo>
      ) : (
        <Apoyo>No quedaría nada vencido.</Apoyo>
      )}
    </Grupo>
  );
}
