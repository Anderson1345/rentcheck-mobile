// Un pago que ya no espera decisión: aprobado, no aprobado, reemplazado, anulado o en desacuerdo (v6, pantallas 17 a
// 19, 141 y 143). Manda `situacion`: lo que está en desacuerdo nunca se ve como pagado y conforme.
import { type Href, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';

import { agregarVersionPago, type PagoRespuesta, resolverDesacuerdoPago } from '../../../api/pagos';
import { useEnvio } from '../../../consultas/useEnvio';
import { rutaCobrar } from '../../../inicio/cola';
import { textoMotivoAnulacion } from '../../../pagos/anulacion';
import { comoSePago, cuandoFue, estaAbierto, mientrasTanto } from '../../../pagos/desacuerdo';
import { queRespondio } from '../../../pagos/enlaces';
import { conMayuscula, primerNombre, selloDePeriodo } from '../../../pagos/presentacion';
import { diaDePeriodo, motivoParaQuienArrienda } from '../../../pagos/reglas';
import { aspectoDePago, deLoQueCubre, esDeUnMes, queCubre } from '../../../pagos/situacion';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { CabeceraCifra, CabeceraMomento } from '../Cabeceras';
import { Contacto } from '../Contacto';
import { LineaResultado, ResultadoAccion } from '../contratos/ResultadoAccion';
import { AvisoV6 } from '../Listas';
import { Pantalla } from '../Pantalla';
import { type AccionDeAclarar, Aclarar } from './Aclarar';
import { CajaComprobante } from './CajaComprobante';
import { DatosDelPago } from './DatosDelPago';
import { HojaAprobar } from './HojasPago';

interface Props {
  pago: PagoRespuesta;
  refrescar: () => Promise<PagoRespuesta | undefined>;
  alVolver: () => void;
  /** Lo que quedó por decir de aprobar o rechazar («Verificar»). */
  mensajes?: ReactNode;
  /** Pasar al siguiente por revisar, si se viene de decidir este. */
  siguiente?: ReactNode;
}

export function PagoResuelto({ pago, refrescar, alVolver, mensajes, siguiente }: Props) {
  const router = useRouter();
  const envio = useEnvio('arrendador');
  const [confirmando, setConfirmando] = useState(false);
  const [recibido, setRecibido] = useState<PagoRespuesta | null>(null);

  const { inquilino, unidad } = pago.contrato;
  const nombre = primerNombre(inquilino.nombre);
  const monto = centavosAPesosTexto(pago.monto_centavos);
  const params = { id: pago.id };
  const verRecibo = () => router.push({ pathname: '/pago/[id]/recibo', params } as unknown as Href);
  const anular = () => router.push({ pathname: '/pago/[id]/anular', params } as unknown as Href);

  // ---- Acaba de decir que sí la recibió ----
  if (recibido) {
    const quedo = selloDePeriodo(recibido.periodo_cuenta?.estado);
    return (
      <ResultadoAccion
        dibujo="recibo"
        titulo={
          !esDeUnMes(pago) || quedo === null
            ? 'El pago quedó aprobado'
            : quedo === 'pagado'
              ? `${conMayuscula(queCubre(pago))} quedó pagado`
              : `${conMayuscula(queCubre(pago))} tiene un abono`
        }
        acciones={
          <>
            <Boton titulo="Ver el recibo" onPress={verRecibo} />
            <Boton variante="secundario" titulo="Volver a Pagos" onPress={alVolver} />
          </>
        }
      >
        <LineaResultado>{`${nombre} recibe su recibo por ${monto}.`}</LineaResultado>
      </ResultadoAccion>
    );
  }

  const conFoto = pago.comprobante_url !== null || pago.comprobante_tipo !== null;
  // En efectivo o anotado por quien arrienda no hay comprobante: no se deja el hueco.
  const sinFotoEsNormal = pago.medio === 'EFECTIVO' || pago.quien_anoto === 'ARRENDADOR';
  const comprobante =
    conFoto || !sinFotoEsNormal ? (
      <CajaComprobante
        pagoId={pago.id}
        tipo={pago.comprobante_tipo}
        url={pago.comprobante_url}
        obtenerFresco={refrescar}
      />
    ) : null;

  const { desacuerdo } = pago;
  const cuando = { INQUILINO: undefined, ARRENDADOR: undefined } as {
    INQUILINO?: string;
    ARRENDADOR?: string;
  };
  if (desacuerdo) {
    const elPago = formatearFechaLarga(pago.fecha_reportada);
    if (desacuerdo.tipo === 'NO_LO_RECIBI') {
      cuando.INQUILINO = `Dice que fue el ${elPago}${pago.recibido_por ? `, a ${pago.recibido_por}` : ''}`;
      cuando.ARRENDADOR = cuandoFue(desacuerdo.abierto_en);
    } else {
      cuando.ARRENDADOR =
        desacuerdo.tipo === 'NO_DEBIO_ANULARSE' && pago.anulado_en
          ? cuandoFue(pago.anulado_en)
          : `Anotaste que fue el ${elPago}`;
      cuando.INQUILINO = cuandoFue(desacuerdo.abierto_en);
    }
  }

  // ---- No coinciden ----
  if (estaAbierto(desacuerdo)) {
    const acciones: AccionDeAclarar[] = [];
    if (desacuerdo.tipo === 'NO_LO_RECIBI') {
      acciones.push({
        clave: 'si-la-recibi',
        dibujo: 'billetes',
        titulo: 'Sí la recibí',
        detalle: 'El pago cuenta y sale el recibo',
        onPress: () => setConfirmando(true),
      });
    }
    if (desacuerdo.tipo === 'NO_LO_ENTREGUE') {
      acciones.push({
        clave: 'anular',
        dibujo: 'recibosolo',
        titulo: 'Anular el pago',
        detalle: 'Si te equivocaste al anotarlo',
        onPress: anular,
      });
    }
    if (desacuerdo.tipo === 'NO_DEBIO_ANULARSE') {
      acciones.push({
        clave: 'anotar',
        dibujo: 'billetes',
        titulo: 'Anotarlo otra vez',
        detalle: 'Si el pago sí era',
        onPress: () =>
          router.push({
            pathname: '/me-pago',
            params: {
              contratoId: pago.contrato_id,
              ...(esDeUnMes(pago) ? { periodo: diaDePeriodo(pago.periodo) } : {}),
              ...(pago.cobro_arreglo_id ? { cobroId: pago.cobro_arreglo_id } : {}),
              ...(pago.cuota_id ? { cuotaId: pago.cuota_id } : {}),
            },
          } as unknown as Href),
      });
    }
    const estado = esDeUnMes(pago) ? pago.periodo_cuenta?.estado : undefined;
    const debe = estado === 'VENCIDO' || estado === 'PARCIAL';
    return (
      <>
        <Pantalla
          testID="pago-en-desacuerdo"
          cabecera={
            <CabeceraMomento
              tema="gris"
              onVolver={alVolver}
              titulo={`No coinciden en el pago ${deLoQueCubre(pago)}`}
              bajada={[monto, comoSePago(pago)].filter(Boolean).join(', ')}
            />
          }
          // Si ese mes está atrasado, escribirle pasa por las reglas de cobrar.
          pie={
            <Contacto
              nombre={inquilino.nombre}
              telefono={inquilino.telefono}
              onEscribir={debe ? () => router.push(rutaCobrar(pago.contrato_id)) : undefined}
            />
          }
        >
          {mensajes}
          <Aclarar
            desacuerdo={desacuerdo}
            rol="arrendador"
            otra={nombre}
            cuando={cuando}
            mientrasTanto={mientrasTanto(pago, desacuerdo.tipo)}
            acciones={acciones}
            onAgregar={(texto, foto) => agregarVersionPago('arrendador', pago.id, texto, foto)}
          />
          {comprobante}
          <DatosDelPago pago={pago} />
          {siguiente}
        </Pantalla>
        <HojaAprobar
          visible={confirmando}
          titulo="¿Sí la recibiste?"
          boton="Sí la recibí"
          resumen={`El pago ${deLoQueCubre(pago)} por ${monto} cuenta desde ya y ${nombre} recibe su recibo.`}
          mensajes={envio.error ? <Aviso mensaje={envio.error} /> : null}
          enviando={envio.enviando}
          onConfirmar={() =>
            void envio.enviar(() => resolverDesacuerdoPago('arrendador', pago.id, 'SI_LO_RECIBI'), {
              alExito: (respuesta) => {
                setConfirmando(false);
                setRecibido(respuesta);
              },
            })
          }
          onCancelar={() => {
            if (!envio.enviando) setConfirmando(false);
          }}
        />
      </>
    );
  }

  // ---- Los demás: solo lectura ----
  const aprobado = pago.estado === 'APROBADO';
  const anulado = pago.estado === 'ANULADO';
  const rechazo =
    pago.estado === 'RECHAZADO' ? motivoParaQuienArrienda(pago) : null;
  const quedo = aprobado ? selloDePeriodo(pago.periodo_cuenta?.estado) : null;
  const mes = conMayuscula(queCubre(pago));
  return (
    <Pantalla
      cabecera={
        <CabeceraCifra
          onVolver={alVolver}
          frase={aspectoDePago(pago).arrendador}
          cifra={monto}
          explicacion={`${inquilino.nombre}, ${queCubre(pago)}, ${unidad.nombre}`}
        />
      }
      pie={
        aprobado || anulado ? (
          <Boton titulo={anulado ? 'Ver el recibo anulado' : 'Ver el recibo'} onPress={verRecibo} />
        ) : undefined
      }
    >
      {mensajes}
      {quedo && esDeUnMes(pago) ? (
        <AvisoV6
          dibujo="medalla"
          titulo={quedo === 'pagado' ? `${mes} quedó pagado` : `${mes} tiene un abono`}
        />
      ) : null}
      {anulado ? (
        <AvisoV6
          testID="motivo-anulacion"
          dibujo="recibosolo"
          titulo={
            pago.anulado_en ? `Lo anulaste el ${formatearFechaLarga(pago.anulado_en)}` : 'Lo anulaste'
          }
          texto={
            [textoMotivoAnulacion(pago.motivo_anulacion), pago.mensaje_anulacion]
              .filter(Boolean)
              .join('. ') || undefined
          }
        />
      ) : null}
      {rechazo?.motivo || rechazo?.mensaje ? (
        <AvisoV6
          testID="motivo-rechazo"
          dibujo="sobre"
          titulo={rechazo.motivo ?? 'Le escribiste'}
          texto={rechazo.mensaje ?? undefined}
        />
      ) : null}
      {aprobado && pago.quien_anoto === 'ARRENDADOR' ? (
        <AvisoV6
          testID="respuesta-inquilino"
          dibujo={pago.respuesta_inquilino === 'CONFIRMO' ? 'medalla' : 'lapiz'}
          titulo="Lo anotaste tú"
          texto={queRespondio(pago, nombre)}
        />
      ) : null}
      {desacuerdo ? (
        <Aclarar
          desacuerdo={desacuerdo}
          rol="arrendador"
          otra={nombre}
          cuando={cuando}
          mientrasTanto=""
          acciones={[]}
          onAgregar={async () => undefined}
        />
      ) : null}
      {comprobante}
      <DatosDelPago pago={pago} />
      {aprobado ? <Enlace titulo="Anular este pago" onPress={anular} /> : null}
      {siguiente}
    </Pantalla>
  );
}
