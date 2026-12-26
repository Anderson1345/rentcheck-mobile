// El Inicio del inquilino para un contrato (v6, pantalla 68): cómo va su mes, con una sola acción, y debajo su
// contrato y cómo hablar con su arrendador. Los estados del mes salen del estado de cuenta (o del panel en un contrato
// cerrado) y la app no los calcula.
import { type Href, useRouter } from 'expo-router';
import type { ReactNode } from 'react';

import type { PeriodoCuenta } from '../../../api/contratos';
import type {
  ContratoInquilinoDetalle,
  ContratoInquilinoResumen,
  DeudaVencidaPanel,
  PanelContratoProgramado,
  PeriodoPanel,
} from '../../../api/inquilino';
import type { PagoRespuesta } from '../../../api/pagos';
import { useIaActiva } from '../../../consultas/capacidades';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import {
  useContratoInquilino,
  useEstadoCuentaInquilino,
  usePanelInquilino,
  useRefrescarSiNoEncontrado,
} from '../../../consultas/inquilino';
import { useMisPagos } from '../../../consultas/pagos';
import { type MesQueManda, mesQueManda, puedeVerDatosDePago } from '../../../inquilino/mesQueManda';
import { plazoDePago } from '../../../inquilino/miPanel';
import { mensajeFinalizado, variantePanel } from '../../../inquilino/seleccion';
import { partesPorDar, type PendienteInquilino, pendientesDe } from '../../../inquilino/pendientes';
import { mientrasTanto } from '../../../pagos/desacuerdo';
import { primerNombre } from '../../../pagos/presentacion';
import { diaDePeriodo, montoSugerido } from '../../../pagos/reglas';
import type { TemaV6 } from '../../../tema';
import { v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { CampanaAlertas } from '../alertas/CampanaAlertas';
import { ContratoNoEncontrado } from '../../inquilino/PortalInquilino';
import { Esqueleto } from '../Esqueleto';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { ErrorConReintento } from '../ErrorConReintento';
import { Boton } from '../Boton';
import { CabeceraMomento } from '../Cabeceras';
import { Contacto } from '../Contacto';
import type { NombreDibujo } from '../dibujos';
import { AccesoAsistente } from '../inicio/AccesoAsistente';
import { AvisoV6, Fila } from '../Listas';
import { Lugar } from '../Lugar';
import { dibujoDeUnidad, type TipoUnidad } from '../lugares';
import { Grupo, Pantalla } from '../Pantalla';
import { rutaMiParte } from '../reparto/rutas';
import { rutaArriendo } from '../servicios/ConArriendo';
import { FilaAlDia } from '../servicios/FilaAlDia';
import { Cuerpo, Monto, Seccion } from '../Textos';
import { ContratoALaVista } from './Compartido';
import { diaYMes, estaCerrado, nombreDelMes, vigenciaDelContrato } from './formato';
import { LoQueEnviaste } from './LoQueEnviaste';

/** Cómo quedó el mes tras un rechazo, según su estado. */
const SIGUE: Partial<Record<PeriodoCuenta['estado'], string>> = {
  VENCIDO: 'vencido',
  PENDIENTE: 'por pagar',
  PARCIAL: 'pagado en parte',
};

/** Foto de la unidad en los pagos, como respaldo del detalle del contrato. */
const fotoDe = (pagos: readonly PagoRespuesta[] | undefined) =>
  pagos?.find((p) => p.contrato?.unidad?.foto_principal_url)?.contrato.unidad.foto_principal_url ??
  null;

/** Un período del panel (contrato cerrado) con la forma de los del estado de cuenta. */
const periodoDelPanel = (p: PeriodoPanel): PeriodoCuenta => ({
  periodo: p.periodo,
  fechaLimite: p.fecha_limite,
  canonVigenteCentavos: p.monto_centavos,
  estado: p.estado,
  montoAprobadoCentavos: 0,
  referencia: p.referencia,
});

const COMO_SE_PAGA = 'En efectivo o por transferencia';

/** Lo que dice la franja de arriba. Con `cifra` nunca lleva dibujo. */
interface Franja {
  tema: TemaV6;
  titulo?: string;
  bajada?: string;
  dibujo?: NombreDibujo;
  cifra?: { frase: string; valor: string; explicacion?: string };
  boton?: { titulo: string; detalle?: string; onPress: () => void };
}

interface Props {
  contrato: ContratoInquilinoResumen;
  saludo: string;
  /** Lo que va antes de todo (el aviso de un contrato recién agregado). */
  arriba: ReactNode;
  refrescando: boolean;
  onRefrescar: () => void;
}

export function InicioContrato({ contrato, saludo, arriba, refrescando, onRefrescar }: Props) {
  const router = useRouter();
  const iaActiva = useIaActiva();
  const id = contrato.id;
  const activo = contrato.estado === 'ACTIVO';
  const panel = usePanelInquilino(id);
  useRefrescarAlEnfocar(panel);
  const noEncontrado = useRefrescarSiNoEncontrado(panel.error);
  const datos = panel.data;
  const variante = datos ? variantePanel(datos) : null;
  const deuda = (datos as { periodos_vencidos?: DeudaVencidaPanel } | undefined)?.periodos_vencidos;
  // Cerrado con deuda: el recaudo y la llave llegan solo entonces (regla 11).
  const puedePagar = puedeVerDatosDePago(contrato.estado, deuda?.cantidad ?? 0);
  const cerradoConDeuda = variante === 'finalizado' && puedePagar;
  const detalle = useContratoInquilino(id, (activo || cerradoConDeuda) && !noEncontrado);
  const cuenta = useEstadoCuentaInquilino(id, activo && !noEncontrado);
  const conPagos = contrato.estado !== 'PROGRAMADO' && contrato.estado !== 'CANCELADO';
  const pagos = useMisPagos(id, conPagos && !noEncontrado);
  useRefrescarAlEnfocar(cuenta);
  useRefrescarAlEnfocar(pagos);

  const pantalla = (franja: Franja | null, cuerpo: ReactNode) => (
    <Pantalla
      enPestana
      refrescando={refrescando}
      onRefrescar={onRefrescar}
      cabecera={<FranjaDelMes saludo={saludo} franja={franja} />}
    >
      {arriba}
      <AvisoSinConexion hayDatos={datos !== undefined} />
      {cuerpo}
    </Pantalla>
  );

  // Un 404 manda sobre cualquier dato en caché: el contrato ya no es del inquilino.
  if (noEncontrado) {
    return pantalla(
      null,
      <ContratoNoEncontrado
        textoBoton="Ver mis contratos"
        onPress={() => router.push('/mis-contratos')}
      />,
    );
  }
  if (datos === undefined) {
    // Un solo «Reintentar»: también vuelve a pedir lo que falló a la vez (sin conexión falla todo).
    const reintentar = () => {
      void panel.refetch();
      for (const consulta of [cuenta, detalle, pagos]) {
        if (consulta.isError) void consulta.refetch();
      }
    };
    return pantalla(
      null,
      <>
        <ContratoALaVista contrato={contrato} />
        {panel.isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento que="tu contrato" error={panel.error} onReintentar={reintentar} />
        )}
      </>,
    );
  }

  const fotoContrato = detalle.data?.unidad?.foto_principal_url ?? null;
  const arrendador = detalle.data?.arrendador;
  const debajo = (
    <>
      <Grupo>
        {partesPorDar(contrato).map((p) => (
          <Fila
            key={p.facturaId}
            testID={`parte-por-dar-${p.facturaId}`}
            dibujo={p.dibujo}
            titulo={p.titulo}
            detalle={p.detalle}
            tono="rojo"
            onPress={() => router.push(rutaMiParte(id, p.facturaId))}
          />
        ))}
        {activo ? <FilaAlDia rol="inquilino" contratoId={id} /> : null}
        <Fila
          testID="fila-contrato"
          titulo="Tu contrato"
          detalle={`${contrato.unidad.nombre}, ${vigenciaDelContrato(contrato)}`}
          imagen={
            <Lugar
              testID="foto-vivienda"
              uri={fotoContrato ?? fotoDe(pagos.data)}
              dibujo={dibujoDeUnidad(contrato.unidad.tipo as TipoUnidad)}
              renovar={async () => {
                if (fotoContrato) {
                  const nueva = (await detalle.refetch()).data?.unidad?.foto_principal_url;
                  if (nueva) return nueva;
                }
                return conPagos ? fotoDe((await pagos.refetch()).data) : null;
              }}
            />
          }
          onPress={() => router.push({ pathname: '/mi-contrato/[id]', params: { id } })}
        />
        <Fila
          testID="historia-del-arriendo"
          dibujo="cuaderno"
          titulo="Historia del arriendo"
          detalle="Lo que ha pasado, con su fecha"
          onPress={() => router.push(rutaArriendo({ rol: 'inquilino', contratoId: id }, 'historia'))}
        />
      </Grupo>
      {arrendador?.telefono ? (
        <Grupo>
          <Seccion>{`Habla con ${primerNombre(arrendador.nombre)}`}</Seccion>
          <Contacto nombre={arrendador.nombre} telefono={arrendador.telefono} />
        </Grupo>
      ) : null}
      {iaActiva ? <AccesoAsistente onPress={() => router.push('/asistente')} /> : null}
    </>
  );
  const abrirPago = (pagoId: string) =>
    router.push({
      pathname: '/enviado/[id]',
      params: { id: pagoId, contratoId: id },
    } as unknown as Href);
  const abrirPendiente = (p: PendienteInquilino) =>
    p.pagoId
      ? abrirPago(p.pagoId)
      : router.push({ pathname: '/mi-contrato/[id]/saldo', params: { id } } as unknown as Href);
  // Lo que espera su respuesta va primero, y el mes pasa a una fila con la misma acción. Lo del mes que ya está en la
  // franja no se repite.
  const conMes = (franja: Franja | null, cuerpo: ReactNode = null, delPago?: string | null) => {
    const pendientes = pendientesDe(
      contrato,
      arrendador ? primerNombre(arrendador.nombre) : null,
    ).filter((p) => p.pagoId === null || p.pagoId !== delPago);
    const primero = pendientes.at(0);
    const otros = pendientes.slice(1);
    return pantalla(
      primero
        ? {
            tema: 'azulSuave',
            ...primero.franja,
            // Con cifra nunca lleva dibujo.
            dibujo: primero.franja.cifra ? undefined : primero.dibujo,
            boton: { titulo: primero.franja.boton, onPress: () => abrirPendiente(primero) },
          }
        : franja,
      <>
        <ContratoALaVista contrato={contrato} />
        {primero ? (
          <Grupo testID="por-responder">
            {otros.map((p) => (
              <Fila
                key={p.clave}
                dibujo={p.dibujo}
                titulo={p.titulo}
                detalle={p.detalle}
                tono="azul"
                onPress={() => abrirPendiente(p)}
              />
            ))}
            {franja ? (
              <Fila
                testID="fila-del-mes"
                dibujo={franja.dibujo ?? 'calendario'}
                titulo={franja.titulo ?? `${franja.cifra?.frase ?? ''}: ${franja.cifra?.valor ?? ''}`}
                detalle={franja.boton?.titulo ?? franja.bajada}
                onPress={franja.boton?.onPress}
              />
            ) : null}
          </Grupo>
        ) : null}
        {cuerpo}
        {debajo}
      </>,
    );
  };

  if (variante === 'programado') {
    const programado = datos as PanelContratoProgramado;
    return conMes({
      tema: 'ambar',
      titulo: `Tu contrato empieza el ${formatearFechaLarga(programado.fecha_inicio)}`,
      bajada: 'Cuando empiece, verás aquí tu próximo pago y cómo pagarlo.',
      dibujo: 'llave',
    });
  }

  const franjaDe = (actual: MesQueManda, periodos: readonly PeriodoCuenta[]) =>
    franjaDelMes({
      actual,
      detalle: detalle.data,
      proximo:
        variante === 'activo'
          ? periodos.find((p) => p.estado === 'PENDIENTE')?.fechaLimite
          : undefined,
      onPagar: puedePagar
        ? () =>
            router.push({
              pathname: '/como-pagar',
              params: { contratoId: id, periodo: diaDePeriodo(actual.periodo.periodo) },
            } as unknown as Href)
        : undefined,
      onVerPago: abrirPago,
      onVerRecibo: (pagoId) =>
        router.push(
          pagoId
            ? ({
                pathname: '/mi-contrato/[id]/recibo',
                params: { id, pagoId },
              } as unknown as Href)
            : '/pagos',
        ),
    });
  const delMes = (actual: MesQueManda) => (
    <>
      {actual.caso === 'en_revision' && actual.pago ? (
        <LoQueEnviaste
          pago={actual.pago}
          onRenovar={async () =>
            (await pagos.refetch()).data?.find((p) => p.id === actual.pago?.id)?.comprobante_url ??
            null
          }
          onPress={() => abrirPago(actual.pago?.id ?? '')}
        />
      ) : null}
      {actual.caso === 'en_desacuerdo' && actual.periodo.estado !== 'PAGADO' && puedePagar ? (
        <Boton
          variante="secundario"
          titulo={`Pagar ${nombreDelMes(actual.periodo.periodo).toLowerCase()}`}
          detalle={COMO_SE_PAGA}
          onPress={() =>
            router.push({
              pathname: '/como-pagar',
              params: { contratoId: id, periodo: diaDePeriodo(actual.periodo.periodo) },
            } as unknown as Href)
          }
        />
      ) : null}
      {deuda && deuda.cantidad > 1 ? (
        <AvisoV6
          testID="aviso-deuda"
          tono="rojo"
          dibujo="alerta"
          titulo={`Debes ${deuda.cantidad} meses`}
          texto={`Son ${centavosAPesosTexto(deuda.total_pendiente_centavos)} en total. Empieza por el más viejo.`}
        />
      ) : null}
    </>
  );

  if (variante === 'finalizado') {
    const mensaje = mensajeFinalizado((datos as { estado: ContratoInquilinoResumen['estado'] }).estado);
    const periodos = cerradoConDeuda ? (deuda?.periodos ?? []).map(periodoDelPanel) : [];
    const actual = pagos.isLoading ? null : mesQueManda(periodos, pagos.data ?? []);
    return actual
      ? conMes(
          franjaDe(actual, periodos),
          <>
            <Cuerpo>{mensaje}</Cuerpo>
            {delMes(actual)}
          </>,
          actual.caso === 'en_desacuerdo' ? actual.pago?.id : null,
        )
      : conMes({
          tema: 'gris',
          titulo: mensaje,
          bajada: estaCerrado(contrato.estado) ? 'Tus recibos y documentos siguen aquí.' : undefined,
          dibujo: 'carpeta',
        });
  }

  if (cuenta.data === undefined || pagos.isLoading) {
    return conMes(
      null,
      cuenta.data === undefined && !cuenta.isPending ? (
        <ErrorConReintento que="cómo va tu mes" error={cuenta.error} onReintentar={() => void cuenta.refetch()} />
      ) : (
        <Esqueleto filas={2} />
      ),
    );
  }
  const periodos = cuenta.data.periodos;
  const actual = mesQueManda(periodos, pagos.data ?? []);
  return actual
    ? conMes(
        franjaDe(actual, periodos),
        delMes(actual),
        actual.caso === 'en_desacuerdo' ? actual.pago?.id : null,
      )
    : conMes({
        tema: 'ambar',
        titulo: 'Todavía no hay cobros',
        bajada: 'Cuando salga el primero, verás aquí cuánto y hasta cuándo.',
        dibujo: 'calendario',
      });
}

