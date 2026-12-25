// «Ya me pagó» (v6, pantallas 138 y 139): qué mes, cuánto, cuándo y cómo; en efectivo, además, quién entregó la plata y
// quién la recibió. Nace aprobado y con recibo. El servidor decide si se puede: si ese mes tiene un pago por revisar se
// lleva a ese pago, y si parece repetido se muestra el que ya hay y solo con un sí se anota otro.
import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import type { ContratoDetalle, EstadoCuenta } from '../../../api/contratos';
import { detalleDeError, esCodigo } from '../../../api/errores';
import {
  anotarPago,
  type CuerpoAnotarPago,
  type MedioPago,
  type PagoRespuesta,
} from '../../../api/pagos';
import { usePago } from '../../../consultas/pagos';
import { useEnvio } from '../../../consultas/useEnvio';
import { sumarDias } from '../../../contratos/fechasContrato';
import { conMayuscula, mesCorto, mesDelPeriodo, primerNombre } from '../../../pagos/presentacion';
import {
  avisoDeMonto,
  diaDePeriodo,
  montoSugerido,
  periodoInicial,
  periodosReportables,
} from '../../../pagos/reglas';
import { deLoQueCubre } from '../../../pagos/situacion';
import { tipografiaV6 } from '../../../tema';
import { BorradorIdempotente } from '../../../utilidades/borradorIdempotente';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga, hoyBogota } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { CampoDinero } from '../../CampoDinero';
import { CampoTexto } from '../../CampoTexto';
import { SelectorFecha } from '../../contratos/SelectorFecha';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { LineaResultado, ResultadoAccion } from '../contratos/ResultadoAccion';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { EstadoVacio } from '../EstadoVacio';
import { HojaInferior } from '../HojaInferior';
import { AvisoV6 } from '../Listas';
import { BarraOpciones, Opciones } from '../Opciones';
import { Grupo, Pantalla } from '../Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../Textos';

/** El saldo de antes se escoge como si fuera un mes más. */
const SALDO = 'SALDO';

type Cuando = 'HOY' | 'AYER' | 'OTRO_DIA';
type Quien = 'SI' | 'OTRA';

const MEDIOS: readonly { clave: Exclude<MedioPago, 'CONSIGNACION'>; etiqueta: string }[] = [
  { clave: 'EFECTIVO', etiqueta: 'Efectivo' },
  { clave: 'TRANSFERENCIA', etiqueta: 'Transferencia' },
  { clave: 'OTRO', etiqueta: 'Otro' },
];

interface Props {
  contrato: ContratoDetalle;
  cuenta: EstadoCuenta;
  /** El mes desde donde se llegó. */
  periodo?: string;
  onVolver: () => void;
  onVerPagos: () => void;
}

interface Errores {
  monto?: string;
  fecha?: string;
  medio?: string;
  entrego?: string;
  recibio?: string;
}

