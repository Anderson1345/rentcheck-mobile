// Un acuerdo de pago, el mismo para los dos roles: responder lo que propusieron, ver cómo va cuota por cuota, cambiarlo
// o terminarlo. Quien lo propuso nunca lo acepta (R26).
import { useRouter } from 'expo-router';
import { useState } from 'react';

import {
  aceptarAcuerdo,
  type Acuerdo,
  documentoDeAcuerdo,
  noAceptarAcuerdo,
  responderTerminar,
  retirarAcuerdo,
  terminarAcuerdo,
} from '../../../api/acuerdos';
import type { CuotaConEstado } from '../../../api/contratos';
import { esCodigo } from '../../../api/errores';
import {
  aCubre,
  acuerdoPropio,
  aEscritas,
  comoVaLaCuota,
  deQueEs,
  claveDeDeuda,
  elQueManda,
  escalones,
  loQueNoCubre,
  nombreDeDeuda,
  textoCuotas,
  textoEstado,
  valorDeCuotas,
} from '../../../acuerdos/textos';
import {
  useAcuerdos,
  useDocumentoDeAcuerdo,
  usePreviaDeAcuerdo,
} from '../../../consultas/acuerdos';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { useEnvio } from '../../../consultas/useEnvio';
import { rutaPagarAparte } from '../../../pagos/errorConDestino';
import { conMayuscula } from '../../../pagos/presentacion';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { diaDeNegocio, formatearFechaLarga, hoyBogota } from '../../../utilidades/fechas';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { useArchivoFirmado } from '../ArchivoFirmado';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraCifra, CabeceraTitulo } from '../Cabeceras';
import { PieDecision } from '../contratos/PieDecision';
import type { NombreDibujo } from '../dibujos';
import { ErrorConReintento } from '../ErrorConReintento';
import { ErrorDeEnvio } from '../ErrorDeEnvio';
import { EscaleraDeCuotas } from '../EscaleraDeCuotas';
import { EsperaRespuesta } from '../EsperaRespuesta';
import { EstadoVacio } from '../EstadoVacio';
import { Esqueleto } from '../Esqueleto';
import { HojaInferior } from '../HojaInferior';
import { diaYMes } from '../inquilino/formato';
import { AvisoV6, Fila } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { type Arriendo, rutaArriendo } from '../servicios/ConArriendo';
import { Apoyo, Cuerpo, Seccion } from '../Textos';
import { VerMas } from '../VerMas';
import { PorMes } from './PorMes';
import { rutaProponerAcuerdo } from './rutas';

const TITULO = 'Acuerdo de pago';

export function VerAcuerdo({ arriendo, acuerdoId }: { arriendo: Arriendo; acuerdoId?: string }) {
  const { rol, contratoId } = arriendo;
  const router = useRouter();
  const consulta = useAcuerdos(rol, contratoId);
  useRefrescarAlEnfocar(consulta);
  const volver = useVolver(rutaArriendo(arriendo, 'estado-cuenta'));
  const datos = consulta.data;
  const acuerdo =
    datos && ((acuerdoId && datos.acuerdos.find((a) => a.id === acuerdoId)) || elQueManda(datos));
  if (!acuerdo) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo={TITULO} onVolver={volver} />}>
        {datos !== undefined ? (
          <EstadoVacio
            dibujo="calendario"
            titulo="No hay un acuerdo de pago"
            detalle="Sirve para pagar en cuotas lo que ya se debe."
            accion={
              datos.se_puede_cubrir.length > 0
                ? {
                    titulo: 'Proponer uno',
                    onPress: () => router.push(rutaProponerAcuerdo(arriendo)),
                  }
                : undefined
            }
          />
        ) : consulta.isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento
            que="el acuerdo"
            error={consulta.error}
            onReintentar={() => void consulta.refetch()}
          />
        )}
      </Pantalla>
    );
  }
  const comun = { arriendo, acuerdo, onVolver: volver };
  if (acuerdo.estado === 'PROPUESTO') {
    return acuerdoPropio(acuerdo, rol) ? <Mio {...comun} /> : <Responder {...comun} />;
  }
  return acuerdo.estado === 'VIGENTE' ? (
    <Vigente {...comun} aparte={loQueNoCubre(datos, acuerdo)} />
  ) : (
    <Cerrado {...comun} />
  );
}

