import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { abrirDesacuerdoPago, type PagoRespuesta } from '@/api/pagos';
import { ContratoNoEncontrado } from '@/componentes/inquilino/PortalInquilino';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace } from '@/componentes/v6/Acciones';
import { Boton } from '@/componentes/v6/Boton';
import { Burbuja } from '@/componentes/v6/Burbuja';
import { CabeceraMomento, CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Contacto } from '@/componentes/v6/Contacto';
import type { NombreDibujo } from '@/componentes/v6/dibujos';
import { EfectivoPorConfirmar } from '@/componentes/v6/inquilino/EfectivoPorConfirmar';
import { diaYMes, nombreOArrendador } from '@/componentes/v6/inquilino/formato';
import { HojaContar } from '@/componentes/v6/inquilino/HojaContar';
import { cuandoDeCadaQuien, NoCoinciden } from '@/componentes/v6/inquilino/NoCoinciden';
import { HojaNoFueAsi, PagoAnotado } from '@/componentes/v6/inquilino/PagoAnotado';
import { AvisoV6, Dato } from '@/componentes/v6/Listas';
import { Aclarar } from '@/componentes/v6/pagos/Aclarar';
import { CajaComprobante } from '@/componentes/v6/pagos/CajaComprobante';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Cuerpo, Seccion } from '@/componentes/v6/Textos';
import {
  useContratoInquilino,
  useEstadoCuentaInquilino,
  useRefrescarSiNoEncontrado,
} from '@/consultas/inquilino';
import { useActualizarMiPago, useMisPagos } from '@/consultas/pagos';
import { useEnvio } from '@/consultas/useEnvio';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { textoMotivoAnulacion } from '@/pagos/anulacion';
import { estaAbierto } from '@/pagos/desacuerdo';
import { mesDelPeriodo, primerNombre } from '@/pagos/presentacion';
import { diaDePeriodo, periodosReportables, textoMotivoRechazo } from '@/pagos/reglas';
import {
  deLoQueCubre,
  esEfectivo,
  esperaRespuesta,
  esSaldoAnterior,
  textoMedio,
} from '@/pagos/situacion';
import { tipografiaV6, type TemaV6 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaLarga } from '@/utilidades/fechas';

const TITULO = 'Lo que enviaste';

/** Qué se dice de un envío según lo que respondió el arrendador. El valor va abajo, nunca al lado del dibujo. */
function momento(
  pago: PagoRespuesta,
  quien: string,
): { tema: TemaV6; titulo: string; bajada?: string; dibujo: NombreDibujo } {
  const cubre = deLoQueCubre(pago);
  switch (pago.estado) {
    case 'RECHAZADO':
      return {
        tema: 'rojoSuave',
        titulo: `No aprobaron tu pago ${cubre}`,
        dibujo: 'calendario_x',
      };
    case 'APROBADO':
      return pago.quien_anoto === 'ARRENDADOR'
        ? { tema: 'menta', titulo: `${quien} anotó tu pago ${cubre}`, dibujo: 'calendario_ok' }
        : { tema: 'menta', titulo: `Aprobaron tu pago ${cubre}`, dibujo: 'calendario_ok' };
    case 'REEMPLAZADO':
      return {
        tema: 'gris',
        titulo: 'Después enviaste otro',
        bajada: `Este comprobante ${cubre} ya no cuenta`,
        dibujo: 'recibosolo',
      };
    case 'ANULADO':
      return {
        tema: 'gris',
        titulo: `Anularon tu pago ${cubre}`,
        bajada: 'Ya no cuenta en tus cuentas',
        dibujo: 'recibosolo',
      };
    case 'PENDIENTE':
      return {
        tema: 'azulSuave',
        titulo: `${quien} está revisando tu pago ${cubre}`,
        bajada: 'Te avisamos cuando responda',
        dibujo: 'recibosolo',
      };
    default:
      // Un estado que esta versión de la app no conoce: no se dice cómo va.
      return { tema: 'gris', titulo: `Tu pago ${cubre}`, dibujo: 'recibosolo' };
  }
}