export function AnotarPago({ contrato, cuenta, periodo, onVolver, onVerPagos }: Props) {
  const router = useRouter();
  const envio = useEnvio('arrendador');
  const [borrador] = useState(() => new BorradorIdempotente());
  const [hoy] = useState(() => hoyBogota());

  const nombre = primerNombre(contrato.inquilino.nombre);
  const meses = periodosReportables(cuenta.periodos, contrato.estado);
  const saldo = cuenta.saldo_anterior?.pendiente ?? 0;
  const inicial = periodoInicial(cuenta.periodos, contrato.estado, [periodo]);
  // Lo que se debía de antes es más viejo que cualquier mes.
  const primero = saldo > 0 && !periodo ? SALDO : inicial ? diaDePeriodo(inicial.periodo) : null;

  const [que, setQue] = useState<string | null>(primero ?? (saldo > 0 ? SALDO : null));
  const sugerido = (clave: string | null): number | null => {
    if (clave === SALDO) return saldo;
    const mes = meses.find((p) => diaDePeriodo(p.periodo) === clave);
    return mes ? montoSugerido(mes) : null;
  };
  const [monto, setMonto] = useState<number | null>(() => sugerido(que));
  const [montoEscrito, setMontoEscrito] = useState(false);
  const [cuando, setCuando] = useState<Cuando>('HOY');
  const [otroDia, setOtroDia] = useState(hoy);
  const [medio, setMedio] = useState<(typeof MEDIOS)[number]['clave'] | null>(null);
  const [entrego, setEntrego] = useState<Quien>('SI');
  const [entregoOtra, setEntregoOtra] = useState('');
  const [recibio, setRecibio] = useState<Quien>('SI');
  const [recibioOtra, setRecibioOtra] = useState('');
  const [errores, setErrores] = useState<Errores>({});
  const [porRevisar, setPorRevisar] = useState<string | null>(null);
  const [repetido, setRepetido] = useState<string | null>(null);
  const [anotado, setAnotado] = useState<PagoRespuesta | null>(null);

  if (anotado) {
    const { periodo_cuenta: mesCuenta } = anotado;
    const Mes = conMayuscula(mesDelPeriodo(anotado.periodo));
    const deSaldo = anotado.concepto === 'SALDO_ANTERIOR';
    const titulo =
      deSaldo || !mesCuenta
        ? 'El pago quedó anotado'
        : mesCuenta.estado === 'PAGADO'
          ? `${Mes} quedó pagado`
          : `${Mes} tiene un abono`;
    return (
      <ResultadoAccion
        dibujo="recibo"
        titulo={titulo}
        acciones={
          <>
            <Boton
              titulo="Ver y enviar el recibo"
              icono="compartir"
              onPress={() =>
                router.replace({
                  pathname: '/pago/[id]/recibo',
                  params: { id: anotado.id },
                } as unknown as Href)
              }
            />
            <Boton
              variante="secundario"
              titulo="Volver a Pagos"
              onPress={() => router.dismissTo('/pagos-arrendador')}
            />
          </>
        }
      >
        <LineaResultado>
          {contrato.vinculado
            ? `${nombre} recibe el aviso y el recibo ${deLoQueCubre(anotado)} por ${centavosAPesosTexto(anotado.monto_centavos)}. Puede decir si está bien.`
            : `${nombre} todavía no entra a RentCheck: envíale el recibo tú.`}
        </LineaResultado>
      </ResultadoAccion>
    );
  }

  if (meses.length === 0 && saldo === 0) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Ya me pagó" onVolver={onVolver} />}>
        <EstadoVacio
          dibujo="medalla"
          titulo={`${nombre} no tiene meses por pagar`}
          detalle="Cuando llegue el próximo mes, aquí anotas lo que te pague."
          accion={{ titulo: 'Ver sus pagos', onPress: onVerPagos }}
        />
      </Pantalla>
    );
  }

  const mes = meses.find((p) => diaDePeriodo(p.periodo) === que);
  const conAnio = new Set(meses.map((p) => p.periodo.slice(0, 4))).size > 1;
  const aviso = mes ? avisoDeMonto(monto, mes) : null;
  const delMes = mes ? `de ${mesDelPeriodo(mes.periodo)}` : 'del saldo de antes';
  const fecha = cuando === 'HOY' ? hoy : cuando === 'AYER' ? sumarDias(hoy, -1) : otroDia;
  const minimo = diaDePeriodo(contrato.fecha_inicio);
  const efectivo = medio === 'EFECTIVO';

  function limpiar(campo: keyof Errores) {
    setErrores((e) => ({ ...e, [campo]: undefined }));
    setPorRevisar(null);
    envio.setError(null);
  }

  function cambiarMes(clave: string) {
    setQue(clave);
    if (!montoEscrito) setMonto(sugerido(clave));
    limpiar('monto');
  }

  function cuerpoValido(): CuerpoAnotarPago | null {
    const nuevos: Errores = {};
    if (monto === null || monto < 1) nuevos.monto = 'Escribe cuánto te dio.';
    if (fecha > hoy || fecha < minimo) {
      nuevos.fecha = `Escoge un día entre el ${formatearFechaLarga(minimo)} y hoy.`;
    }
    if (medio === null) nuevos.medio = 'Escoge cómo te pagó.';
    if (efectivo && entrego === 'OTRA' && !entregoOtra.trim()) {
      nuevos.entrego = 'Escribe quién te la entregó.';
    }
    if (efectivo && recibio === 'OTRA' && !recibioOtra.trim()) {
      nuevos.recibio = 'Escribe quién la recibió.';
    }
    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0 || monto === null || medio === null) return null;
    return {
      monto_centavos: monto,
      fecha,
      ...(que === SALDO ? { concepto: 'SALDO_ANTERIOR' as const } : { periodo: que ?? undefined }),
      medio,
      ...(efectivo && entrego === 'OTRA' ? { entregado_por: entregoOtra.trim() } : {}),
      ...(efectivo && recibio === 'OTRA' ? { recibido_por: recibioOtra.trim() } : {}),
    };
  }

  function anotar(confirmado = false) {
    const cuerpo = cuerpoValido();
    if (!cuerpo) return;
    setPorRevisar(null);
    // La clave es del contenido: reintentar o confirmar que es otro pago no anota dos.
    const clave = borrador.claveParaEnvio(
      [
        contrato.id,
        cuerpo.monto_centavos,
        cuerpo.fecha,
        que,
        cuerpo.medio,
        cuerpo.entregado_por,
        cuerpo.recibido_por,
      ],
      null,
    );
    void envio.enviar(
      () => anotarPago(contrato.id, confirmado ? { ...cuerpo, confirmar_duplicado: true } : cuerpo, clave),
      {
        alExito: (pago) => {
          borrador.reiniciar();
          setRepetido(null);
          setAnotado(pago);
        },
        atender: (falla) => {
          const pagoId = detalleDeError(falla, 'pago_id');
          if (pagoId && esCodigo(falla, 'POSIBLE_PAGO_DUPLICADO')) {
            setRepetido(pagoId);
            return true;
          }
          if (pagoId && esCodigo(falla, 'PAGO_POR_REVISAR')) {
            setRepetido(null);
            setPorRevisar(pagoId);
            return true;
          }
          return false;
        },
      },
    );
  }

  const abrirPago = (id: string) => router.push({ pathname: '/pago/[id]', params: { id } });

  return (
    <>
      <Pantalla
        testID="anotar-pago"
        cabecera={
          <CabeceraTitulo
            titulo={`¿Qué te pagó ${nombre}?`}
            bajada={contrato.unidad?.nombre}
            onVolver={onVolver}
          />
        }
        pie={
          <>
            {envio.error && !repetido ? <Aviso mensaje={envio.error} /> : null}
            <Boton
              testID="anotar"
              titulo="Anotar el pago"
              detalle={contrato.vinculado ? `${nombre} recibe el recibo` : 'Sale el recibo'}
              icono="visto"
              cargando={envio.enviando}
              tituloCargando="Anotando…"
              onPress={() => anotar()}
            />
          </>
        }
      >
        {porRevisar ? (
          <AvisoV6
            testID="pago-por-revisar"
            tono="ambar"
            dibujo="recibosolo"
            titulo={`Ya hay un pago ${delMes} por revisar`}
            texto="Dile primero si te llegó. Si no era, después anotas este."
          >
            <Boton titulo="Revisar ese pago" onPress={() => abrirPago(porRevisar)} />
          </AvisoV6>
        ) : null}
        <Grupo>
          <Seccion>¿Qué mes?</Seccion>
          <Opciones
            testID="mes"
            accessibilityLabel="Qué mes te pagó"
            columnas={saldo > 0 ? 2 : 4}
            opciones={[
              ...(saldo > 0 ? [{ clave: SALDO, etiqueta: 'Saldo de antes' }] : []),
              ...meses.map((p) => ({
                clave: diaDePeriodo(p.periodo),
                etiqueta: conMayuscula(mesCorto(p.periodo)),
                detalle: conAnio ? p.periodo.slice(0, 4) : undefined,
                etiquetaAccesible: `${mesDelPeriodo(p.periodo)} de ${p.periodo.slice(0, 4)}`,
              })),
            ]}
            elegida={que}
            onElegir={cambiarMes}
          />
        </Grupo>
        <CampoDinero
          etiqueta="¿Cuánto te dio?"
          valorCentavos={monto}
          onCambio={(valor) => {
            setMonto(valor);
            setMontoEscrito(true);
            limpiar('monto');
          }}
          error={errores.monto}
          ayuda={`Faltan ${centavosAPesosTexto(sugerido(que) ?? 0)} ${delMes}`}
        />
        {aviso ? (
          <Cuerpo>
            {aviso === 'parcial'
              ? 'Es menos de lo que falta: el mes queda pagado en parte.'
              : 'Es más de lo que falta. Lo que sobra no paga otros meses: cada mes se anota aparte.'}
          </Cuerpo>
        ) : null}
        <Grupo>
          <Seccion>¿Cuándo?</Seccion>
          <BarraOpciones
            testID="cuando"
            rol="radio"
            accessibilityLabel="Cuándo te pagó"
            opciones={[
              { clave: 'HOY', etiqueta: 'Hoy' },
              { clave: 'AYER', etiqueta: 'Ayer' },
              { clave: 'OTRO_DIA', etiqueta: 'Otro día' },
            ]}
            activa={cuando}
            onCambiar={(c: Cuando) => {
              setCuando(c);
              limpiar('fecha');
            }}
          />
          {cuando === 'OTRO_DIA' ? (
            <SelectorFecha
              etiqueta="Qué día"
              valor={otroDia}
              hoy={hoy}
              minimo={minimo}
              maximo={hoy}
              error={errores.fecha}
              onCambio={(f) => {
                setOtroDia(f);
                limpiar('fecha');
              }}
            />
          ) : errores.fecha ? (
            <Aviso mensaje={errores.fecha} />
          ) : null}
        </Grupo>
        <Grupo>
          <Seccion>¿Cómo te pagó?</Seccion>
          <BarraOpciones
            testID="medio"
            rol="radio"
            accessibilityLabel="Cómo te pagó"
            opciones={MEDIOS}
            activa={medio as (typeof MEDIOS)[number]['clave']}
            onCambiar={(m) => {
              setMedio(m);
              limpiar('medio');
            }}
          />
          {errores.medio ? <Aviso mensaje={errores.medio} /> : null}
        </Grupo>
        {efectivo ? (
          <>
            <Persona
              testID="entrego"
              pregunta="¿Quién te entregó la plata?"
              propia={nombre}
              elegida={entrego}
              onElegir={(q) => {
                setEntrego(q);
                limpiar('entrego');
              }}
              texto={entregoOtra}
              onTexto={(t) => {
                setEntregoOtra(t);
                limpiar('entrego');
              }}
              etiqueta="Quién la entregó"
              error={errores.entrego}
            />
            <Persona
              testID="recibio"
              pregunta="¿Quién la recibió?"
              propia="Yo"
              elegida={recibio}
              onElegir={(q) => {
                setRecibio(q);
                limpiar('recibio');
              }}
              texto={recibioOtra}
              onTexto={(t) => {
                setRecibioOtra(t);
                limpiar('recibio');
              }}
              etiqueta="Quién la recibió"
              error={errores.recibio}
            />
          </>
        ) : null}
      </Pantalla>
      <HojaRepetido
        pagoId={repetido}
        nombre={nombre}
        enviando={envio.enviando}
        error={envio.error}
        onOtro={() => anotar(true)}
        onVer={(id) => {
          setRepetido(null);
          abrirPago(id);
        }}
        onCerrar={() => {
          if (envio.enviando) return;
          setRepetido(null);
          envio.setError(null);
        }}
      />
    </>
  );
}

