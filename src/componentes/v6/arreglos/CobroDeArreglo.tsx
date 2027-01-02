// La propuesta de quién paga un arreglo, para los dos roles. Quien la recibe ve qué cambia y cuánto antes de responder;
// quien la hizo, que falta la respuesta. Ya aceptada, cómo va. La app no dice a quién le toca: solo lo que se propuso.
import { conMayuscula } from '../../../pagos/presentacion';
import { useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';

import type { EstadoCuenta } from '../../../api/contratos';
import {
  type CobroArreglo,
  pedirQuitarDescuento,
  responderCobro,
  responderQuitarDescuento,
  type RolArreglo,
} from '../../../api/mantenimiento';
import { useEstadoCuenta } from '../../../consultas/contratos';
import { useEstadoCuentaInquilino } from '../../../consultas/inquilino';
import { useMisPagos, usePagosDeContrato } from '../../../consultas/pagos';
import { useEnvio } from '../../../consultas/useEnvio';
import { textoBaseLegal } from '../../../decidir/textos';
import {
  cuentaDeDescuentos,
  cuentaSinDescuentos,
  descuentosQuitables,
} from '../../../mantenimiento/descuentos';
import {
  cobroPropio,
  type DetalleArreglo,
  porDescontar,
  sePerdono,
  seQuitoLoQueFaltaba,
  TEXTO_SE_QUITO,
} from '../../../mantenimiento/detalle';
import { dibujoDeArreglo, tituloDeArreglo } from '../../../mantenimiento/presentacion';
import { rutaPagarAparte } from '../../../pagos/errorConDestino';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { Aviso } from '../../Aviso';
import { useVolver } from '../../navegacion/useVolver';
import { Boton } from '../Boton';
import { CabeceraCifra, CabeceraTitulo } from '../Cabeceras';
import { PieDecision } from '../contratos/PieDecision';
import { CuentaPorMeses } from '../CuentaPorMeses';
import { ErrorConReintento } from '../ErrorConReintento';
import { EstadoVacio } from '../EstadoVacio';
import { Esqueleto } from '../Esqueleto';
import { diaYMes } from '../inquilino/formato';
import { AvisoV6, Fila, Pasos } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../Textos';
import { useArchivoFirmado } from '../ArchivoFirmado';
import { QuienPaga } from './QuienPaga';
import { archivoDe } from './LoQueHaPasado';
import { enDosLineas } from './FilaDeArreglo';

interface Props {
  arreglo: DetalleArreglo;
  cobroId: string | undefined;
  rol: RolArreglo;
  otra: string;
  refrescar: () => Promise<DetalleArreglo | null | undefined>;
}

export function CobroDeArreglo(props: Props) {
  const volver = useVolver(props.rol === 'arrendador' ? '/mantenimiento' : '/solicitudes');
  const cobro = props.arreglo.cobros?.find((c) => c.id === props.cobroId);
  if (!cobro) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Quién paga el arreglo" onVolver={volver} />}>
        <EstadoVacio
          dibujo="monedas"
          titulo="Esa propuesta ya no está"
          detalle="Mira en el arreglo cómo quedó."
        />
      </Pantalla>
    );
  }
  return <Cobro {...props} cobro={cobro} onVolver={volver} />;
}

function useCuenta(rol: RolArreglo, contratoId: string | null | undefined) {
  const id = contratoId ?? '';
  const suya = useEstadoCuenta(id, rol === 'arrendador' && Boolean(contratoId));
  const mia = useEstadoCuentaInquilino(id, rol === 'inquilino' && Boolean(contratoId));
  return rol === 'arrendador' ? suya : mia;
}

/** Los pagos sin responder: un efectivo por confirmar no se ve en la cuenta. */
function useSinResponder(rol: RolArreglo, contratoId: string) {
  const suyos = usePagosDeContrato(contratoId, 'PENDIENTE', rol === 'arrendador');
  const mios = useMisPagos(contratoId, rol === 'inquilino');
  return rol === 'arrendador' ? suyos : mios;
}

