// Un mes de un arriendo, igual para las dos partes: el arriendo y cada servicio, cómo van y lo que toca. Si ya terminó,
// lo que se ve es su cierre (el mismo resumen que se acepta) y cada quien dice si está bien.
import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';

import { ErrorApi } from '../../../api/cliente';
import { esCodigo } from '../../../api/errores';
import { rutaCierrePdf } from '../../../api/historia';
import type { PeriodoCuenta } from '../../../api/contratos';
import type { AlDia, ServicioAlDia } from '../../../api/servicios';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { useCierre } from '../../../consultas/historia';
import { useAlDia } from '../../../consultas/servicios';
import { useEnvio } from '../../../consultas/useEnvio';
import { arreglosDelCierre, desacuerdosDelCierre, esCierre } from '../../../historia/textos';
import { mesYAnio, nombreDelMes } from '../../../panel/presentacion';
import { aPagarDe, estaEnAcuerdo } from '../../../pagos/cuenta';
import { conMayuscula } from '../../../pagos/presentacion';
import {
  aspectoAlDia,
  esAlDia,
  loQueFaltaDelMes,
  puedeSubir,
  textoServicio,
  valorDeServicio,
} from '../../../servicios/textos';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { hoyBogota } from '../../../utilidades/fechas';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraMomento, CabeceraTitulo } from '../Cabeceras';
import { CuentaPorMeses, type RenglonDeMes } from '../CuentaPorMeses';
import { DescargarPdf } from '../DescargarPdf';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { EstadoVacio } from '../EstadoVacio';
import { AvisoV6, Fila } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { PuertaAncha, Puertas } from '../Puertas';
import { type Arriendo, rutaArriendo } from '../servicios/ConArriendo';
import { Apoyo, Seccion } from '../Textos';
import {
  type ArriendoDelMes,
  arriendoDePeriodo,
  comoVaElArriendo,
  useArriendoDeQuienArrienda,
  useArriendoDeQuienVive,
  vaTarde,
} from './arriendoDelMes';
import { Conformidad, loQueDicen } from './Conformidad';

interface Props {
  arriendo: Arriendo;
  /** «AAAA-MM». */
  mes: string;
}

export function UnMes(props: Props) {
  return props.arriendo.rol === 'arrendador' ? (
    <DeQuienArrienda {...props} />
  ) : (
    <DeQuienVive {...props} />
  );
}

function DeQuienArrienda({ arriendo, mes }: Props) {
  return (
    <Mes arriendo={arriendo} mes={mes} delArriendo={useArriendoDeQuienArrienda(arriendo, mes)} />
  );
}

function DeQuienVive({ arriendo, mes }: Props) {
  return <Mes arriendo={arriendo} mes={mes} delArriendo={useArriendoDeQuienVive(arriendo, mes)} />;
}

/** El arriendo, lo que se descuenta por un arreglo y lo que queda por pagar: los tres del servidor. */
const cuentaConDescuento = (p: PeriodoCuenta, rol: Arriendo['rol']): RenglonDeMes[] => [
  { clave: 'canon', mes: 'Arriendo', valor: centavosAPesosTexto(p.canonVigenteCentavos) },
  {
    clave: 'descuento',
    mes: 'Descuento',
    cambio: `Por un arreglo que ${rol === 'inquilino' ? 'pagaste' : 'ya pagó'}`,
    valor: `– ${centavosAPesosTexto(p.descuentoCentavos ?? 0)}`,
  },
  { clave: 'a-pagar', mes: 'A pagar', valor: centavosAPesosTexto(aPagarDe(p)) },
];

/** «Diciembre», o «Diciembre de 2025» si es de otro año. */
const nombreConAnio = (mes: string, hoy: string) =>
  mes.slice(0, 4) === hoy.slice(0, 4) ? conMayuscula(nombreDelMes(mes)) : mesYAnio(mes);

