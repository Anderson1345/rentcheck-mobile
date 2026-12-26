import type { UseQueryResult } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import type { ContratoInquilinoDetalle } from '@/api/inquilino';
import { ErrorApi } from '@/api/cliente';
import { esCodigo } from '@/api/errores';
import { type MedioPago, type PagoCreado, reportarPago } from '@/api/pagos';
import { Aviso } from '@/componentes/Aviso';
import { CampoDinero } from '@/componentes/CampoDinero';
import { CargaContrato } from '@/componentes/contratos/AccionesContrato';
import { ContratoNoEncontrado } from '@/componentes/inquilino/PortalInquilino';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { SelectorComprobante } from '@/componentes/pagos/SelectorComprobante';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { LineaResultado, ResultadoAccion } from '@/componentes/v6/contratos/ResultadoAccion';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { ErrorDeEnvio } from '@/componentes/v6/ErrorDeEnvio';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { Copiable } from '@/componentes/v6/inquilino/Copiable';
import { EfectivoPorConfirmar } from '@/componentes/v6/inquilino/EfectivoPorConfirmar';
import { nombreOArrendador } from '@/componentes/v6/inquilino/formato';
import { BarraOpciones } from '@/componentes/v6/Opciones';
import {
  CampoCuando,
  type Cuando,
  fechaDeCuando,
  Persona,
  type Quien,
} from '@/componentes/v6/pagos/CamposDePago';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { TarjetaLlave } from '@/componentes/v6/TarjetaLlave';
import { Apoyo, Seccion } from '@/componentes/v6/Textos';
import { useSaldoAnterior } from '@/consultas/existente';
import { useDetalleInquilino, useEstadoCuentaInquilino } from '@/consultas/inquilino';
import { useMisPagos } from '@/consultas/pagos';
import { useEnvio } from '@/consultas/useEnvio';
import {
  type CobroAparte,
  cobroPedido,
  cobrosAparte,
  conceptoDe,
  esPagoDe,
} from '@/pagos/aparte';
import { primerNombre } from '@/pagos/presentacion';
import { AVISO_REEMPLAZO_APARTE } from '@/pagos/reglas';
import { BorradorIdempotente } from '@/utilidades/borradorIdempotente';
import type { Comprobante } from '@/utilidades/comprobante';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaLarga, hoyBogota } from '@/utilidades/fechas';

/** Qué se paga y cómo se dice en cada caso. */
const TEXTOS: Record<
  CobroAparte['concepto'],
  { titulo: string; nada: string; aviso: string; volver: string }
> = {
  SALDO_ANTERIOR: {
    titulo: 'Abonar al saldo de antes',
    nada: 'No falta nada del saldo de antes',
    aviso: 'recibe el aviso del abono',
    volver: 'Ver el saldo de antes',
  },
  ARREGLO: {
    titulo: 'Pagar tu parte del arreglo',
    nada: 'Ese arreglo ya no está por pagar',
    aviso: 'recibe el aviso de tu pago del arreglo',
    volver: 'Ver mis pagos',
  },
  CUOTA_ACUERDO: {
    titulo: 'Pagar la cuota',
    nada: 'Esa cuota ya no está por pagar',
    aviso: 'recibe el aviso de la cuota',
    volver: 'Ver mis pagos',
  },
};

const MEDIOS: readonly { clave: MedioPago; etiqueta: string }[] = [
  { clave: 'TRANSFERENCIA', etiqueta: 'Transferencia' },
  { clave: 'CONSIGNACION', etiqueta: 'Consignación' },
  { clave: 'EFECTIVO', etiqueta: 'Efectivo' },
];

