import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import type { ContratoResumen } from '../../../api/contratos';
import type { PagoRespuesta } from '../../../api/pagos';
import { useContrato, useEstadoCuenta } from '../../../consultas/contratos';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { usePagosDeContrato } from '../../../consultas/pagos';
import { useSegunPanel } from '../../../consultas/panel';
import { rutaCobrar } from '../../../inicio/cola';
import { comoVaElAcuerdo } from '../../../pagos/cuenta';
import { resumenPeriodosUnidad } from '../../../inmuebles/periodosUnidad';
import { mesDelPeriodo, textoDebe } from '../../../pagos/presentacion';
import { deLoQueCubre, esEfectivo } from '../../../pagos/situacion';
import { type TemaV6, tipografiaV6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { Contacto } from '../Contacto';
import { ErrorConReintento } from '../ErrorConReintento';
import { COLOR_TONO, type TonoV6 } from '../Listas';
import { dibujoDeUnidad } from '../lugares';
import { Pantalla } from '../Pantalla';
import { Puertas } from '../Puertas';
import { Tira } from '../Tira';
import { CabeceraUnidad, type PropsUnidad } from './CabeceraUnidad';
import { ContratosAnteriores, rutaUnidad, usePuertaArreglos } from './puertas';

const sinAnio = (fecha: string) => formatearFechaLarga(fecha).replace(/ de \d{4}$/, '');

interface Props extends PropsUnidad {
  /** El que rige o, si todavía no hay ninguno, el que está por empezar. */
  contrato: ContratoResumen;
  /** Si ya hay otro contrato esperando turno. */
  siguiente?: ContratoResumen;
  anteriores: readonly ContratoResumen[];
}

/** Lo único grande: qué pasa y, si toca hacer algo, su botón. */
interface ComoVa {
  tema: TemaV6;
  texto?: string;
  tono?: TonoV6;
  boton?: { titulo: string; onPress: () => void };
}

/** En efectivo no se envía nada: dice que entregó la plata. */
const loEnviado = (pago: PagoRespuesta) =>
  `${esEfectivo(pago) ? 'Dice que pagó en efectivo' : 'Envió el pago'} ${deLoQueCubre(pago)}`;

/** Una unidad con contrato, también si está por empezar: cómo va, cuatro puertas y cómo hablarle. */
export function UnidadOcupada({ contrato, siguiente, anteriores, ...props }: Props) {
  const router = useRouter();
  const porEmpezar = contrato.estado === 'PROGRAMADO';
  const cuenta = useEstadoCuenta(contrato.id, !porEmpezar);
  const detalle = useContrato(contrato.id);
  const hayPorValidar = useSegunPanel((p) => p.comprobantes_por_validar > 0);
  const pagos = usePagosDeContrato(contrato.id, 'PENDIENTE', hayPorValidar);
  useRefrescarAlEnfocar(cuenta);
  useRefrescarAlEnfocar(detalle);
  useRefrescarAlEnfocar(pagos);
  const arreglos = usePuertaArreglos(props.unidad.id, true).puerta;

  const nombre = contrato.inquilino.nombre;
  const abrirContrato = (id: string) => router.push({ pathname: '/contrato/[id]', params: { id } });
  const abrirPagos = () =>
    router.push({ pathname: '/contrato/[id]/estado-cuenta', params: { id: contrato.id } });
  const cobrar = () => router.push(rutaCobrar(contrato.id));
  // Con cero en el Panel no se pide: lo que haya quedado guardado ya se respondió.
  const porRevisar = hayPorValidar ? pagos.data?.at(0) : undefined;
  const revisar = () =>
    porRevisar ? router.push({ pathname: '/pago/[id]', params: { id: porRevisar.id } }) : abrirPagos();

  const { vencidos, saldoCentavos, proximo } = resumenPeriodosUnidad(cuenta.data?.periodos ?? []);
  const debe = vencidos.length > 0;

  function comoVa(): ComoVa {
    if (porEmpezar) {
      return { tema: 'azulSuave', texto: `Empieza el ${formatearFechaLarga(contrato.fecha_inicio)}`, tono: 'azul' };
    }
    if (debe) {
      return {
        tema: 'rojoSuave',
        texto: `${textoDebe(vencidos.length)}, ${centavosAPesosTexto(saldoCentavos)}`,
        tono: 'rojo',
        boton: { titulo: 'Cobrar', onPress: cobrar },
      };
    }
    const acuerdo = cuenta.data ? comoVaElAcuerdo(cuenta.data, 'arrendador') : null;
    if (acuerdo?.vencida) {
      return {
        tema: 'rojoSuave',
        texto: acuerdo.texto,
        tono: 'rojo',
        boton: { titulo: 'Cobrar', onPress: cobrar },
      };
    }
    if (porRevisar || proximo?.estado === 'EN_REVISION') {
      return {
        tema: 'azulSuave',
        texto: porRevisar ? loEnviado(porRevisar) : `Envió el pago de ${mesDelPeriodo(proximo!.periodo)}`,
        tono: 'azul',
        boton: { titulo: 'Revisar el pago', onPress: revisar },
      };
    }
    // Sin la cuenta no se sabe si debe: no se dice que está al día.
    if (cuenta.data === undefined) return { tema: 'cielo' };
    if (acuerdo) return { tema: 'azulSuave', texto: acuerdo.texto, tono: 'azul' };
    return {
      tema: 'menta',
      texto: proximo ? `Al día. Paga el ${sinAnio(proximo.fechaLimite)}` : 'Al día',
      tono: 'verde',
    };
  }
  const { tema, texto, tono, boton } = comoVa();

  return (
    <Pantalla
      cabecera={
        <CabeceraUnidad {...props} tema={tema} frase={nombre}>
          {texto ? (
            <View testID="estado-unidad" style={estilos.comoVa}>
              <Text style={[estilos.texto, { color: COLOR_TONO[tono ?? 'apoyo'] }]}>{texto}</Text>
              {boton ? <Boton titulo={boton.titulo} onPress={boton.onPress} /> : null}
            </View>
          ) : null}
        </CabeceraUnidad>
      }
    >
      <AvisoSinConexion hayDatos />
      {cuenta.data === undefined && cuenta.isError ? (
        <ErrorConReintento
          que="cómo va el pago"
          error={cuenta.error}
          onReintentar={() => void cuenta.refetch()}
        />
      ) : null}
      {debe && porRevisar ? (
        <Tira
          testID="pago-por-revisar"
          dibujo="recibo"
          fondo="azulSuave"
          titulo={loEnviado(porRevisar)}
          dato="Por revisar"
          tono="azul"
          onPress={revisar}
        />
      ) : null}
      <Puertas
        puertas={[
          { clave: 'pagos', titulo: 'Pagos', dibujo: 'billetes', onPress: abrirPagos },
          {
            clave: 'contrato',
            titulo: 'Contrato',
            dibujo: 'contrato',
            ...(contrato.vinculado ? {} : { dato: 'No ha entrado', tono: 'azul' as const }),
            onPress: () => abrirContrato(contrato.id),
          },
          arreglos,
          {
            clave: 'lugar',
            titulo: 'El lugar',
            dibujo: dibujoDeUnidad(props.unidad.tipo, props.orden),
            onPress: () => router.push(rutaUnidad(props.inmuebleId, props.unidad.id, 'lugar')),
          },
        ]}
      />
      <Contacto
        nombre={nombre}
        telefono={detalle.data?.inquilino.telefono}
        onEscribir={debe ? cobrar : undefined}
      />
      {siguiente ? (
        <Tira
          testID="llega-despues"
          dibujo="calendario"
          fondo="azulSuave"
          titulo={`Después llega ${siguiente.inquilino.nombre}`}
          dato={`Empieza el ${formatearFechaLarga(siguiente.fecha_inicio)}`}
          onPress={() => abrirContrato(siguiente.id)}
        />
      ) : null}
      <ContratosAnteriores contratos={anteriores} />
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  comoVa: { marginTop: 14, gap: 12 },
  texto: { ...tipografiaV6.fila },
});
