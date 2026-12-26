// Lo que se pagó en efectivo, sin comprobante obligatorio y sin IA: el valor, grande, y lo demás ya respondido. No cuenta
// como pagado hasta que quien arrienda lo confirme.
import { useState } from 'react';
import { View } from 'react-native';

import type { PeriodoCuenta } from '../../../api/contratos';
import { ErrorApi } from '../../../api/cliente';
import type { ContratoInquilinoResumen } from '../../../api/inquilino';
import { type PagoCreado, reportarPago } from '../../../api/pagos';
import { useEnvio } from '../../../consultas/useEnvio';
import {
  AVISO_MAYOR,
  AVISO_PARCIAL,
  avisoDeMonto,
  diaDePeriodo,
  montoSugerido,
} from '../../../pagos/reglas';
import { BorradorIdempotente } from '../../../utilidades/borradorIdempotente';
import type { Comprobante } from '../../../utilidades/comprobante';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga, hoyBogota } from '../../../utilidades/fechas';
import { ErrorDeEnvio } from '../ErrorDeEnvio';
import { CampoDinero } from '../../CampoDinero';
import { SelectorComprobante } from '../../pagos/SelectorComprobante';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import {
  CampoCuando,
  type Cuando,
  fechaDeCuando,
  Persona,
  type Quien,
} from '../pagos/CamposDePago';
import { Grupo, Pantalla } from '../Pantalla';
import { RespuestaPuesta } from '../RespuestaPuesta';
import { Cuerpo } from '../Textos';
import { ComprobanteElegido } from './ComprobanteElegido';
import { EfectivoPorConfirmar } from './EfectivoPorConfirmar';
import { nombreDelMes, nombreOArrendador } from './formato';
import { MesesParaEscoger } from './PasoMes';

const FALTA_FOTO =
  'Por ahora hace falta una foto para enviarlo, por ejemplo del recibo de papel. Ponla y envíalo otra vez.';

interface Props {
  contrato: ContratoInquilinoResumen;
  periodos: readonly PeriodoCuenta[];
  inicial: PeriodoCuenta;
  /** Primer nombre de quien arrienda, si el detalle lo trae. */
  arrendador: string | null;
  telefono: string | null | undefined;
  onVolver: () => void;
  onInicio: () => void;
}

interface Errores {
  monto?: string;
  fecha?: string;
  quien?: string;
}