function Cobro({
  arreglo,
  rol,
  otra,
  refrescar,
  cobro,
  onVolver,
}: Props & { cobro: CobroArreglo; onVolver: () => void }) {
  const router = useRouter();
  const envio = useEnvio(rol);
  const [entiendo, setEntiendo] = useState(false);
  /** Lo que se está enviando: solo ese botón dice que va. */
  const [respondi, setRespondi] = useState<'ACEPTO' | 'NO_ACEPTO'>('ACEPTO');
  const consultaCuenta = useCuenta(rol, arreglo.contrato_id);
  const cuenta = consultaCuenta.data;
  const valor = centavosAPesosTexto(cobro.valor_centavos);
  const mio = cobroPropio(cobro, rol);
  const descuento = cobro.sentido === 'SE_LE_DESCUENTA';
  const quitar = cobro.quitar_pedido_por ?? null;
  const pideQuitarLaOtra = quitar !== null && (quitar === 'ARRENDADOR') !== (rol === 'arrendador');
  const porResponder = cobro.estado === 'PROPUESTO' && !mio;

  const responder = (respuesta: 'ACEPTO' | 'NO_ACEPTO') => {
    setRespondi(respuesta);
    void envio.enviar(
      () =>
        pideQuitarLaOtra
          ? responderQuitarDescuento(rol, arreglo.id, cobro.id, respuesta)
          : responderCobro(rol, arreglo.id, cobro.id, respuesta),
      { alExito: () => router.back() },
    );
  };

  const decision = (aceptar: string) => (
    <>
      {envio.error ? <Aviso mensaje={envio.error} /> : null}
      <PieDecision
        marcada={entiendo}
        onMarcar={setEntiendo}
        titulo={aceptar}
        enviando={envio.enviando && respondi === 'ACEPTO'}
        bloqueado={envio.enviando && respondi === 'NO_ACEPTO'}
        onConfirmar={() => responder('ACEPTO')}
      />
      <Boton
        testID="no-acepto"
        variante="secundario"
        titulo="No estoy de acuerdo"
        cargando={envio.enviando && respondi === 'NO_ACEPTO'}
        tituloCargando="Enviando…"
        deshabilitado={envio.enviando && respondi === 'ACEPTO'}
        onPress={() => responder('NO_ACEPTO')}
      />
    </>
  );

  // Pagar la parte aceptada, por el camino de siempre.
  const pagar =
    cobro.estado === 'ACEPTADO' &&
    !descuento &&
    cobro.pendiente_centavos > 0 &&
    arreglo.contrato_id ? (
      <Boton
        testID="pagar-cobro"
        titulo={rol === 'arrendador' ? 'Anotar un pago' : 'Pagar'}
        onPress={() =>
          router.push(rutaPagarAparte(rol, arreglo.contrato_id ?? '', { cobroId: cobro.id }))
        }
      />
    ) : null;

  return (
    <Pantalla
      cabecera={
        <CabeceraCifra
          frase={fraseDe(cobro, rol, otra, mio)}
          cifra={valor}
          explicacion={explicacionDe(cobro, rol)}
          onVolver={onVolver}
        />
      }
      pie={
        pideQuitarLaOtra
          ? decision('Aceptar que no se descuente')
          : porResponder
            ? decision(descuento ? 'Aceptar el descuento' : `Aceptar pagar ${valor}`)
            : pagar
      }
    >
      {pideQuitarLaOtra ? (
        <AvisoV6
          dibujo="monedas"
          titulo={`${conMayuscula(otra)} pide que ya no se descuente lo que falta`}
          texto="Lo de los meses vencidos o que ya tienen un pago queda igual. Si no aceptas, todo sigue como está."
        />
      ) : (cobro.estado === 'PROPUESTO' && mio) || quitar ? (
        <QuienPaga arreglo={arreglo} rol={rol} otra={otra} />
      ) : null}
      <Grupo>
        {cobro.motivo ? (
          <AvisoV6
            dibujo="celular"
            titulo={mio ? 'Escribiste' : `${conMayuscula(otra)} escribió`}
            texto={cobro.motivo}
          />
        ) : null}
        <Factura arreglo={arreglo} cobro={cobro} refrescar={refrescar} />
        <Fila
          testID="ver-el-arreglo"
          dibujo={dibujoDeArreglo(arreglo.descripcion)}
          titulo={enDosLineas(tituloDeArreglo(arreglo))}
          detalle={
            arreglo.estado === 'RESUELTO' && arreglo.resuelta_en
              ? `Quedó listo el ${diaYMes(arreglo.resuelta_en)}`
              : `Se pidió el ${diaYMes(arreglo.pedida_el ?? arreglo.creado_en)}`
          }
          onPress={() =>
            router.push({
              pathname: rol === 'arrendador' ? '/mantenimiento/[id]' : '/solicitud/[id]',
              params: { id: arreglo.id },
            })
          }
        />
      </Grupo>
      {porResponder ? (
        <AvisoV6
          dibujo="balanza"
          titulo="Tú decides"
          texto={
            descuento
              ? `Si no aceptas, ${otra} sigue pagando completo y queda escrito que no estuviste de acuerdo.`
              : 'Si no aceptas, no te lo pueden cobrar aquí y queda escrito que no estuviste de acuerdo.'
          }
        />
      ) : null}
      <Norma ids={arreglo.base_legal} />
      {pideQuitarLaOtra ? (
        <SiSeQuita
          cobro={cobro}
          rol={rol}
          contratoId={arreglo.contrato_id ?? ''}
          consultaCuenta={consultaCuenta}
        />
      ) : descuento ? (
        <Descuentos cobro={cobro} rol={rol} cuenta={cuenta} />
      ) : (
        <Parte cobro={cobro} rol={rol} porResponder={porResponder} />
      )}
      {cobro.estado === 'ACEPTADO' && descuento &&
      !quitar &&
      !seQuitoLoQueFaltaba(cobro) &&
      porDescontar(cobro).length > 0 ? (
        <Grupo>
          {envio.error ? <Aviso mensaje={envio.error} /> : null}
          <Boton
            testID="pedir-quitar"
            variante="secundario"
            titulo="Pedir que ya no se descuente"
            detalle={`${conMayuscula(otra)} tiene que aceptarlo`}
            cargando={envio.enviando}
            tituloCargando="Pidiéndolo…"
            onPress={() => void envio.enviar(() => pedirQuitarDescuento(rol, arreglo.id, cobro.id))}
          />
        </Grupo>
      ) : null}
    </Pantalla>
  );
}