interface Props {
  arriendo: Arriendo;
  acuerdo: Acuerdo;
  onVolver: () => void;
}

const desdeCuando = (a: Acuerdo) =>
  `${textoCuotas(a.cuotas.length)}, desde el ${diaYMes(a.cuotas[0]?.vence ?? a.propuesto_en)}`;

/** Cuánto es, de qué, y si reemplaza a otro. */
function QueCubre({ acuerdo }: { acuerdo: Acuerdo }) {
  return (
    <AvisoV6
      testID="que-cubre"
      dibujo="monedas"
      titulo={`Son ${centavosAPesosTexto(acuerdo.total_centavos)} en total`}
      texto={`${deQueEs(acuerdo.cubiertos)}. Sin intereses.`}
    />
  );
}

/** Cuánto saldría cada mes. Si no se puede saber, no se dice. */
function CadaMes({ arriendo, acuerdo }: Omit<Props, 'onVolver'>) {
  const previa = usePreviaDeAcuerdo(arriendo.rol, arriendo.contratoId, {
    cubre: acuerdo.cubiertos.map(aCubre),
    cuotas: aEscritas(acuerdo.cuotas),
  }).data;
  return previa ? (
    <PorMes meses={previa.por_mes} verbo={arriendo.rol === 'inquilino' ? 'Pagarías' : 'Pagaría'} />
  ) : null;
}

function Mio({ arriendo, acuerdo, onVolver }: Props) {
  const router = useRouter();
  const { rol, contratoId, otra } = arriendo;
  const envio = useEnvio(rol);
  const { valor, salvo } = valorDeCuotas(acuerdo.cuotas);
  return (
    <Pantalla
      cabecera={
        <CabeceraCifra
          frase={
            rol === 'arrendador' ? `Le propusiste a ${otra} cuotas de` : 'Propusiste cuotas de'
          }
          cifra={centavosAPesosTexto(valor)}
          explicacion={[desdeCuando(acuerdo), salvo].filter(Boolean).join('. ')}
          onVolver={onVolver}
        />
      }
    >
      <EsperaRespuesta
        testID="acuerdo-propuesto"
        dibujo="calendario"
        mio
        otra={otra}
        que="Nada cambia mientras tanto"
        onRetirar={() =>
          void envio.enviar(() => retirarAcuerdo(rol, contratoId, acuerdo.id), {
            alExito: onVolver,
          })
        }
        retirando={envio.enviando}
        error={envio.error}
      />
      <EscaleraDeCuotas cuotas={escalones(acuerdo.cuotas)} />
      <QueCubre acuerdo={acuerdo} />
      <LasCuotas arriendo={arriendo} acuerdo={acuerdo} propuesta />
      <Enlace
        testID="cambiar-propuesta"
        titulo="Cambiar la propuesta"
        onPress={() => router.push(rutaProponerAcuerdo(arriendo, acuerdo.id))}
      />
    </Pantalla>
  );
}