export function ReportarEfectivo({
  contrato,
  periodos,
  inicial,
  arrendador,
  telefono,
  onVolver,
  onInicio,
}: Props) {
  const envio = useEnvio('inquilino');
  const [borrador] = useState(() => new BorradorIdempotente());
  const [hoy] = useState(() => hoyBogota());
  const [elegido, setElegido] = useState(inicial);
  // Si ya no se puede pagar (se pagó mientras tanto), sigue siendo ese: nunca se pasa solo a otro mes.
  const periodo = periodos.find((p) => p.periodo === elegido.periodo) ?? elegido;
  const [monto, setMonto] = useState<number | null>(montoSugerido(inicial));
  const [montoEscrito, setMontoEscrito] = useState(false);
  const [cuando, setCuando] = useState<Cuando>('HOY');
  const [otroDia, setOtroDia] = useState(hoy);
  const [quien, setQuien] = useState<Quien>('SI');
  const [otra, setOtra] = useState('');
  const [foto, setFoto] = useState<Comprobante | null>(null);
  const [errores, setErrores] = useState<Errores>({});
  const [enviado, setEnviado] = useState<PagoCreado | null>(null);

  if (enviado) {
    return (
      <EfectivoPorConfirmar
        pago={enviado}
        nombre={arrendador}
        telefono={telefono}
        onVolver={onInicio}
      />
    );
  }

  const mes = nombreDelMes(periodo.periodo).toLowerCase();
  const minimo = diaDePeriodo(contrato.fecha_inicio);
  const fecha = fechaDeCuando(cuando, hoy, otroDia);
  const aviso = avisoDeMonto(monto, periodo);
  const limpiar = (campo: keyof Errores) => {
    setErrores((e) => ({ ...e, [campo]: undefined }));
    envio.setError(null);
  };

  function enviar() {
    const nuevos: Errores = {};
    if (monto === null || monto < 1) nuevos.monto = 'Escribe cuánto le diste.';
    if (fecha > hoy || fecha < minimo) {
      nuevos.fecha = `Escoge un día entre el ${formatearFechaLarga(minimo)} y hoy.`;
    }
    const recibidoPor = quien === 'OTRA' ? otra.trim() : undefined;
    if (recibidoPor === '') nuevos.quien = 'Escribe a quién se la diste.';
    setErrores(nuevos);
    if (monto === null || Object.keys(nuevos).length > 0) return;
    const dia = diaDePeriodo(periodo.periodo);
    // La clave es del contenido: reintentar no lo anota dos veces.
    const claveIdempotencia = borrador.claveParaEnvio(
      [contrato.id, dia, monto, fecha, recibidoPor],
      foto?.uri,
    );
    void envio.enviar(
      () =>
        reportarPago({
          contratoId: contrato.id,
          periodo: dia,
          montoCentavos: monto,
          fechaReportada: fecha,
          comprobante: foto,
          medio: 'EFECTIVO',
          recibidoPor,
          claveIdempotencia,
        }),
      {
        alExito: (pago) => {
          borrador.reiniciar();
          setEnviado(pago);
        },
        atender: (falla) => {
          // Un servidor que todavía no conoce el efectivo pide el comprobante siempre.
          if (foto === null && falla instanceof ErrorApi && falla.status === 400) {
            if (/comprobante es obligatorio/i.test(falla.mensaje)) {
              envio.setError(FALTA_FOTO);
              return true;
            }
          }
          return false;
        },
      },
    );
  }

  return (
    <Pantalla
      testID="reportar-efectivo"
      cabecera={
        <CabeceraTitulo
          titulo={`¿Cuánto le diste a ${nombreOArrendador(arrendador)}?`}
          bajada={periodos.length > 1 ? 'En efectivo' : `El arriendo de ${mes}`}
          onVolver={onVolver}
        />
      }
      pie={
        <>
          <ErrorDeEnvio envio={envio} rol="inquilino" contratoId={contrato.id} />
          <Boton
            testID="enviar-efectivo"
            titulo={`Enviar a ${nombreOArrendador(arrendador)}`}
            cargando={envio.enviando}
            tituloCargando="Enviando…"
            onPress={enviar}
          />
        </>
      }
    >
      <CampoDinero
        grande
        etiqueta="¿Cuánto le diste?"
        valorCentavos={monto}
        onCambio={(valor) => {
          setMonto(valor);
          setMontoEscrito(true);
          limpiar('monto');
        }}
        error={errores.monto}
        ayuda={
          monto === montoSugerido(periodo)
            ? undefined
            : `De ${mes} faltan ${centavosAPesosTexto(montoSugerido(periodo))}`
        }
      />
      {aviso ? <Cuerpo>{aviso === 'parcial' ? AVISO_PARCIAL : AVISO_MAYOR}</Cuerpo> : null}
      <View>
        {periodos.length > 1 ? (
          <RespuestaPuesta
            testID="respuesta-mes"
            pregunta="Es el pago de"
            respuesta={nombreDelMes(periodo.periodo)}
          >
            {(cerrar) => (
              <MesesParaEscoger
                periodos={periodos}
                elegido={periodo.periodo}
                onElegir={(clave) => {
                  const nuevo = periodos.find((p) => p.periodo === clave);
                  if (nuevo) setElegido(nuevo);
                  if (nuevo && !montoEscrito) setMonto(montoSugerido(nuevo));
                  limpiar('monto');
                  cerrar();
                }}
              />
            )}
          </RespuestaPuesta>
        ) : null}
        <CampoCuando
          pregunta="Se lo diste"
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
        <RespuestaPuesta
          testID="respuesta-papel"
          pregunta="Recibo de papel"
          respuesta={foto ? 'Sí, con foto' : 'No me dio'}
          conListo
          abierta={envio.error === FALTA_FOTO}
        >
          {() =>
            foto ? (
              <Grupo>
                <ComprobanteElegido comprobante={foto} leyendo={false} />
                <Enlace
                  titulo={foto.type === 'application/pdf' ? 'Quitar el archivo' : 'Quitar la foto'}
                  deshabilitado={envio.enviando}
                  onPress={() => setFoto(null)}
                />
              </Grupo>
            ) : (
              <SelectorComprobante
                valor={foto}
                onCambio={(archivo) => {
                  setFoto(archivo);
                  envio.setError(null);
                }}
                deshabilitado={envio.enviando}
              />
            )
          }
        </RespuestaPuesta>
      </View>
    </Pantalla>
  );
}