function Mes({ arriendo, mes, delArriendo }: Props & { delArriendo: ArriendoDelMes }) {
  const { rol, contratoId, otra, lugar } = arriendo;
  const router = useRouter();
  const hoy = hoyBogota();
  const pagos = rutaArriendo(arriendo, 'estado-cuenta');
  const volver = useVolver(pagos);
  const [refrescando, setRefrescando] = useState(false);
  const [corrigiendo, setCorrigiendo] = useState(false);
  const envioDelCierre = useEnvio(rol);

  // Un mes que ya terminó se lee de su cierre: es lo mismo que se acepta. Si el servidor no lo tiene, del mes en curso.
  const termino = mes < hoy.slice(0, 7);
  const consultaCierre = useCierre(rol, contratoId, mes, termino);
  const cierre = termino && esCierre(consultaCierre.data) ? consultaCierre.data : null;
  const sinCierre = !termino || consultaCierre.isError;
  const alDia = useAlDia(rol, contratoId, mes, sinCierre);
  useRefrescarAlEnfocar(sinCierre ? alDia : consultaCierre);

  const { periodo } = delArriendo;
  const datos: Pick<AlDia, 'arriendo' | 'servicios'> | null =
    cierre ?? (esAlDia(alDia.data) ? alDia.data : null);
  const canon = datos?.arriendo ?? (periodo ? arriendoDePeriodo(periodo) : null);
  const cargando =
    delArriendo.isPending || (sinCierre ? alDia.isPending : consultaCierre.isPending);
  const servicios = (datos?.servicios ?? []).filter((s) => s.modo !== 'NO_HAY');
  const titulo = nombreConAnio(mes, hoy);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([
        delArriendo.reintentar(),
        sinCierre ? alDia.refetch() : consultaCierre.refetch(),
      ]);
    } finally {
      setRefrescando(false);
    }
  }

  if (canon === null || cargando) {
    const fuera = !cargando && periodo === null && esCodigo(alDia.error, 'MES_FUERA_DEL_CONTRATO');
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo={titulo} onVolver={volver} />}>
        {cargando ? (
          <Esqueleto filas={5} />
        ) : fuera ? (
          <EstadoVacio
            dibujo="calendario"
            titulo={`De ${mesYAnio(mes).toLowerCase()} no hay cuentas`}
            detalle="Ese mes no es de este arriendo o es de antes de llevarlo en RentCheck."
            accion={{ titulo: 'Ver los otros meses', onPress: () => router.replace(pagos) }}
          />
        ) : (
          <ErrorConReintento
            que="cómo van las cuentas"
            error={alDia.error ?? delArriendo.error}
            onReintentar={() => void arrastrar()}
          />
        )}
      </Pantalla>
    );
  }

  const irAServicios =
    arriendo.inmuebleId === null
      ? null
      : () =>
          router.push({
            pathname: '/inmueble/[id]/unidad/[unidadId]/servicios',
            params: { id: arriendo.inmuebleId, unidadId: arriendo.unidadId },
          } as unknown as Href);
  const irAServicio = (s: ServicioAlDia) =>
    router.push(rutaArriendo(arriendo, 'servicio', { servicio: s.servicio, mes }));

  const falta = loQueFaltaDelMes({ arriendo: canon, servicios }, rol, {
    arriendoPorRevisar: delArriendo.porRevisar !== null,
    noCoincide: delArriendo.noCoincide !== null,
    tarde: vaTarde(canon, delArriendo),
    enAcuerdo: canon.en_acuerdo === true || (periodo !== null && estaEnAcuerdo(periodo)),
  });
  const ultimoPago = cierre?.pagos.filter((p) => p.estado === 'APROBADO').at(-1)?.fecha;
  const { recibos, porRevisar, noCoincide } = delArriendo;
  // Con un descuento, lo que toca pagar no es el canon (R27).
  const toca =
    periodo && canon.valor_centavos !== null ? aPagarDe(periodo) : canon.valor_centavos;
  const unico = recibos.length === 1 ? recibos[0].abrir : undefined;
  const abrirArriendo = noCoincide
    ? () => delArriendo.abrirPago(noCoincide.id)
    : porRevisar
      ? () => delArriendo.abrirPago(porRevisar.id)
      : unico;
  const accion =
    delArriendo.accion ??
    accionDeServicio(arriendo, servicios, irAServicio, (s) =>
      router.push(rutaArriendo(arriendo, 'subir-recibo', { servicio: s.servicio, mes })),
    );
  const conforme = cierre ? (
    <Conformidad
      arriendo={arriendo}
      mes={mes}
      cierre={cierre}
      consulta={consultaCierre}
      principal={accion === null}
      envio={envioDelCierre}
    />
  ) : null;
  const arreglos = cierre ? arreglosDelCierre(cierre) : null;
  const sinCoincidir = cierre ? desacuerdosDelCierre(cierre) : null;
  const seReparte = rol === 'inquilino' && servicios.some((s) => s.modo === 'SE_REPARTE');

  return (
    <Pantalla
      testID="un-mes"
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        <CabeceraMomento
          tema={falta.tema}
          onVolver={volver}
          titulo={titulo}
          bajada={rol === 'arrendador' ? `${otra}, ${lugar}` : lugar}
          destacado={falta.texto}
          dibujo={falta.completo ? 'calendario_ok' : 'calendario'}
        />
      }
      pie={
        accion ? (
          <Boton
            testID={accion.testID}
            titulo={accion.titulo}
            icono={accion.icono}
            onPress={accion.onPress}
          />
        ) : (
          conforme
        )
      }
    >
      <AvisoSinConexion hayDatos />
      {cierre?.aviso ? (
        <AvisoV6 testID="cierre-cambio" tono="ambar" dibujo="alerta" titulo={cierre.aviso} />
      ) : null}
      {delArriendo.avisos}
      <Grupo>
        <PuertaAncha
          testID="puerta-ARRIENDO"
          dibujo="billetes"
          titulo="Arriendo"
          valor={toca === null ? undefined : centavosAPesosTexto(toca)}
          {...comoVaElArriendo(canon, delArriendo, { rol, pagadoEl: ultimoPago })}
          onPress={abrirArriendo}
        />
        {periodo && (periodo.descuentoCentavos ?? 0) > 0 ? (
          <CuentaPorMeses testID="mes-con-descuento" renglones={cuentaConDescuento(periodo, rol)} />
        ) : null}
        {/* Con varios abonos, un recibo por cada uno. */}
        {recibos.length > 1 || (recibos.length === 1 && abrirArriendo !== unico)
          ? recibos.map((r) => (
              <Enlace
                key={r.id}
                testID="ver-recibo"
                titulo={`Ver el recibo de ${r.valor}`}
                onPress={r.abrir}
              />
            ))
          : null}
        {delArriendo.sinRecibo ? (
          <Apoyo>
            {delArriendo.sinRecibo === 'CON_CUOTAS'
              ? 'Se pagó con las cuotas de un acuerdo: cada cuota tiene su recibo.'
              : 'Todavía no encontramos el recibo de este mes.'}
          </Apoyo>
        ) : null}
      </Grupo>
      {delArriendo.falla ? (
        <ErrorConReintento
          que={delArriendo.falla.que}
          error={delArriendo.falla.error}
          onReintentar={() => void delArriendo.reintentar()}
        />
      ) : null}
      {datos ? (
        <Puertas
          testID="servicios-del-mes"
          puertas={servicios.map((s) => {
            const { nombre, dibujo } = textoServicio(s.servicio);
            const { texto, tono } = aspectoAlDia(s.estado, rol);
            return {
              clave: s.servicio,
              titulo: nombre,
              dibujo,
              valor: valorDeServicio(s) ?? undefined,
              dato: texto,
              tono,
              onPress: () => irAServicio(s),
            };
          })}
        />
      ) : (
        <ErrorConReintento
          que="los servicios"
          error={alDia.error}
          onReintentar={() => void alDia.refetch()}
        />
      )}
      {datos && datos.servicios.length === 0 ? (
        irAServicios ? (
          <Boton
            testID="agregar-servicios"
            variante="secundario"
            icono="mas"
            titulo="Agregar los servicios"
            onPress={irAServicios}
          />
        ) : (
          <Apoyo>{`${otra} todavía no ha dicho quién paga cada servicio.`}</Apoyo>
        )
      ) : null}
      {arreglos || sinCoincidir ? (
        <Grupo>
          {arreglos ? (
            <Fila
              testID="arreglos-del-mes"
              dibujo="herramientas"
              {...arreglos}
              onPress={() => router.push(rutaArreglos(rol))}
            />
          ) : null}
          {sinCoincidir ? <Fila testID="sin-coincidir" dibujo="balanza" {...sinCoincidir} /> : null}
        </Grupo>
      ) : null}
      {cierre ? (
        <Grupo testID="lo-que-dicen">
          {loQueDicen(cierre, rol, otra).map((linea) => (
            <Apoyo key={linea}>{linea}</Apoyo>
          ))}
        </Grupo>
      ) : null}
      {accion ? conforme : null}
      {corrigiendo ? (
        <Grupo testID="que-no-esta-bien">
          <Seccion>¿Qué no está bien?</Seccion>
          <Fila
            testID="corregir-arriendo"
            dibujo="billetes"
            titulo="El arriendo o un pago"
            detalle="Abre el pago y cuenta qué pasó"
            onPress={abrirArriendo ?? (() => router.push(pagos))}
          />
          {servicios.map((s) => (
            <Fila
              key={s.servicio}
              testID={`corregir-${s.servicio}`}
              dibujo={textoServicio(s.servicio).dibujo}
              titulo={textoServicio(s.servicio).nombre}
              onPress={() => irAServicio(s)}
            />
          ))}
          <Fila
            testID="corregir-arreglos"
            dibujo="herramientas"
            titulo="Un arreglo"
            onPress={() => router.push(rutaArreglos(rol))}
          />
          <Apoyo>Se corrige allá y este mes cambia solo.</Apoyo>
        </Grupo>
      ) : null}
      <Grupo>
        {delArriendo.anotar ? (
          <Enlace testID="ya-me-pago" titulo="Ya me pagó" onPress={delArriendo.anotar} />
        ) : null}
        {seReparte ? (
          <Enlace
            testID="mis-partes"
            titulo="Los recibos que se reparten"
            onPress={() => router.push(rutaArriendo(arriendo, 'partes'))}
          />
        ) : null}
        {irAServicios && servicios.length > 0 ? (
          <Enlace
            testID="cambiar-servicios"
            titulo="Cambiar quién paga cada cosa"
            onPress={irAServicios}
          />
        ) : null}
        {cierre ? (
          <DescargarPdf
            variante="enlace"
            titulo="Descargar el resumen"
            ruta={rutaCierrePdf(rol, contratoId, mes)}
            archivo={`cierre-${mes}.pdf`}
          />
        ) : null}
        {cierre && !corrigiendo ? (
          <Enlace titulo="Algo no está bien" onPress={() => setCorrigiendo(true)} />
        ) : null}
      </Grupo>
      {termino && consultaCierre.isError && !cierreNoExiste(consultaCierre.error) ? (
        <ErrorConReintento
          que="el resumen del mes"
          error={consultaCierre.error}
          onReintentar={() => void consultaCierre.refetch()}
        />
      ) : null}
    </Pantalla>
  );
}