function Responder({ arriendo, acuerdo, onVolver }: Props) {
  const router = useRouter();
  const { rol, contratoId, otra } = arriendo;
  const envio = useEnvio(rol);
  const [entiendo, setEntiendo] = useState(false);
  /** Lo que se está enviando es un «no»: solo ese botón dice que va. */
  const [digoNo, setDigoNo] = useState(false);
  /** La cuenta ya no es la de la propuesta, o la primera cuota se pasó: hay que proponer otra. */
  const [vieja, setVieja] = useState<'DEUDA' | 'FECHA' | null>(null);
  const { valor, salvo } = valorDeCuotas(acuerdo.cuotas);
  const otroPlazo = () => router.push(rutaProponerAcuerdo(arriendo, acuerdo.id));
  const aceptar = () => {
    setDigoNo(false);
    void envio.enviar(() => aceptarAcuerdo(rol, contratoId, acuerdo.id), {
      atender: (falla) => {
        if (esCodigo(falla, 'DEUDA_CAMBIO')) setVieja('DEUDA');
        else if (esCodigo(falla, 'PRIMERA_CUOTA_VENCIDA')) setVieja('FECHA');
        else return false;
        return true;
      },
    });
  };
  return (
    <Pantalla
      testID="responder-acuerdo"
      cabecera={
        <CabeceraCifra
          frase={
            rol === 'inquilino'
              ? `${conMayuscula(otra)} te propone cuotas de`
              : `${conMayuscula(otra)} propone pagar cuotas de`
          }
          cifra={centavosAPesosTexto(valor)}
          explicacion={[desdeCuando(acuerdo), salvo].filter(Boolean).join('. ')}
          onVolver={onVolver}
        />
      }
      pie={
        vieja ? (
          <Boton
            testID="proponer-de-nuevo"
            titulo="Proponer con la cuenta de hoy"
            onPress={otroPlazo}
          />
        ) : (
          <>
            <ErrorDeEnvio envio={envio} rol={rol} contratoId={contratoId} />
            <PieDecision
              marcada={entiendo}
              onMarcar={setEntiendo}
              titulo="Aceptar"
              enviando={envio.enviando && !digoNo}
              bloqueado={envio.enviando && digoNo}
              onConfirmar={aceptar}
            />
            <Boton
              testID="otro-plazo"
              variante="secundario"
              titulo="Pedir otro plazo"
              deshabilitado={envio.enviando}
              onPress={otroPlazo}
            />
            <Boton
              testID="no-acepto"
              variante="secundario"
              titulo="No aceptar"
              cargando={envio.enviando && digoNo}
              tituloCargando="Enviando…"
              deshabilitado={envio.enviando && !digoNo}
              onPress={() => {
                setDigoNo(true);
                void envio.enviar(() => noAceptarAcuerdo(rol, contratoId, acuerdo.id), {
                  alExito: onVolver,
                });
              }}
            />
          </>
        )
      }
    >
      {vieja ? (
        <AvisoV6
          testID="acuerdo-viejo"
          tono="ambar"
          dibujo="monedas"
          titulo={
            vieja === 'DEUDA'
              ? 'La cuenta cambió desde que lo propusieron'
              : 'La primera cuota ya se pasó de fecha'
          }
          texto="Este ya no se puede aceptar. Propón otro: sale lleno con lo que se debe hoy."
        />
      ) : null}
      <EscaleraDeCuotas cuotas={escalones(acuerdo.cuotas)} />
      <QueCubre acuerdo={acuerdo} />
      {vieja ? null : <CadaMes arriendo={arriendo} acuerdo={acuerdo} />}
      <LasCuotas arriendo={arriendo} acuerdo={acuerdo} propuesta />
      <AvisoV6
        dibujo="reloj"
        titulo="Si se vence una cuota"
        texto="Lo que cubre el acuerdo vuelve a contar como atrasado hasta que se ponga al día."
      />
      {acuerdo.anterior_id ? <Apoyo>Si se acepta, reemplaza el acuerdo de antes.</Apoyo> : null}
    </Pantalla>
  );
}