// Un pago de quien vive ahí (v6, pantallas 73 y 145 a 147): lo que envió o lo que le anotaron, cómo va, el archivo y
// qué se puede hacer. Manda `situacion`: lo que está por confirmar o no coincide nunca se ve como pagado. El inquilino no tiene un endpoint de un solo pago (B-65): sale de su lista de pagos.
export default function Enviado() {
  const router = useRouter();
  const { id, contratoId } = useLocalSearchParams<{ id: string; contratoId?: string }>();
  const { lista, contratoId: elegido } = useContratoSeleccionado();
  const volver = useVolver('/pagos');
  const idContrato = contratoId ?? elegido;
  const contrato = lista.data?.find((c) => c.id === idContrato);
  const hay = contrato !== undefined;
  const pagos = useMisPagos(idContrato ?? '', hay);
  const cuenta = useEstadoCuentaInquilino(idContrato ?? '', hay);
  const detalle = useContratoInquilino(idContrato ?? '', hay);
  const noEncontrado = useRefrescarSiNoEncontrado(pagos.error) || (lista.data !== undefined && !hay);
  const [refrescando, setRefrescando] = useState(false);
  const envio = useEnvio('inquilino');
  const actualizar = useActualizarMiPago(idContrato ?? '');
  const [contando, setContando] = useState(false);
  /** El pago al que acaba de decir que está bien: se queda en «Listo» aunque la lista ya cambió. */
  const [respondiendo, setRespondiendo] = useState<string | null>(null);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([pagos.refetch(), cuenta.refetch()]);
    } finally {
      setRefrescando(false);
    }
  }

  const pago = noEncontrado ? undefined : pagos.data?.find((p) => p.id === id);
  if (!pago || !contrato) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo={TITULO} onVolver={volver} />}>
        {noEncontrado ? (
          <ContratoNoEncontrado />
        ) : pagos.data !== undefined ? (
          <EstadoVacio
            dibujo="recibosolo"
            titulo="No encontramos este comprobante"
            detalle="Puede que sea de otro contrato."
          />
        ) : lista.isPending || pagos.isPending ? (
          lista.data === undefined && !lista.isPending ? (
            <ErrorConReintento que="tus contratos" error={lista.error} onReintentar={() => void lista.refetch()} />
          ) : (
            <Esqueleto filas={3} />
          )
        ) : (
          <ErrorConReintento que="tu pago" error={pagos.error} onReintentar={() => void pagos.refetch()} />
        )}
      </Pantalla>
    );
  }

  const arrendador = detalle.data?.arrendador;
  const nombre = arrendador ? primerNombre(arrendador.nombre) : null;
  const Quien = nombre ?? 'Tu arrendador';
  const dia = diaDePeriodo(pago.periodo);
  const reportable =
    !esSaldoAnterior(pago) &&
    periodosReportables(cuenta.data?.periodos ?? [], contrato.estado).some(
      (p) => diaDePeriodo(p.periodo) === dia,
    );
  const efectivo = esEfectivo(pago);
  const enviarOtro = () =>
    router.push({
      pathname: '/reportar-pago',
      params: {
        contratoId: contrato.id,
        periodo: dia,
        ...(efectivo ? { medio: 'EFECTIVO' } : {}),
      },
    });
  const verRecibo = () =>
    router.push({
      pathname: '/mi-contrato/[id]/recibo',
      params: { id: contrato.id, pagoId: pago.id },
    } as unknown as Href);

  const loAnotaron = pago.quien_anoto === 'ARRENDADOR';
  const conArchivo = pago.comprobante_url !== null || pago.comprobante_tipo !== null;
  const medio = textoMedio(pago.medio);
  const datos = (
    <Grupo>
      <Seccion>{loAnotaron ? 'Lo que anotó' : efectivo ? 'Lo que anotaste' : TITULO}</Seccion>
      <Dato nombre="Cuánto" valor={centavosAPesosTexto(pago.monto_centavos)} />
      <Dato nombre="Qué día pagaste" valor={formatearFechaLarga(pago.fecha_reportada)} />
      {medio ? <Dato nombre="Cómo" valor={medio} /> : null}
      {pago.entregado_por ? <Dato nombre="La entregó" valor={pago.entregado_por} /> : null}
      {pago.recibido_por ? <Dato nombre="La recibió" valor={pago.recibido_por} /> : null}
      <Dato
        nombre={loAnotaron ? `${Quien} lo anotó` : efectivo ? 'Cuándo lo anotaste' : 'Cuándo lo enviaste'}
        valor={`El ${diaYMes(pago.creado_en)}`}
      />
      {/* En efectivo o anotado por quien arrienda no hay comprobante: no se deja el hueco. */}
      {conArchivo || !(efectivo || loAnotaron) ? (
        <CajaComprobante
          pagoId={pago.id}
          tipo={pago.comprobante_tipo}
          url={pago.comprobante_url}
          obtenerFresco={async () => (await pagos.refetch()).data?.find((p) => p.id === pago.id)}
        />
      ) : null}
    </Grupo>
  );
  const comun = {
    onVolver: volver,
    refrescando,
    onRefrescar: () => void arrastrar(),
  };

  // ---- No coinciden ----
  if (estaAbierto(pago.desacuerdo)) {
    return (
      <NoCoinciden
        {...comun}
        pago={pago}
        desacuerdo={pago.desacuerdo}
        arrendador={arrendador}
        otra={Quien}
      >
        {datos}
      </NoCoinciden>
    );
  }

  // ---- Le anotaron un pago y falta que responda (o acaba de decir que está bien) ----
  if (esperaRespuesta(pago) || respondiendo === pago.id) {
    return (
      <PagoAnotado
        {...comun}
        key={pago.id}
        pago={pago}
        nombre={nombre}
        onVerRecibo={verRecibo}
        onInicio={() => router.dismissTo('/mi-panel')}
        onConfirmado={() => setRespondiendo(pago.id)}
      />
    );
  }

  // ---- Falta que confirmen el efectivo ----
  if (pago.estado === 'PENDIENTE' && efectivo) {
    return (
      <EfectivoPorConfirmar {...comun} pago={pago} nombre={nombre} telefono={arrendador?.telefono}>
        {datos}
        {reportable ? <Enlace titulo="Corregir lo que anoté" onPress={enviarOtro} /> : null}
      </EfectivoPorConfirmar>
    );
  }

  const rechazo =
    pago.estado === 'RECHAZADO'
      ? textoMotivoRechazo(pago.motivo_rechazo, pago.mensaje_rechazo)
      : pago.estado === 'ANULADO'
        ? {
            motivo: textoMotivoAnulacion(pago.motivo_anulacion),
            mensaje: pago.mensaje_anulacion?.trim() || null,
          }
        : null;

  let pie;
  if (pago.estado === 'RECHAZADO' && reportable) {
    pie = efectivo ? (
      <Boton
        titulo={`Pagar ${mesDelPeriodo(pago.periodo)}`}
        detalle="En efectivo o por transferencia"
        onPress={() =>
          router.push({
            pathname: '/como-pagar',
            params: { contratoId: contrato.id, periodo: dia },
          } as unknown as Href)
        }
      />
    ) : (
      <Boton titulo="Enviar otro comprobante" onPress={enviarOtro} />
    );
  } else if (pago.estado === 'PENDIENTE' && reportable) {
    pie = <Boton variante="secundario" titulo="Reemplazar comprobante" onPress={enviarOtro} />;
  } else if (pago.estado === 'APROBADO') {
    pie = <Boton titulo="Ver el recibo" onPress={verRecibo} />;
  } else if (pago.estado === 'ANULADO' && !pago.desacuerdo) {
    pie = (
      <Boton
        testID="no-estoy-de-acuerdo"
        variante="secundario"
        titulo="No estoy de acuerdo"
        detalle="Cuentas tu versión"
        onPress={() => {
          envio.setError(null);
          setContando(true);
        }}
      />
    );
  }
  // Lo que se respondió desde un enlace se puede corregir desde la cuenta.
  const porEnlace = pago.estado === 'APROBADO' && loAnotaron && pago.respondido_medio === 'ENLACE';

  return (
    <>
      <Pantalla
        refrescando={refrescando}
        onRefrescar={() => void arrastrar()}
        cabecera={<CabeceraMomento {...momento(pago, Quien)} onVolver={volver} />}
        pie={pie}
      >
        {rechazo && (rechazo.motivo || rechazo.mensaje) ? (
          <Grupo>
            <Seccion>{`${Quien} dice`}</Seccion>
            <Burbuja testID="motivo-rechazo">
              {rechazo.motivo ? <Cuerpo style={tipografiaV6.dato}>{rechazo.motivo}</Cuerpo> : null}
              {rechazo.mensaje ? <Cuerpo>{rechazo.mensaje}</Cuerpo> : null}
            </Burbuja>
          </Grupo>
        ) : null}
        {pago.estado === 'APROBADO' && loAnotaron && pago.respuesta_inquilino ? (
          <AvisoV6
            testID="tu-respuesta"
            dibujo="medalla"
            titulo={porEnlace ? 'Se respondió desde el enlace' : 'Dijiste que está bien'}
            texto={porEnlace ? 'La respuesta fue que está bien.' : undefined}
          >
            {porEnlace ? (
              <Enlace
                alInicio
                titulo="No fue así"
                onPress={() => {
                  envio.setError(null);
                  setContando(true);
                }}
              />
            ) : null}
          </AvisoV6>
        ) : null}
        {pago.desacuerdo ? (
          <Aclarar
            desacuerdo={pago.desacuerdo}
            rol="inquilino"
            otra={Quien}
            cuando={cuandoDeCadaQuien(pago, pago.desacuerdo)}
            mientrasTanto=""
            acciones={[]}
            onAgregar={async () => undefined}
          />
        ) : null}
        {pago.estado === 'RECHAZADO' ? (
          <>
            {efectivo ? null : (
              <AvisoV6
                dibujo="banco"
                titulo="Primero mira tu banco"
                texto="Confirma que la plata sí salió de tu cuenta."
              />
            )}
            {arrendador?.telefono ? (
              <Grupo>
                <Seccion>{`Habla con ${primerNombre(arrendador.nombre)}`}</Seccion>
                <Contacto nombre={arrendador.nombre} telefono={arrendador.telefono} />
              </Grupo>
            ) : null}
          </>
        ) : null}
        {datos}
      </Pantalla>
      {pago.estado === 'ANULADO' ? (
        <HojaContar
          visible={contando}
          titulo="¿No estás de acuerdo?"
          explicacion={`Quedan las dos versiones: la tuya y la de ${nombreOArrendador(nombre)}. El pago sigue anulado mientras lo aclaran.`}
          boton="Decir que no estoy de acuerdo"
          enviando={envio.enviando}
          error={envio.error}
          onCerrar={() => setContando(false)}
          onEnviar={(texto) =>
            void envio.enviar(() => abrirDesacuerdoPago(pago.id, texto), {
              alExito: (respuesta) => {
                setContando(false);
                actualizar(respuesta);
              },
            })
          }
        />
      ) : porEnlace ? (
        <HojaNoFueAsi
          pago={pago}
          quien={nombreOArrendador(nombre)}
          visible={contando}
          envio={envio}
          onCerrar={() => setContando(false)}
        />
      ) : null}
    </>
  );
}