/** El mes todavía no termina para el servidor, no es de este arriendo o es un servidor que no lo tiene. */
const cierreNoExiste = (error: unknown) =>
  esCodigo(error, 'MES_SIN_TERMINAR') ||
  esCodigo(error, 'MES_FUERA_DEL_CONTRATO') ||
  (error instanceof ErrorApi && error.status === 404);

const rutaArreglos = (rol: Arriendo['rol']) =>
  (rol === 'arrendador' ? '/mantenimiento' : '/solicitudes') as Href;

/** Si del arriendo no toca nada: el servicio que espera a quien mira. */
function accionDeServicio(
  { rol }: Arriendo,
  servicios: readonly ServicioAlDia[],
  abrir: (s: ServicioAlDia) => void,
  subir: (s: ServicioAlDia) => void,
): { testID: string; titulo: string; icono?: 'camara'; onPress: () => void } | null {
  if (rol === 'arrendador') {
    const porConfirmar = servicios.find(
      (s) => s.modo === 'QUIEN_VIVE_AHI' && s.estado === 'POR_CONFIRMAR',
    );
    return porConfirmar
      ? {
          testID: 'revisar-servicio',
          titulo: `Confirmar ${textoServicio(porConfirmar.servicio).con}`,
          onPress: () => abrir(porConfirmar),
        }
      : null;
  }
  const falta = servicios.find(
    (s) => puedeSubir(rol, s.modo) && (s.estado === 'FALTA' || s.estado === 'SIN_RECIBO'),
  );
  if (falta) {
    const { de } = textoServicio(falta.servicio);
    return falta.estado === 'SIN_RECIBO'
      ? {
          testID: 'subir-recibo',
          titulo: `Subir el recibo ${de}`,
          icono: 'camara',
          onPress: () => subir(falta),
        }
      : { testID: 'ver-servicio', titulo: `Ver el recibo ${de}`, onPress: () => abrir(falta) };
  }
  const miParte = servicios.find((s) => s.modo === 'SE_REPARTE' && s.estado === 'FALTA');
  return miParte
    ? {
        testID: 'ver-mi-parte',
        titulo: `Ver mi parte ${textoServicio(miParte.servicio).de}`,
        onPress: () => abrir(miParte),
      }
    : null;
}