function Vigente({
  arriendo,
  acuerdo,
  aparte,
  onVolver,
}: Props & { aparte: ReturnType<typeof loQueNoCubre> }) {
  const router = useRouter();
  const { rol, contratoId, otra } = arriendo;
  const envio = useEnvio(rol);
  const [entiendo, setEntiendo] = useState(false);
  /** Lo que se está enviando es un «no»: solo ese botón dice que va. */
  const [digoNo, setDigoNo] = useState(false);
  const [terminando, setTerminando] = useState(false);
  const pagadas = acuerdo.cuotas.filter((c) => c.estado === 'PAGADO').length;
  const toca = acuerdo.cuotas.find((c) => c.id === acuerdo.cuota_que_toca) ?? null;
  const pedido = acuerdo.terminar_pedido_por;
  const loPediYo = pedido !== null && (pedido === 'ARRENDADOR') === (rol === 'arrendador');
  const arrendador = rol === 'arrendador';
  const deUna = arrendador && acuerdo.con_cuota_vencida;
  const sePuedeTerminar = pedido === null || (loPediYo && deUna);
  const pagar = toca && toca.estado !== 'EN_REVISION' ? toca : null;
  return (
    <Pantalla
      testID="acuerdo-vigente"
      cabecera={
        <CabeceraCifra
          frase={arrendador ? `A ${otra} le faltan` : 'Te faltan'}
          cifra={centavosAPesosTexto(acuerdo.pendiente_centavos)}
          explicacion={`${arrendador ? 'Pagó' : 'Pagaste'} ${pagadas} de ${textoCuotas(acuerdo.cuotas.length)}`}
          onVolver={onVolver}
        />
      }
      pie={
        pedido !== null && !loPediYo ? (
          <>
            <ErrorDeEnvio envio={envio} rol={rol} contratoId={contratoId} />
            <PieDecision
              marcada={entiendo}
              onMarcar={setEntiendo}
              titulo="Aceptar terminarlo"
              enviando={envio.enviando && !digoNo}
              bloqueado={envio.enviando && digoNo}
              onConfirmar={() => {
                setDigoNo(false);
                void envio.enviar(() => responderTerminar(rol, contratoId, acuerdo.id, 'ACEPTO'));
              }}
            />
            <Boton
              testID="seguir-con-el-acuerdo"
              variante="secundario"
              titulo="Seguir con el acuerdo"
              cargando={envio.enviando && digoNo}
              tituloCargando="Enviando…"
              deshabilitado={envio.enviando && !digoNo}
              onPress={() => {
                setDigoNo(true);
                void envio.enviar(() => responderTerminar(rol, contratoId, acuerdo.id, 'NO_ACEPTO'));
              }}
            />
          </>
        ) : pagar ? (
          <Boton
            testID="pagar-cuota"
            titulo={`${arrendador ? 'Anotar' : 'Pagar'} la cuota ${pagar.numero}`}
            onPress={() => router.push(rutaPagarAparte(rol, contratoId, { cuotaId: pagar.id }))}
          />
        ) : undefined
      }
    >
      <AvisoSinConexion hayDatos />
      {pedido !== null ? (
        loPediYo ? (
          <EsperaRespuesta
            testID="terminar-pedido"
            dibujo="calendario_x"
            mio
            otra={otra}
            que="Terminar el acuerdo. Mientras tanto sigue igual"
          />
        ) : (
          <AvisoV6
            testID="terminar-por-responder"
            dibujo="calendario_x"
            titulo={`${conMayuscula(otra)} quiere terminar el acuerdo`}
            texto={EFECTO_DE_TERMINAR}
          />
        )
      ) : null}
      {acuerdo.con_cuota_vencida ? (
        <AvisoV6
          testID="cuota-vencida"
          tono="rojo"
          dibujo="calendario_x"
          titulo="Hay una cuota vencida"
          texto={
            arrendador
              ? 'Lo que cubre el acuerdo cuenta otra vez como atrasado. Puedes esperar, cambiarlo o terminarlo.'
              : 'Lo que cubre el acuerdo cuenta otra vez como atrasado hasta que la pagues.'
          }
        />
      ) : null}
      {aparte.map(({ deuda, falta }) => (
        <AvisoV6
          key={claveDeDeuda(deuda)}
          testID="no-lo-cubre"
          tono="rojo"
          dibujo="alerta"
          titulo={`${nombreDeDeuda(deuda)}: faltan ${centavosAPesosTexto(falta)} que el acuerdo no cubre`}
          texto="Para pagarlos también en cuotas, hay que cambiar el acuerdo."
        />
      ))}
      <EscaleraDeCuotas cuotas={escalones(acuerdo.cuotas)} />
      <LasCuotas arriendo={arriendo} acuerdo={acuerdo} />
      <QueCubre acuerdo={acuerdo} />
      {acuerdo.con_cuota_vencida ? null : (
        <AvisoV6
          dibujo="reloj"
          titulo={arrendador ? 'Si no paga una cuota' : 'Si se vence una cuota'}
          texto={
            arrendador
              ? 'Te avisamos y decides: esperar, cambiar el acuerdo o terminarlo.'
              : 'Lo que cubre el acuerdo vuelve a contar como atrasado hasta que te pongas al día.'
          }
        />
      )}
      <Documento arriendo={arriendo} acuerdo={acuerdo} />
      <Enlace
        testID="cambiar-acuerdo"
        titulo="Cambiar el acuerdo"
        onPress={() => router.push(rutaProponerAcuerdo(arriendo, acuerdo.id))}
      />
      {/* Quien arrienda y ya lo pidió no tiene que esperar si después se vence una cuota. */}
      {sePuedeTerminar ? (
        <Enlace
          testID="terminar-acuerdo"
          titulo="Terminar el acuerdo"
          onPress={() => setTerminando(true)}
        />
      ) : null}
      <HojaInferior
        visible={terminando && sePuedeTerminar}
        onCerrar={() => {
          if (!envio.enviando) setTerminando(false);
        }}
        accessibilityLabel="Terminar el acuerdo"
        testID="hoja-terminar"
      >
        <Grupo>
          <Seccion>¿Terminar el acuerdo?</Seccion>
          <Cuerpo>{EFECTO_DE_TERMINAR}</Cuerpo>
          <Cuerpo>
            {deUna
              ? 'Como hay una cuota vencida, se termina de una vez.'
              : `${conMayuscula(otra)} tiene que aceptarlo. Mientras tanto sigue igual.`}
          </Cuerpo>
          <ErrorDeEnvio envio={envio} rol={rol} contratoId={contratoId} />
          <Boton
            testID="confirmar-terminar"
            titulo={deUna ? 'Terminarlo' : `Pedírselo a ${otra}`}
            cargando={envio.enviando}
            tituloCargando="Enviando…"
            onPress={() =>
              void envio.enviar(() => terminarAcuerdo(rol, contratoId, acuerdo.id), {
                alExito: () => setTerminando(false),
              })
            }
          />
          <Boton
            variante="secundario"
            titulo="Seguir con el acuerdo"
            deshabilitado={envio.enviando}
            onPress={() => setTerminando(false)}
          />
        </Grupo>
      </HojaInferior>
    </Pantalla>
  );
}