function FranjaDelMes({ saludo, franja }: { saludo: string; franja: Franja | null }) {
  const { cifra, boton } = franja ?? {};
  return (
    <CabeceraMomento
      testID="franja-mes"
      tema={franja?.tema ?? 'ambar'}
      raiz={saludo}
      derecha={<CampanaAlertas rol="inquilino" />}
      titulo={franja?.titulo}
      bajada={franja?.bajada}
      dibujo={franja?.dibujo}
    >
      {cifra ? (
        <>
          <Cuerpo accessibilityRole="header">{cifra.frase}</Cuerpo>
          <Monto>{cifra.valor}</Monto>
          {cifra.explicacion ? <Cuerpo color={v6.colores.tinta}>{cifra.explicacion}</Cuerpo> : null}
        </>
      ) : null}
      {boton ? (
        <Boton
          titulo={boton.titulo}
          detalle={boton.detalle}
          onPress={boton.onPress}
          style={{ marginTop: 8 }}
        />
      ) : null}
    </CabeceraMomento>
  );
}

/** El mes que manda, según su caso: qué se dice y qué se puede hacer. */
function franjaDelMes({
  actual,
  detalle,
  proximo,
  onPagar,
  onVerPago,
  onVerRecibo,
}: {
  actual: MesQueManda;
  detalle: ContratoInquilinoDetalle | undefined;
  /** Fecha límite del próximo mes por pagar, si el estado de cuenta ya lo trae. */
  proximo: string | undefined;
  /** Sin él (regla 11) no se ofrece pagar. */
  onPagar: (() => void) | undefined;
  onVerPago: (pagoId: string) => void;
  onVerRecibo: (pagoId: string | null) => void;
}): Franja {
  const { periodo, caso, pago } = actual;
  const Mes = nombreDelMes(periodo.periodo);
  const mes = Mes.toLowerCase();
  const arrendador = detalle?.arrendador;
  const Nombre = arrendador ? primerNombre(arrendador.nombre) : 'Tu arrendador';
  const falta = centavosAPesosTexto(montoSugerido(periodo));
  const limite = diaYMes(periodo.fechaLimite);
  const plazo = plazoDePago(periodo.fechaLimite).texto;
  const pagar = onPagar
    ? { titulo: `Pagar ${mes}`, detalle: COMO_SE_PAGA, onPress: onPagar }
    : undefined;

  switch (caso) {
    case 'en_revision':
      return {
        tema: 'azulSuave',
        titulo: `${Nombre} está revisando tu pago`,
        bajada: `${Mes}${pago ? `, ${centavosAPesosTexto(pago.monto_centavos)}` : ''}. Te avisamos cuando responda.`,
      };
    case 'por_confirmar':
      return {
        tema: 'azulSuave',
        titulo: `Falta que ${arrendador ? Nombre : 'tu arrendador'} confirme`,
        bajada: `${Mes}${pago ? `, ${centavosAPesosTexto(pago.monto_centavos)} en efectivo` : ''}. Todavía no cuenta como pagado.`,
        dibujo: 'reloj',
        boton: pago ? { titulo: 'Ver cómo va', onPress: () => onVerPago(pago.id) } : undefined,
      };
    case 'en_desacuerdo':
      return {
        tema: 'gris',
        titulo: `No coinciden en el pago de ${mes}`,
        bajada: pago?.desacuerdo
          ? mientrasTanto(pago, pago.desacuerdo.tipo)
          : 'Mira las dos versiones.',
        dibujo: 'balanza',
        boton: pago ? { titulo: 'Aclararlo', onPress: () => onVerPago(pago.id) } : undefined,
      };
    case 'por_pagar':
      return {
        tema: 'ambar',
        cifra: {
          frase: `Te toca pagar ${mes}`,
          valor: falta,
          explicacion: `${plazo}, ${plazo.startsWith('Falta') ? 'hasta ' : ''}el ${limite}`,
        },
        boton: pagar,
      };
    case 'vencido':
      return {
        tema: 'rojoSuave',
        cifra: {
          frase: `Debes ${mes}`,
          valor: falta,
          explicacion: `Se pagaba el ${limite}. ${plazo}.`,
        },
        boton: pagar,
      };
    case 'parcial':
      return {
        tema: 'rojoSuave',
        cifra: {
          frase: `De ${mes} te faltan`,
          valor: falta,
          explicacion:
            periodo.montoAprobadoCentavos > 0
              ? `${Nombre} ya aprobó ${centavosAPesosTexto(periodo.montoAprobadoCentavos)}.`
              : undefined,
        },
        boton: pagar,
      };
    case 'pagado':
      return {
        tema: 'menta',
        titulo: `${Mes} está pagado`,
        bajada: proximo ? `El próximo se paga el ${diaYMes(proximo)}.` : undefined,
        dibujo: 'calendario_ok',
        boton: { titulo: 'Ver el recibo', onPress: () => onVerRecibo(pago?.id ?? null) },
      };
    case 'rechazado':
      return {
        tema: 'rojoSuave',
        titulo: `No aprobaron tu pago de ${mes}`,
        bajada: `${Mes} sigue ${SIGUE[periodo.estado] ?? 'por pagar'}.`,
        dibujo: 'calendario_x',
        boton: pago
          ? {
              titulo: 'Ver qué pasó',
              detalle: onPagar ? 'Y enviar otro comprobante' : undefined,
              onPress: () => onVerPago(pago.id),
            }
          : pagar,
      };
  }
}