function Persona({
  testID,
  pregunta,
  propia,
  elegida,
  onElegir,
  texto,
  onTexto,
  etiqueta,
  error,
}: {
  testID: string;
  pregunta: string;
  propia: string;
  elegida: Quien;
  onElegir: (quien: Quien) => void;
  texto: string;
  onTexto: (texto: string) => void;
  etiqueta: string;
  error?: string;
}) {
  return (
    <Grupo>
      <Seccion>{pregunta}</Seccion>
      <BarraOpciones
        testID={testID}
        rol="radio"
        accessibilityLabel={pregunta}
        opciones={[
          { clave: 'SI', etiqueta: propia },
          { clave: 'OTRA', etiqueta: 'Otra persona' },
        ]}
        activa={elegida}
        onCambiar={onElegir}
      />
      {elegida === 'OTRA' ? (
        <CampoTexto
          etiqueta={etiqueta}
          valor={texto}
          onCambio={onTexto}
          error={error}
          keyboardType="default"
          autoCapitalize="words"
          maxLength={80}
        />
      ) : null}
    </Grupo>
  );
}

/** Ya hay uno por el mismo valor: se muestra y solo con un sí se anota otro. */
function HojaRepetido({
  pagoId,
  nombre,
  enviando,
  error,
  onOtro,
  onVer,
  onCerrar,
}: {
  pagoId: string | null;
  nombre: string;
  enviando: boolean;
  error: string | null;
  onOtro: () => void;
  onVer: (id: string) => void;
  onCerrar: () => void;
}) {
  return (
    <HojaInferior
      visible={pagoId !== null}
      onCerrar={onCerrar}
      accessibilityLabel="Ya hay un pago por el mismo valor"
      testID="hoja-repetido"
    >
      {pagoId ? (
        <View style={{ gap: 14 }}>
          <Seccion style={tipografiaV6.titulo}>¿Es otro pago?</Seccion>
          <Cuerpo>{`Ya hay uno de ${nombre} por el mismo valor:`}</Cuerpo>
          <ElQueYaHay id={pagoId} />
          {error ? <Aviso mensaje={error} /> : null}
          <Boton
            titulo="Es el mismo"
            detalle="No se anota nada más"
            icono="cerrar"
            deshabilitado={enviando}
            onPress={onCerrar}
          />
          <Boton
            variante="secundario"
            titulo="Sí, es otro pago"
            icono="visto"
            testID="confirmar-repetido"
            cargando={enviando}
            tituloCargando="Anotando…"
            onPress={onOtro}
          />
          <Boton
            variante="secundario"
            titulo="Ver el que ya hay"
            deshabilitado={enviando}
            onPress={() => onVer(pagoId)}
          />
        </View>
      ) : null}
    </HojaInferior>
  );
}

function ElQueYaHay({ id }: { id: string }) {
  const { data: pago, isPending, error, refetch } = usePago(id);
  if (!pago) {
    return isPending ? (
      <Esqueleto filas={1} />
    ) : (
      <ErrorConReintento error={error} onReintentar={() => void refetch()} />
    );
  }
  return (
    <View testID="el-que-ya-hay">
      <Seccion>{`${centavosAPesosTexto(pago.monto_centavos)} ${deLoQueCubre(pago)}`}</Seccion>
      <Apoyo>{`Pagado el ${formatearFechaLarga(pago.fecha_reportada)}`}</Apoyo>
    </View>
  );
}