const EFECTO_DE_TERMINAR =
  'Lo que falta vuelve a deberse en sus meses, con su fecha de antes. Lo que ya se pagó queda pagado.';

function Cerrado({ arriendo, acuerdo, onVolver }: Props) {
  // Una propuesta que no se aceptó nunca cubrió nada.
  const empezo = acuerdo.aceptado_en !== null;
  return (
    <Pantalla
      cabecera={
        <CabeceraTitulo
          titulo={textoEstado(acuerdo)}
          bajada={`${empezo ? 'Acuerdo' : 'Una propuesta'} de ${centavosAPesosTexto(acuerdo.total_centavos)}${
            acuerdo.cerrado_en
              ? `, ${empezo ? 'hasta' : 'cerrada'} el ${formatearFechaLarga(acuerdo.cerrado_en)}`
              : ''
          }`}
          onVolver={onVolver}
        />
      }
    >
      <EscaleraDeCuotas
        cuotas={escalones(
          // Lo que no se pagó ya no está vencido ni por pagar por aquí: volvió a sus meses o pasó al otro.
          acuerdo.cuotas.map((c) =>
            c.estado === 'PAGADO'
              ? c
              : { numero: c.numero, valor_centavos: c.valor_centavos, vence: c.vence },
          ),
        )}
      />
      <QueCubre acuerdo={acuerdo} />
      {acuerdo.pagado_centavos > 0 ? (
        <Cuerpo>{`Se pagaron ${centavosAPesosTexto(acuerdo.pagado_centavos)}.`}</Cuerpo>
      ) : null}
      {empezo && (acuerdo.estado === 'TERMINADO' || acuerdo.estado === 'REEMPLAZADO') ? (
        <Cuerpo>
          {acuerdo.estado === 'TERMINADO'
            ? 'Lo que faltaba volvió a sus meses.'
            : 'Lo que faltaba pasó al otro acuerdo.'}
        </Cuerpo>
      ) : null}
      {empezo ? <Documento arriendo={arriendo} acuerdo={acuerdo} /> : null}
    </Pantalla>
  );
}

