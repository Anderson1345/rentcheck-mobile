import { useRouter } from 'expo-router';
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
import { v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { EsqueletoV2 } from '../../v2/EsqueletoV2';
import { ErrorConReintento } from '../../v5/ErrorConReintento';
import { Boton } from '../Boton';
import { Contacto } from '../Contacto';
import { Fila } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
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
      <View testID="estado-unidad">
        {cuenta.data ? (
          <ComoVa cuenta={cuenta.data} porRevisar={porRevisar} contrato={contrato} />
        ) : cuenta.isPending ? (
          <EsqueletoV2 filas={2} />
        ) : (
          <ErrorConReintento error={cuenta.error} onReintentar={() => void cuenta.refetch()} />
        )}
      </View>

      <Contacto
        nombre={nombre}
        telefono={detalle.data?.inquilino.telefono}
        onEscribir={debe ? () => router.push(rutaCobrar(contrato.id)) : undefined}
      />

      <Grupo>
        <Fila
          dibujo="billetes"
          titulo="Pagos y recibos"
          detalle="Mes a mes"
          onPress={() => router.push({ pathname: '/contrato/[id]/estado-cuenta', params })}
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
      {unidad.unica ? (
        <ElInmueble inmuebleId={unidad.inmuebleId} direccion={unidad.direccion} />
      ) : null}
    </Pantalla>
  );
}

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
        {porRevisar ? (
          <Fila
            testID="pago-por-revisar"
            dibujo="recibo"
            titulo={`Envió el pago de ${mesDelPeriodo(porRevisar.periodo)}`}
            detalle="Por revisar"
            tono="azul"
            onPress={abrirPago}
          />
        ) : null}
      </Grupo>
    );
  }
  const enRevision = proximo?.estado === 'EN_REVISION' ? proximo : undefined;
  if (porRevisar || enRevision) {
    const periodo = porRevisar?.periodo ?? enRevision?.periodo ?? '';
    return (
      <Grupo>
        <View>
          <Seccion color={c.azul}>{`Envió el pago de ${mesDelPeriodo(periodo)}`}</Seccion>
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
        <Cuerpo>
          {`El próximo pago es el ${sinAnio(proximo.fechaLimite)}, ${centavosAPesosTexto(saldoDe(proximo))}.`}
        </Cuerpo>
      ) : null}
    </View>
  );
}
