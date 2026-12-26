// Anotar lo que alguien ya pagó: el valor, grande; el mes, cuándo y quién lo entregó van respondidos y se pueden cambiar.
// Cómo pagó no se supone: se pregunta. Nace aprobado y con recibo. El servidor decide si se puede: si ese mes tiene un pago por revisar se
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
import { cobroPedido, cobrosAparte, conceptoDe } from '../../../pagos/aparte';
import { conMayuscula, mesDelPeriodo, primerNombre } from '../../../pagos/presentacion';
import {
  avisoDeMonto,
  diaDePeriodo,
  montoSugerido,
  periodoInicial,
  periodosReportables,
} from '../../../pagos/reglas';
import { deLoQueCubre, esDeUnMes } from '../../../pagos/situacion';
import { tipografiaV6 } from '../../../tema';
import { BorradorIdempotente } from '../../../utilidades/borradorIdempotente';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga, hoyBogota } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { CampoDinero } from '../../CampoDinero';
import { PieCampo } from '../../CampoTexto';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { LineaResultado, ResultadoAccion } from '../contratos/ResultadoAccion';
import { ErrorDeEnvio } from '../ErrorDeEnvio';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { EstadoVacio } from '../EstadoVacio';
import { HojaInferior } from '../HojaInferior';
import { AvisoV6 } from '../Listas';
import { BarraOpciones, Opciones } from '../Opciones';
import { Pantalla } from '../Pantalla';
import { RespuestaPuesta } from '../RespuestaPuesta';
import { Apoyo, Cuerpo, Seccion } from '../Textos';
import { CampoCuando, type Cuando, fechaDeCuando, Persona, type Quien } from './CamposDePago';


const MEDIOS: readonly { clave: Exclude<MedioPago, 'CONSIGNACION'>; etiqueta: string }[] = [
  { clave: 'EFECTIVO', etiqueta: 'En efectivo' },
  { clave: 'TRANSFERENCIA', etiqueta: 'Transferencia' },
  { clave: 'OTRO', etiqueta: 'Otro' },
];