/** Con más que estas, las demás se abren aparte. */
const A_LA_VISTA = 3;
const DIBUJO: Record<CuotaConEstado['estado'], NombreDibujo> = {
  PAGADO: 'recibosolo',
  EN_REVISION: 'reloj',
  PENDIENTE: 'calendario',
  PARCIAL: 'calendario',
  VENCIDO: 'calendario_x',
};

function LasCuotas({
  arriendo,
  acuerdo,
  propuesta = false,
}: Omit<Props, 'onVolver'> & { propuesta?: boolean }) {
  const router = useRouter();
  const [hoy] = useState(() => hoyBogota());
  const { rol, contratoId } = arriendo;
  const conAnio = new Set(acuerdo.cuotas.map((c) => c.vence.slice(0, 4))).size > 1;
  const fila = (c: CuotaConEstado) => {
    const toca = !propuesta && c.id === acuerdo.cuota_que_toca && c.estado !== 'EN_REVISION';
    const { texto, tono } = propuesta
      ? {
          texto: `El ${conAnio ? formatearFechaLarga(diaDeNegocio(c.vence)) : diaYMes(c.vence)}`,
          tono: 'apoyo' as const,
        }
      : comoVaLaCuota(c, hoy);
    return (
      <Fila
        key={c.id}
        testID={`cuota-${c.numero}`}
        dibujo={propuesta ? 'calendario' : DIBUJO[c.estado]}
        titulo={`Cuota ${c.numero}`}
        valor={centavosAPesosTexto(c.valor_centavos)}
        detalle={texto}
        tono={tono}
        onPress={
          toca ? () => router.push(rutaPagarAparte(rol, contratoId, { cuotaId: c.id })) : undefined
        }
      />
    );
  };
  // La que toca y las que siguen a la vista; en una propuesta, las primeras.
  const desde = propuesta
    ? 0
    : Math.max(
        0,
        Math.min(
          acuerdo.cuotas.findIndex((c) => c.id === acuerdo.cuota_que_toca),
          acuerdo.cuotas.length - A_LA_VISTA,
        ),
      );
  const vista = acuerdo.cuotas.slice(desde, desde + A_LA_VISTA);
  const resto = acuerdo.cuotas.filter((c) => !vista.includes(c));
  return (
    <Grupo testID="las-cuotas">
      <Seccion>Las cuotas</Seccion>
      {vista.map(fila)}
      {resto.length > 0 ? (
        <VerMas testID="ver-cuotas" titulo={resto.length === 1 ? 'Ver la otra' : `Ver las otras ${resto.length}`}>
          {resto.map(fila)}
        </VerMas>
      ) : null}
    </Grupo>
  );
}

function Documento({ arriendo, acuerdo }: Omit<Props, 'onVolver'>) {
  const { rol, contratoId } = arriendo;
  const documento = useDocumentoDeAcuerdo(rol, contratoId, acuerdo.id).data;
  const { abrir, trabajando, vista } = useArchivoFirmado({
    descripcion: 'Documento del acuerdo',
    nombre: 'acuerdo-de-pago',
    obtenerFresco: async () => ({
      url: (await documentoDeAcuerdo(rol, contratoId, acuerdo.id)).url_firmada,
      tipo: 'PDF',
    }),
  });
  return (
    <>
      <Fila
        testID="documento-acuerdo"
        dibujo="contrato"
        titulo={trabajando ? 'Abriendo…' : 'El documento'}
        detalle={
          documento ? `Código ${documento.codigo_verificacion}` : 'En PDF, para guardar o enviar'
        }
        onPress={abrir}
      />
      {vista}
    </>
  );
}