// Pagar algo que no es de ningún mes: el saldo de antes o, con `?cobroId=` y `?cuotaId=`, la parte de un arreglo y la cuota
// de un acuerdo. En efectivo la foto es opcional y falta que quien arrienda diga que lo recibió.
export default function Abonar() {
  const { id, cobroId, cuotaId } = useLocalSearchParams<{
    id: string;
    cobroId?: string;
    cuotaId?: string;
  }>();
  const concepto = cuotaId ? 'CUOTA_ACUERDO' : cobroId ? 'ARREGLO' : 'SALDO_ANTERIOR';
  return (
    <CargaContrato
      id={id}
      titulo={TEXTOS[concepto].titulo}
      respaldo="/mi-panel"
      usar={useDetalleInquilino}
      noEncontrado={() => <ContratoNoEncontrado />}
    >
      {(contrato) =>
        concepto === 'SALDO_ANTERIOR' ? (
          <DelSaldo contrato={contrato} />
        ) : (
          <DeLaCuenta contrato={contrato} concepto={concepto} cobroId={cobroId} cuotaId={cuotaId} />
        )
      }
    </CargaContrato>
  );
}

function DelSaldo({ contrato }: { contrato: ContratoInquilinoDetalle }) {
  const saldo = useSaldoAnterior('inquilino', contrato.contratoId);
  return (
    <Carga
      contrato={contrato}
      concepto="SALDO_ANTERIOR"
      que="el saldo de antes"
      consulta={saldo}
      cobro={
        saldo.data === undefined
          ? undefined
          : saldo.data.pendiente === 0
            ? null
            : {
                clave: 'SALDO',
                concepto: 'SALDO_ANTERIOR',
                nombre: 'Saldo de antes',
                de: 'del saldo de antes',
                pendiente: saldo.data.pendiente,
              }
      }
    />
  );
}

function DeLaCuenta({
  contrato,
  concepto,
  ...pedido
}: {
  contrato: ContratoInquilinoDetalle;
  concepto: CobroAparte['concepto'];
  cobroId?: string;
  cuotaId?: string;
}) {
  const cuenta = useEstadoCuentaInquilino(contrato.contratoId);
  return (
    <Carga
      contrato={contrato}
      concepto={concepto}
      que="lo que falta por pagar"
      consulta={cuenta}
      cobro={cuenta.data ? (cobroPedido(cobrosAparte(cuenta.data), pedido) ?? null) : undefined}
    />
  );
}

function Carga({
  contrato,
  concepto,
  que,
  consulta,
  cobro,
}: {
  contrato: ContratoInquilinoDetalle;
  concepto: CobroAparte['concepto'];
  que: string;
  consulta: Pick<UseQueryResult, 'isPending' | 'error' | 'refetch'>;
  /** `undefined`: todavía no se sabe. `null`: ya no falta nada. */
  cobro: CobroAparte | null | undefined;
}) {
  const volver = useVolver('/pagos');
  const { titulo, nada } = TEXTOS[concepto];
  // Lo que faltaba al abrir: después de enviar, el refresco no cambia el formulario por otra pantalla.
  const [abierto, setAbierto] = useState<CobroAparte | null | undefined>(undefined);
  if (cobro !== undefined && abierto === undefined) setAbierto(cobro);
  if (!abierto) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo={titulo} onVolver={volver} />}>
        {abierto === null ? (
          <EstadoVacio dibujo="medalla" titulo={nada} detalle="Mira cómo va tu cuenta en Mis pagos." />
        ) : consulta.isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento
            que={que}
            error={consulta.error}
            onReintentar={() => void consulta.refetch()}
          />
        )}
      </Pantalla>
    );
  }
  return <Campos contrato={contrato} cobro={abierto} onVolver={volver} />;
}

/** Un valor de `detalles`. */
const numeroDeError = (falla: unknown, campo: string): number | null => {
  const detalles = falla instanceof ErrorApi ? (falla.detalles as Record<string, unknown> | null) : null;
  const valor = detalles?.[campo];
  return typeof valor === 'number' ? valor : null;
};

interface Errores {
  monto?: string;
  fecha?: string;
  quien?: string;
  foto?: string;
}

