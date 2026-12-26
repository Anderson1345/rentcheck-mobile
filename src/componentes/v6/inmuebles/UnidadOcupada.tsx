import { type Href, useRouter } from 'expo-router';
import { View } from 'react-native';

import type { ContratoResumen, EstadoCuenta } from '../../../api/contratos';
import type { PagoRespuesta } from '../../../api/pagos';
import { useContrato, useEstadoCuenta } from '../../../consultas/contratos';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { usePagosDeContrato } from '../../../consultas/pagos';
import { rutaCobrar } from '../../../inicio/cola';
import { resumenPeriodosUnidad } from '../../../inmuebles/periodosUnidad';
import { fraseDeQuien } from '../../../inmuebles/presentacion';
import {
  enumerar,
  mesDelPeriodo,
  primerNombre,
  saldoDe,
  textoDebe,
} from '../../../pagos/presentacion';
import { deLoQueCubre, esEfectivo } from '../../../pagos/situacion';
import { v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Esqueleto } from '../Esqueleto';
import { ErrorConReintento } from '../ErrorConReintento';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { Contacto } from '../Contacto';
import { FilasFicha } from '../ficha/FilasFicha';
import { Fila } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { rutaArriendo } from '../servicios/ConArriendo';
import { FilaAlDia } from '../servicios/FilaAlDia';
import { Cuerpo, Monto, Seccion } from '../Textos';
import { CabeceraUnidad, type PropsUnidad } from './CabeceraUnidad';
import { ElInmueble, FilaArreglos } from './FilasUnidad';
import { FotosEntrega } from './FotosEntrega';

const c = v6.colores;
const sinAnio = (fecha: string) => formatearFechaLarga(fecha).replace(/ de \d{4}$/, '');

interface Props extends PropsUnidad {
  contrato: ContratoResumen;
  /** Si ya hay otro contrato esperando turno. */
  siguiente?: ContratoResumen;
}

/** Una unidad con contrato (v6, pantalla 25): qué pasa con el pago, y todo lo demás a un toque. */
export function UnidadOcupada({ contrato, siguiente, ...unidad }: Props) {
  const router = useRouter();
  const cuenta = useEstadoCuenta(contrato.id);
  const detalle = useContrato(contrato.id);
  const pagos = usePagosDeContrato(contrato.id, 'PENDIENTE');
  useRefrescarAlEnfocar(cuenta);
  useRefrescarAlEnfocar(detalle);
  useRefrescarAlEnfocar(pagos);

  const nombre = contrato.inquilino.nombre;
  const params = { id: contrato.id };
  const { vencidos, proximo } = resumenPeriodosUnidad(cuenta.data?.periodos ?? []);
  const porRevisar = pagos.data?.[0];
  const debe = vencidos.length > 0;
  const enRevision = porRevisar !== undefined || proximo?.estado === 'EN_REVISION';
  const tema = debe
    ? 'rojoSuave'
    : enRevision
      ? 'azulSuave'
      : cuenta.data === undefined
        ? 'cielo'
        : 'menta';

  return (
    <Pantalla
      cabecera={
        <CabeceraUnidad {...unidad} tema={tema} frase={fraseDeQuien(unidad.unidad, nombre)} />
      }
    >
      <AvisoSinConexion hayDatos />
      <View testID="estado-unidad">
        {cuenta.data ? (
          <ComoVa cuenta={cuenta.data} porRevisar={porRevisar} contrato={contrato} />
        ) : cuenta.isPending ? (
          <Esqueleto filas={2} />
        ) : (
          <ErrorConReintento que="cómo va el pago" error={cuenta.error} onReintentar={() => void cuenta.refetch()} />
        )}
      </View>

      <Contacto
        nombre={nombre}
        telefono={detalle.data?.inquilino.telefono}
        onEscribir={debe ? () => router.push(rutaCobrar(contrato.id)) : undefined}
      />

      <Grupo>
        <FilaAlDia
          rol="arrendador"
          contratoId={contrato.id}
          sinTablero={
            <Fila
              dibujo="billetes"
              titulo="Pagos y recibos"
              detalle="Mes a mes"
              onPress={() => router.push({ pathname: '/contrato/[id]/estado-cuenta', params })}
            />
          }
        />
        <Fila
          testID="contrato-unidad"
          dibujo="contrato"
          titulo="Contrato y documentos"
          detalle={[
            `Hasta el ${formatearFechaLarga(contrato.fecha_fin)}`,
            contrato.vinculado ? null : `${primerNombre(nombre)} aún no entra con su código`,
          ]
            .filter(Boolean)
            .join('\n')}
          onPress={() => router.push({ pathname: '/contrato/[id]', params })}
        />
        <Fila
          testID="historia-del-arriendo"
          dibujo="cuaderno"
          titulo="Historia del arriendo"
          detalle="Lo que ha pasado, con su fecha"
          onPress={() => router.push(rutaArriendo({ rol: 'arrendador', contratoId: contrato.id }, 'historia'))}
        />
        {siguiente ? (
          <Fila
            dibujo="calendario"
            titulo={`Después llega ${siguiente.inquilino.nombre}`}
            detalle={`Empieza el ${formatearFechaLarga(siguiente.fecha_inicio)}`}
            onPress={() =>
              router.push({ pathname: '/contrato/[id]', params: { id: siguiente.id } })
            }
          />
        ) : null}
        <FilaArreglos unidadId={unidad.unidad.id} />
      </Grupo>

      <FotosEntrega contratoId={contrato.id} />
      <FilasFicha inmuebleId={unidad.inmuebleId} unidadId={unidad.unidad.id} />
      {unidad.unica ? (
        <ElInmueble inmuebleId={unidad.inmuebleId} direccion={unidad.direccion} />
      ) : null}
    </Pantalla>
  );
}

