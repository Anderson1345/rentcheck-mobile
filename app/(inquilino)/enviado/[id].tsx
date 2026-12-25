import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import type { PagoRespuesta } from '@/api/pagos';
import { ContratoNoEncontrado } from '@/componentes/inquilino/PortalInquilino';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Boton } from '@/componentes/v6/Boton';
import { Burbuja } from '@/componentes/v6/Burbuja';
import { CabeceraMomento, CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Contacto } from '@/componentes/v6/Contacto';
import type { NombreDibujo } from '@/componentes/v6/dibujos';
import { diaYMes, nombreDelMes } from '@/componentes/v6/inquilino/formato';
import { AvisoV6, Dato } from '@/componentes/v6/Listas';
import { CajaComprobante } from '@/componentes/v6/pagos/CajaComprobante';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Cuerpo, Seccion } from '@/componentes/v6/Textos';
import {
  useContratoInquilino,
  useEstadoCuentaInquilino,
  useRefrescarSiNoEncontrado,
} from '@/consultas/inquilino';
import { useMisPagos } from '@/consultas/pagos';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { primerNombre } from '@/pagos/presentacion';
import { diaDePeriodo, periodosReportables, textoMotivoRechazo } from '@/pagos/reglas';
import { tipografiaV6, type TemaV6 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaLarga } from '@/utilidades/fechas';

const TITULO = 'Lo que enviaste';

/** Qué se dice de un envío según lo que respondió el arrendador. El valor va abajo, nunca al lado del dibujo. */
function momento(
  pago: PagoRespuesta,
  quien: string,
): { tema: TemaV6; titulo: string; bajada?: string; dibujo: NombreDibujo } {
  const mes = nombreDelMes(pago.periodo).toLowerCase();
  switch (pago.estado) {
    case 'RECHAZADO':
      return {
        tema: 'rojoSuave',
        titulo: `No aprobaron tu pago de ${mes}`,
        dibujo: 'calendario_x',
      };
    case 'APROBADO':
      return { tema: 'menta', titulo: `Aprobaron tu pago de ${mes}`, dibujo: 'calendario_ok' };
    case 'REEMPLAZADO':
      return {
        tema: 'gris',
        titulo: 'Después enviaste otro',
        bajada: `Este comprobante de ${mes} ya no cuenta`,
        dibujo: 'recibosolo',
      };
    case 'ANULADO':
      return {
        tema: 'gris',
        titulo: `Anularon tu pago de ${mes}`,
        bajada: 'Ya no cuenta en tus cuentas',
        dibujo: 'recibosolo',
      };
    default:
      return {
        tema: 'azulSuave',
        titulo: `${quien} está revisando tu pago de ${mes}`,
        bajada: 'Te avisamos cuando responda',
        dibujo: 'recibosolo',
      };
  }
}

// Un comprobante enviado (v6, pantalla 73 y los demás estados): qué respondieron, el archivo y qué se puede hacer. El
// inquilino no tiene un endpoint de un solo pago (B-65): sale de su lista de pagos.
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
            <ErrorConReintento error={lista.error} onReintentar={() => void lista.refetch()} />
          ) : (
            <Esqueleto filas={3} />
          )
        ) : (
          <ErrorConReintento error={pagos.error} onReintentar={() => void pagos.refetch()} />
        )}
      </Pantalla>
    );
  }

  const arrendador = detalle.data?.arrendador;
  const nombre = arrendador ? primerNombre(arrendador.nombre) : null;
  const dia = diaDePeriodo(pago.periodo);
  const reportable = periodosReportables(cuenta.data?.periodos ?? [], contrato.estado).some(
    (p) => diaDePeriodo(p.periodo) === dia,
  );
  const enviarOtro = () =>
    router.push({ pathname: '/reportar-pago', params: { contratoId: contrato.id, periodo: dia } });
  const rechazo =
    pago.estado === 'RECHAZADO'
      ? textoMotivoRechazo(pago.motivo_rechazo, pago.mensaje_rechazo)
      : null;

  let pie;
  if (pago.estado === 'RECHAZADO' && reportable) {
    pie = <Boton titulo="Enviar otro comprobante" onPress={enviarOtro} />;
  } else if (pago.estado === 'PENDIENTE' && reportable) {
    pie = <Boton variante="secundario" titulo="Reemplazar comprobante" onPress={enviarOtro} />;
  } else if (pago.estado === 'APROBADO') {
    pie = (
      <Boton
        titulo="Ver el recibo"
        onPress={() =>
          router.push({
            pathname: '/mi-contrato/[id]/recibo',
            params: { id: contrato.id, pagoId: pago.id },
          } as unknown as Href)
        }
      />
    );
  }

  return (
    <Pantalla
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={<CabeceraMomento {...momento(pago, nombre ?? 'Tu arrendador')} onVolver={volver} />}
      pie={pie}
    >
      {rechazo && (rechazo.motivo || rechazo.mensaje) ? (
        <Grupo>
          <Seccion>{`${nombre ?? 'Tu arrendador'} dice`}</Seccion>
          <Burbuja testID="motivo-rechazo">
            {rechazo.motivo ? <Cuerpo style={tipografiaV6.dato}>{rechazo.motivo}</Cuerpo> : null}
            {rechazo.mensaje ? <Cuerpo>{rechazo.mensaje}</Cuerpo> : null}
          </Burbuja>
        </Grupo>
      ) : null}
      {pago.estado === 'RECHAZADO' ? (
        <>
          <AvisoV6
            dibujo="banco"
            titulo="Primero mira tu banco"
            texto="Confirma que la plata sí salió de tu cuenta."
          />
          {arrendador?.telefono ? (
            <Grupo>
              <Seccion>{`Habla con ${primerNombre(arrendador.nombre)}`}</Seccion>
              <Contacto nombre={arrendador.nombre} telefono={arrendador.telefono} />
            </Grupo>
          ) : null}
        </>
      ) : null}
      <Grupo>
        <Seccion>{TITULO}</Seccion>
        <Dato nombre="Cuánto" valor={centavosAPesosTexto(pago.monto_centavos)} />
        <Dato nombre="Qué día pagaste" valor={formatearFechaLarga(pago.fecha_reportada)} />
        <Dato nombre="Cuándo lo enviaste" valor={`El ${diaYMes(pago.creado_en)}`} />
        <CajaComprobante
          pagoId={pago.id}
          tipo={pago.comprobante_tipo}
          url={pago.comprobante_url}
          obtenerFresco={async () => (await pagos.refetch()).data?.find((p) => p.id === pago.id)}
        />
      </Grupo>
    </Pantalla>
  );
}