function Campos({
  contrato: c,
  cobro,
  onVolver,
}: {
  contrato: ContratoInquilinoDetalle;
  cobro: CobroAparte;
  onVolver: () => void;
}) {
  const router = useRouter();
  const textos = TEXTOS[cobro.concepto];
  const envio = useEnvio('inquilino');
  const pagos = useMisPagos(c.contratoId);
  const [borrador] = useState(() => new BorradorIdempotente());
  const [hoy] = useState(() => hoyBogota());
  const [falta, setFalta] = useState(cobro.pendiente);
  const [monto, setMonto] = useState<number | null>(cobro.pendiente);
  const [medio, setMedio] = useState<MedioPago>('TRANSFERENCIA');
  const [cuando, setCuando] = useState<Cuando>('HOY');
  const [otroDia, setOtroDia] = useState(hoy);
  const [quien, setQuien] = useState<Quien>('SI');
  const [otra, setOtra] = useState('');
  const [foto, setFoto] = useState<Comprobante | null>(null);
  const [errores, setErrores] = useState<Errores>({});
  const [enviado, setEnviado] = useState<PagoCreado | null>(null);

  const arrendador = c.arrendador ? primerNombre(c.arrendador.nombre) : null;
  const inicio = () => router.dismissTo('/mi-panel');
  if (enviado) {
    return enviado.medio === 'EFECTIVO' ? (
      <EfectivoPorConfirmar
        pago={enviado}
        nombre={arrendador}
        telefono={c.arrendador?.telefono}
        onVolver={inicio}
      />
    ) : (
      <ResultadoAccion
        dibujo="sobre"
        titulo="Listo, ya lo enviaste"
        acciones={
          <>
            <Boton titulo="Volver al inicio" onPress={inicio} />
            <Boton
              variante="secundario"
              titulo={textos.volver}
              onPress={
                cobro.concepto === 'SALDO_ANTERIOR' ? onVolver : () => router.dismissTo('/pagos')
              }
            />
          </>
        }
      >
        <LineaResultado>
          {`${arrendador ?? 'Tu arrendador'} ${textos.aviso}. Cuando lo apruebe, te llega el recibo y baja lo que falta.`}
        </LineaResultado>
      </ResultadoAccion>
    );
  }

  const efectivo = medio === 'EFECTIVO';
  const llave = c.arrendador?.llave_breb ?? null;
  const minimo = c.fecha_inicio.slice(0, 10);
  const fecha = fechaDeCuando(cuando, hoy, otroDia);
  const porRevisar = pagos.data?.some((p) => esPagoDe(cobro, p) && p.estado === 'PENDIENTE');
  const limpiar = (campo: keyof Errores) => {
    setErrores((e) => ({ ...e, [campo]: undefined }));
    envio.setError(null);
  };

  function enviar() {
    const nuevos: Errores = {};
    if (monto === null || monto < 1) nuevos.monto = 'Escribe cuánto pagaste.';
    else if (monto > falta) nuevos.monto = 'Es más de lo que falta.';
    if (fecha > hoy || fecha < minimo) {
      nuevos.fecha = `Escoge un día entre el ${formatearFechaLarga(minimo)} y hoy.`;
    }
    const recibidoPor = efectivo && quien === 'OTRA' ? otra.trim() : undefined;
    if (recibidoPor === '') nuevos.quien = 'Escribe a quién se la diste.';
    if (!efectivo && !foto) nuevos.foto = 'Pon la foto o el PDF del comprobante.';
    setErrores(nuevos);
    if (monto === null || Object.keys(nuevos).length > 0) return;
    const claveIdempotencia = borrador.claveParaEnvio(
      [c.contratoId, cobro.concepto, cobro.cobro_arreglo_id ?? cobro.cuota_id, monto, fecha, medio, recibidoPor],
      foto?.uri,
    );
    void envio.enviar(
      () =>
        reportarPago({
          contratoId: c.contratoId,
          periodo: null,
          aparte: conceptoDe(cobro),
          montoCentavos: monto,
          fechaReportada: fecha,
          comprobante: foto,
          medio,
          recibidoPor,
          claveIdempotencia,
        }),
      {
        alExito: (pago) => {
          borrador.reiniciar();
          setEnviado(pago);
        },
        atender: (falla) => {
          // Se abonó algo mientras se escribía: el servidor dice cuánto falta ahora.
          const ahora = numeroDeError(falla, 'pendiente_centavos');
          if (ahora === null || !esCodigo(falla, 'SUPERA_EL_COBRO', 'SUPERA_LA_CUOTA', 'SUPERA_EL_SALDO')) {
            return false;
          }
          setFalta(ahora);
          setErrores({
            monto:
              ahora > 0
                ? `Mientras tanto se abonó algo: ahora faltan ${centavosAPesosTexto(ahora)}.`
                : 'Mientras tanto se pagó: ya no falta nada.',
          });
          return true;
        },
      },
    );
  }

  return (
    <Pantalla
      testID="abonar-saldo"
      cabecera={
        <CabeceraTitulo
          titulo={textos.titulo}
          bajada={`${cobro.concepto === 'SALDO_ANTERIOR' ? '' : `${cobro.nombre}. `}Faltan ${centavosAPesosTexto(falta)}`}
          onVolver={onVolver}
        />
      }
      pie={
        <>
          <ErrorDeEnvio envio={envio} rol="inquilino" contratoId={c.contratoId} />
          <Boton
            testID="enviar-abono"
            titulo={`Enviar a ${nombreOArrendador(arrendador)}`}
            detalle={efectivo ? 'Falta que diga si la recibió' : 'Confirma que le llegó'}
            cargando={envio.enviando}
            tituloCargando="Enviando…"
            onPress={enviar}
          />
        </>
      }
    >
      {porRevisar ? <Aviso tono="advertencia" mensaje={AVISO_REEMPLAZO_APARTE} /> : null}
      <Grupo>
        <Seccion>¿Cómo pagaste?</Seccion>
        <BarraOpciones
          testID="medio"
          rol="radio"
          accessibilityLabel="Cómo pagaste"
          opciones={MEDIOS}
          activa={medio}
          onCambiar={(m) => {
            setMedio(m);
            setErrores({});
            envio.setError(null);
          }}
        />
      </Grupo>
      {!efectivo && (c.datos_recaudo || llave) ? (
        <Grupo>
          <Seccion>Dónde se paga</Seccion>
          {llave ? (
            <TarjetaLlave
              llave={llave}
              titular={c.arrendador.nombre}
              ceja={`A la llave Bre-B de ${nombreOArrendador(arrendador)}`}
            />
          ) : null}
          {c.datos_recaudo ? (
          <Copiable
            testID="datos-recaudo"
            texto={c.datos_recaudo}
            boton="Copiar los datos"
            accessibilityLabel="Copiar datos de recaudo"
            copiado="Datos copiados"
            error="No pudimos copiar los datos."
          />
          ) : null}
        </Grupo>
      ) : null}
      <CampoDinero
        etiqueta={cobro.concepto === 'SALDO_ANTERIOR' ? '¿Cuánto abonaste?' : '¿Cuánto pagaste?'}
        valorCentavos={monto}
        onCambio={(valor) => {
          setMonto(valor);
          limpiar('monto');
        }}
        error={errores.monto}
        ayuda="Puede ser una parte."
      />
      <CampoCuando
        pregunta={efectivo ? 'Se lo diste' : 'Lo pagaste'}
        cuando={cuando}
        onCuando={(x) => {
          setCuando(x);
          limpiar('fecha');
        }}
        otroDia={otroDia}
        onOtroDia={(f) => {
          setOtroDia(f);
          limpiar('fecha');
        }}
        hoy={hoy}
        minimo={minimo}
        error={errores.fecha}
      />
      {efectivo ? (
        <Persona
          testID="a-quien"
          pregunta="Lo recibió"
          propia={arrendador ?? 'Tu arrendador'}
          elegida={quien}
          onElegir={(q) => {
            setQuien(q);
            limpiar('quien');
          }}
          texto={otra}
          onTexto={(t) => {
            setOtra(t);
            limpiar('quien');
          }}
          etiqueta="A quién se la diste"
          error={errores.quien}
        />
      ) : null}
      <Grupo>
        <Seccion>{efectivo ? '¿Te dio un recibo de papel?' : 'Sube la foto o el PDF'}</Seccion>
        <Apoyo>
          {efectivo
            ? 'Si te dio uno, ponle foto. Si no, envíalo así.'
            : 'El pantallazo de la transferencia o la foto del recibo de consignación.'}
        </Apoyo>
        <SelectorComprobante
          valor={foto}
          onCambio={(archivo) => {
            setFoto(archivo);
            limpiar('foto');
          }}
          deshabilitado={envio.enviando}
          error={errores.foto}
        />
      </Grupo>
    </Pantalla>
  );
}