interface Props {
  contrato: ContratoDetalle;
  cuenta: EstadoCuenta;
  /** El mes desde donde se llegó. */
  periodo?: string;
  /** O la parte de un arreglo o la cuota desde donde se llegó. */
  cobroId?: string;
  cuotaId?: string;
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

export function AnotarPago({
  contrato,
  cuenta,
  periodo,
  cobroId,
  cuotaId,
  onVolver,
  onVerPagos,
}: Props) {
  const router = useRouter();
  const envio = useEnvio('arrendador');
  const [borrador] = useState(() => new BorradorIdempotente());
  const [hoy] = useState(() => hoyBogota());

  const nombre = primerNombre(contrato.inquilino.nombre);
  const meses = periodosReportables(cuenta.periodos, contrato.estado);
  // Se escogen como si fueran un mes más, pero no son de ningún mes.
  const aparte = cobrosAparte(cuenta);
  const pedido = cobroPedido(aparte, { cobroId, cuotaId });
  const inicial = periodoInicial(cuenta.periodos, contrato.estado, [periodo]);
  // Lo que se debía de antes es más viejo que cualquier mes.
  const saldo = aparte.find((c) => c.concepto === 'SALDO_ANTERIOR');
  const primero =
    pedido?.clave ??
    (saldo && !periodo ? saldo.clave : inicial ? diaDePeriodo(inicial.periodo) : aparte[0]?.clave);

  const [que, setQue] = useState<string | null>(primero ?? null);
  const sugerido = (clave: string | null): number | null => {
    const cobro = aparte.find((c) => c.clave === clave);
    if (cobro) return cobro.pendiente;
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
    const titulo =
      !esDeUnMes(anotado) || !mesCuenta
        ? 'El pago quedó anotado'
        : mesCuenta.estado === 'PAGADO'
          ? `${Mes} quedó pagado`
          : `${Mes} tiene un abono`;
    const irAlRecibo = (extra: { enviar?: string }) =>
      router.replace({
        pathname: '/pago/[id]/recibo',
        params: { id: anotado.id, ...extra },
      } as unknown as Href);
    return (
      <ResultadoAccion
        dibujo="billetes"
        titulo={titulo}
        acciones={
          <>
            <Boton
              titulo="Enviarle el recibo"
              icono="compartir"
              onPress={() => irAlRecibo({ enviar: '1' })}
            />
            <Boton variante="secundario" titulo="Ver el recibo" onPress={() => irAlRecibo({})} />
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

  if ((meses.length === 0 && aparte.length === 0) || pedido === null) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo={`Un pago de ${nombre}`} onVolver={onVolver} />}>
        <EstadoVacio
          dibujo="medalla"
          titulo={pedido === null ? 'Eso ya no está por pagar' : `${nombre} no tiene meses por pagar`}
          detalle={
            pedido === null
              ? 'Mira cómo va su cuenta.'
              : 'Cuando llegue el próximo mes, aquí anotas lo que te pague.'
          }
          accion={{ titulo: 'Ver sus pagos', onPress: onVerPagos }}
        />
      </Pantalla>
    );
  }

  const cobro = aparte.find((c) => c.clave === que);
  const mes = meses.find((p) => diaDePeriodo(p.periodo) === que);
  const conAnio = new Set(meses.map((p) => p.periodo.slice(0, 4))).size > 1;
  const opcionesDeMes = [
    ...aparte.map((c) => ({ clave: c.clave, etiqueta: c.nombre, nombre: c.nombre })),
    ...meses.map((p) => {
      const nombreMes = mesDelPeriodo(p.periodo);
      const anio = p.periodo.slice(0, 4);
      return {
        clave: diaDePeriodo(p.periodo),
        etiqueta: conAnio ? `${nombreMes} ${anio}` : nombreMes,
        etiquetaAccesible: `${nombreMes} de ${anio}`,
        nombre: conMayuscula(conAnio ? `${nombreMes} de ${anio}` : nombreMes),
      };
    }),
  ];
  const aviso = mes ? avisoDeMonto(monto, mes) : null;
  const delMes = mes ? `de ${mesDelPeriodo(mes.periodo)}` : (cobro?.de ?? '');
  const fecha = fechaDeCuando(cuando, hoy, otroDia);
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
    // Lo que sobra no paga otra cosa: el servidor tampoco lo recibe.
    else if (cobro && monto > cobro.pendiente) {
      nuevos.monto = `Es más de lo que falta ${cobro.de}: ${centavosAPesosTexto(cobro.pendiente)}.`;
    }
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
      ...(cobro ? conceptoDe(cobro) : { periodo: que ?? undefined }),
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
      () =>
        anotarPago(
          contrato.id,
          confirmado ? { ...cuerpo, confirmar_duplicado: true } : cuerpo,
          clave,
        ),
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
            titulo={`¿Cuánto te dio ${nombre}?`}
            bajada={
              opcionesDeMes.length > 1
                ? contrato.unidad?.nombre
                : `${contrato.unidad?.nombre}, ${mes ? `el arriendo ${delMes}` : (cobro?.de ?? '').replace(/^de(l?) /, (_, l) => (l ? 'el ' : ''))}`
            }
            onVolver={onVolver}
          />
        }
        pie={
          <>
            {repetido ? null : (
              <ErrorDeEnvio envio={envio} rol="arrendador" contratoId={contrato.id} />
            )}
            <Boton
              testID="anotar"
              titulo="Anotar el pago"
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
        <CampoDinero
          grande
          etiqueta="¿Cuánto te dio?"
          valorCentavos={monto}
          onCambio={(valor) => {
            setMonto(valor);
            setMontoEscrito(true);
            limpiar('monto');
          }}
          error={errores.monto}
          ayuda={
            monto === sugerido(que)
              ? undefined
              : `Faltan ${centavosAPesosTexto(sugerido(que) ?? 0)} ${delMes}`
          }
        />
        {aviso ? (
          <Cuerpo>
            {aviso === 'parcial'
              ? 'Es menos de lo que falta: el mes queda pagado en parte.'
              : 'Es más de lo que falta. Lo que sobra no paga otros meses: cada mes se anota aparte.'}
          </Cuerpo>
        ) : null}
        <View>
          {opcionesDeMes.length > 1 ? (
            <RespuestaPuesta
              testID="respuesta-mes"
              pregunta="Es el pago de"
              respuesta={opcionesDeMes.find((o) => o.clave === que)?.nombre ?? null}
            >
              {(cerrar) => {
                const comun = {
                  testID: 'mes',
                  accessibilityLabel: 'Es el pago de',
                  opciones: opcionesDeMes,
                };
                const elegir = (clave: string) => {
                  cambiarMes(clave);
                  cerrar();
                };
                return opcionesDeMes.length <= 3 ? (
                  <BarraOpciones {...comun} rol="radio" activa={que} onCambiar={elegir} />
                ) : (
                  <Opciones {...comun} elegida={que} onElegir={elegir} />
                );
              }}
            </RespuestaPuesta>
          ) : null}
          <CampoCuando
            pregunta="Te lo dio"
            cuando={cuando}
            onCuando={(c) => {
              setCuando(c);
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
          {/* Nadie ha dicho cómo: queda abierta. */}
          <RespuestaPuesta
            testID="respuesta-medio"
            pregunta="Te pagó"
            respuesta={MEDIOS.find((m) => m.clave === medio)?.etiqueta ?? null}
          >
            {(cerrar) => (
              <>
                <BarraOpciones
                  testID="medio"
                  rol="radio"
                  accessibilityLabel="Cómo te pagó"
                  opciones={MEDIOS}
                  activa={medio}
                  onCambiar={(m) => {
                    setMedio(m);
                    limpiar('medio');
                    cerrar();
                  }}
                />
                <PieCampo error={errores.medio} />
              </>
            )}
          </RespuestaPuesta>
          {efectivo ? (
            <>
              <Persona
                testID="entrego"
                pregunta="Te lo entregó"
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
                pregunta="Lo recibió"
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
        </View>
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
            deshabilitado={enviando}
            onPress={onCerrar}
          />
          <Boton
            variante="secundario"
            titulo="Sí, es otro pago"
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
      <ErrorConReintento
        que="el pago que ya hay"
        error={error}
        onReintentar={() => void refetch()}
      />
    );
  }
  return (
    <View testID="el-que-ya-hay">
      <Seccion>{`${centavosAPesosTexto(pago.monto_centavos)} ${deLoQueCubre(pago)}`}</Seccion>
      <Apoyo>{`Pagado el ${formatearFechaLarga(pago.fecha_reportada)}`}</Apoyo>
    </View>
  );
}