/** En efectivo no se envía nada: dice que entregó la plata. */
const tituloDeLoEnviado = (pago: PagoRespuesta) =>
  `${esEfectivo(pago) ? 'Dice que pagó en efectivo' : 'Envió el pago'} ${deLoQueCubre(pago)}`;

/** Debe, mandó un pago o está al día: una sola cosa grande, con su botón. */
function ComoVa({
  cuenta,
  porRevisar,
  contrato,
}: {
  cuenta: EstadoCuenta;
  porRevisar: PagoRespuesta | undefined;
  contrato: ContratoResumen;
}) {
  const router = useRouter();
  const { vencidos, saldoCentavos, proximo } = resumenPeriodosUnidad(cuenta.periodos);
  const nombre = primerNombre(contrato.inquilino.nombre);
  const yaMePago = () =>
    router.push({ pathname: '/me-pago', params: { contratoId: contrato.id } } as unknown as Href);
  const abrirPago = () =>
    router.push(
      porRevisar
        ? { pathname: '/pago/[id]', params: { id: porRevisar.id } }
        : { pathname: '/contrato/[id]/estado-cuenta', params: { id: contrato.id } },
    );

  if (vencidos.length > 0) {
    return (
      <Grupo>
        <View>
          <Seccion color={c.rojo}>{textoDebe(vencidos.length)}</Seccion>
          <Monto>{centavosAPesosTexto(saldoCentavos)}</Monto>
          <Cuerpo color={c.apoyo}>
            {`De ${enumerar(vencidos.map((p) => mesDelPeriodo(p.periodo)))}`}
          </Cuerpo>
        </View>
        <Boton
          titulo="Cobrar"
          detalle={`Le escribes a ${nombre}`}
          onPress={() => router.push(rutaCobrar(contrato.id))}
        />
        <Boton
          testID="ya-me-pago"
          variante="secundario"
          titulo="Ya me pagó"
          detalle="Lo anotas y sale el recibo"
          onPress={yaMePago}
        />
        {porRevisar ? (
          <Fila
            testID="pago-por-revisar"
            dibujo="recibo"
            titulo={tituloDeLoEnviado(porRevisar)}
            detalle={esEfectivo(porRevisar) ? 'Falta que digas si la recibiste' : 'Por revisar'}
            tono="azul"
            onPress={abrirPago}
          />
        ) : null}
      </Grupo>
    );
  }
  const enRevision = proximo?.estado === 'EN_REVISION' ? proximo : undefined;
  if (porRevisar || enRevision) {
    const periodo = enRevision?.periodo ?? porRevisar?.periodo ?? '';
    return (
      <Grupo>
        <View>
          <Seccion color={c.azul}>
            {porRevisar ? tituloDeLoEnviado(porRevisar) : `Envió el pago de ${mesDelPeriodo(periodo)}`}
          </Seccion>
          {porRevisar ? <Monto>{centavosAPesosTexto(porRevisar.monto_centavos)}</Monto> : null}
        </View>
        <Boton titulo="Revisar el pago" onPress={abrirPago} />
      </Grupo>
    );
  }
  return (
    <View>
      <Seccion color={c.verde}>Está al día</Seccion>
      {proximo ? (
        <>
          <Cuerpo>
            {`El próximo pago es el ${sinAnio(proximo.fechaLimite)}, ${centavosAPesosTexto(saldoDe(proximo))}.`}
          </Cuerpo>
          <Enlace alInicio titulo="Ya me pagó" onPress={yaMePago} />
        </>
      ) : null}
    </View>
  );
}