function fraseDe(cobro: CobroArreglo, rol: RolArreglo, otra: string, mio: boolean): string {
  if (cobro.sentido === 'LO_PAGA_EL_INQUILINO') {
    if (cobro.estado === 'ACEPTADO' || cobro.estado === 'PERDONADO')
      return rol === 'arrendador' ? `${conMayuscula(otra)} aceptó pagar` : 'Aceptaste pagar';
    return mio ? `Le propusiste a ${otra} pagar` : `${conMayuscula(otra)} te propone pagar`;
  }
  return rol === 'arrendador'
    ? `${conMayuscula(otra)} pagó un arreglo de`
    : 'Pagaste un arreglo de';
}

/** Ya no se debe nada: cuánto se pagó, si algo, y cuánto se perdonó. */
function loPerdonado(cobro: CobroArreglo, rol: RolArreglo): string {
  const perdonado = cobro.perdonado_centavos ?? 0;
  const pagado = cobro.pagado_centavos;
  const cuanto = perdonado > 0 ? ` ${centavosAPesosTexto(perdonado)}` : ' lo que faltaba';
  const que = rol === 'arrendador' ? `Perdonaste${cuanto}` : `Te perdonaron${cuanto}`;
  return `${pagado > 0 ? `Se pagaron ${centavosAPesosTexto(pagado)}. ` : ''}${que}. No falta nada`;
}

function explicacionDe(cobro: CobroArreglo, rol: RolArreglo): string {
  if (cobro.estado === 'NO_ACEPTADO') return 'No hubo acuerdo: no se cobra ni se descuenta';
  // Se había aceptado y los dos quitaron todo antes de que se descontara algo.
  if (cobro.estado === 'RETIRADO')
    return seQuitoLoQueFaltaba(cobro) ? 'Ya no se descuenta del arriendo' : 'La propuesta se retiró';
  if (sePerdono(cobro)) return loPerdonado(cobro, rol);
  if (cobro.sentido === 'LO_PAGA_EL_INQUILINO') {
    if (cobro.estado !== 'ACEPTADO') return 'Del arreglo';
    return cobro.pendiente_centavos > 0
      ? `Faltan ${centavosAPesosTexto(cobro.pendiente_centavos)}`
      : 'Ya se pagó';
  }
  if (cobro.estado === 'ACEPTADO')
    return seQuitoLoQueFaltaba(cobro) ? TEXTO_SE_QUITO : 'Se descuenta del arriendo';
  return rol === 'arrendador'
    ? 'Pide que se lo descuentes del arriendo'
    : 'Pediste que te lo descuente del arriendo';
}

/** La factura que se guardó con el arreglo, y lo que costó si el servidor lo dice. */
function Factura({
  arreglo,
  cobro,
  refrescar,
}: Pick<Props, 'arreglo' | 'refrescar'> & { cobro: CobroArreglo }) {
  const autor = cobro.sentido === 'SE_LE_DESCUENTA' ? 'INQUILINO' : 'ARRENDADOR';
  const factura = (arreglo.seguimientos ?? [])
    .filter((s) => s.tipo === 'FACTURA' && s.autor === autor && s.archivo_tipo)
    .at(-1);
  const { abrir, trabajando, vista } = useArchivoFirmado({
    descripcion: 'Factura del arreglo',
    nombre: 'factura-arreglo',
    obtenerFresco: async () => (factura ? archivoDe(await refrescar(), factura.id) : null),
  });
  const costo =
    cobro.costo_centavos === null ? null : `Costó ${centavosAPesosTexto(cobro.costo_centavos)}`;
  if (!factura)
    return costo ? <Fila dibujo="factura" titulo={costo} detalle="Sin factura" /> : null;
  return (
    <>
      <Fila
        testID="ver-factura"
        dibujo="factura"
        titulo={trabajando ? 'Abriendo…' : 'Ver la factura'}
        detalle={costo ?? `Del ${diaYMes(factura.creado_en)}`}
        onPress={abrir}
      />
      {vista}
    </>
  );
}

/** Las normas que manda el servidor, con su artículo. No dicen quién debe pagar este arreglo. */
export function Norma({ ids }: { ids: readonly string[] | undefined }) {
  const textos = (ids ?? []).map(textoBaseLegal).filter((t) => t !== null);
  return textos.length > 0 ? (
    <Apoyo testID="norma">{`Sobre arreglos: ${textos.join('; ')}.`}</Apoyo>
  ) : null;
}

function Parte({
  cobro,
  rol,
  porResponder,
}: {
  cobro: CobroArreglo;
  rol: RolArreglo;
  porResponder: boolean;
}): ReactNode {
  if (cobro.estado !== 'PROPUESTO') return null;
  return (
    <Grupo>
      <Seccion>{porResponder ? 'Si aceptas' : 'Si acepta'}</Seccion>
      <Pasos
        pasos={[
          { dibujo: 'monedas', cuando: 'Queda aparte', que: 'No se suma al arriendo' },
          {
            dibujo: 'billetes',
            cuando: rol === 'inquilino' ? 'Lo pagas' : 'Lo paga',
            que: 'De una vez o por partes',
          },
        ]}
      />
    </Grupo>
  );
}

/** Antes de aceptar que no se descuente: qué meses cambian y cuánto se pagaría (R28). */
function SiSeQuita({
  cobro,
  rol,
  contratoId,
  consultaCuenta,
}: {
  cobro: CobroArreglo;
  rol: RolArreglo;
  contratoId: string;
  consultaCuenta: ReturnType<typeof useCuenta>;
}) {
  const sinResponder = useSinResponder(rol, contratoId);
  const cuenta = consultaCuenta.data;
  if (!cuenta || !sinResponder.data) {
    const falla = [consultaCuenta, sinResponder].find((c) => c.isLoadingError);
    return falla ? (
      <ErrorConReintento
        que="los meses que cambian"
        error={falla.error}
        onReintentar={() => void falla.refetch()}
      />
    ) : (
      <Esqueleto filas={2} />
    );
  }
  const quitables = descuentosQuitables(porDescontar(cobro), cuenta, sinResponder.data);
  if (quitables.length === 0) {
    return <Cuerpo>Ya no queda ningún mes por cambiar.</Cuerpo>;
  }
  const { renglones, conArriendoDeHoy } = cuentaSinDescuentos(quitables, cuenta, rol);
  return (
    <Grupo testID="si-se-quita">
      <Seccion>Si aceptas, ya no se descuenta</Seccion>
      <CuentaPorMeses renglones={renglones} />
      {conArriendoDeHoy ? <Apoyo>Con el arriendo de hoy.</Apoyo> : null}
    </Grupo>
  );
}

function Descuentos({
  cobro,
  rol,
  cuenta,
}: {
  cobro: CobroArreglo;
  rol: RolArreglo;
  cuenta: EstadoCuenta | undefined;
}) {
  const aceptado = cobro.estado === 'ACEPTADO';
  const meses = porDescontar(cobro);
  if ((!aceptado && cobro.estado !== 'PROPUESTO') || meses.length === 0) return null;
  const { renglones, conArriendoDeHoy } = cuentaDeDescuentos(meses, cuenta, { rol, aceptado });
  return (
    <Grupo>
      <Seccion>
        {aceptado
          ? seQuitoLoQueFaltaba(cobro)
            ? 'Lo que sí se descontó'
            : 'Lo que se descuenta'
          : rol === 'arrendador'
            ? 'Si aceptas, cada mes'
            : 'Si acepta, cada mes'}
      </Seccion>
      <CuentaPorMeses renglones={renglones} />
      {conArriendoDeHoy ? <Apoyo>Con el arriendo de hoy.</Apoyo> : null}
      {rol === 'arrendador' ? (
        <Cuerpo>El descuento no cuenta como plata recibida en tus ingresos.</Cuerpo>
      ) : null}
    </Grupo>
  );
}
