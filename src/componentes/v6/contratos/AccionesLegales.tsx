// Las acciones con efecto legal que pueden hacer las dos partes: dar el aviso de no renovación y pedir o
// confirmar la terminación (v6, pantallas 48 a 50). El formulario, lo que va a pasar y el texto obligatorio son
// los mismos para los dos roles; cada pantalla pone su acción (useAccionContrato con su fuente) y qué se envía.
import type { Href } from 'expo-router';
import { type ReactNode, useMemo, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import type { ContratoDetalle, ResumenTerminacionContrato } from '../../../api/contratos';
import {
  ADVERTENCIA_TERMINACION,
  textoConfirmarTerminacion,
} from '../../../contratos/acciones';
import { mesYAnio } from '../../../contratos/presentacion';
import type { FaseAccion } from '../../../contratos/useAccionContrato';
import { primerNombre } from '../../../pagos/presentacion';
import { v6 } from '../../../tema';
import { formatearFechaLarga, hoyBogota } from '../../../utilidades/fechas';
import { CampoTexto } from '../../CampoTexto';
import { MensajeAccion } from '../../contratos/AccionesContrato';
import { SelectorFecha } from '../../contratos/SelectorFecha';
import { useVolver } from '../../navegacion/useVolver';
import { Boton } from '../Boton';
import { CabeceraMomento } from '../Cabeceras';
import type { NombreDibujo } from '../dibujos';
import { AvisoV6, Pasos, type PasoV6 } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../Textos';
import { PieDecision } from './PieDecision';

const MAXIMO_MOTIVO = 1000;

/** El contrato de una decisión: el del arrendador o el del portal del inquilino. */
export interface PropsDecision {
  contrato: Pick<ContratoDetalle, 'fecha_fin' | 'estado_pago'> & {
    unidad: { nombre?: string };
    inquilino?: { nombre: string; telefono?: string };
  };
  /** El nombre de la unidad, si no viene en el contrato (portal del inquilino). */
  unidad?: string;
  /** La otra parte; por defecto, el inquilino. */
  persona?: string;
  /** A dónde lleva «Volver» si no hay pantalla anterior. */
  respaldo?: Href;
}

/** Lo que estas pantallas necesitan de useAccionContrato. */
export interface AccionLegal {
  fase: FaseAccion;
  error: string | null;
  recargable: boolean;
  verificar: () => unknown;
  recargar: () => unknown;
}

const ocupada = (accion: AccionLegal) =>
  accion.fase === 'enviando' || accion.fase === 'verificando';

function Marco({
  titulo,
  bajada,
  dibujo,
  respaldo = '/contratos-arrendador',
  accion,
  pie,
  children,
}: {
  titulo: string;
  bajada?: string;
  dibujo: NombreDibujo;
  respaldo?: Href;
  accion: AccionLegal;
  pie: ReactNode;
  children: ReactNode;
}) {
  const volver = useVolver(respaldo);
  return (
    <Pantalla
      cabecera={
        <CabeceraMomento
          tema="durazno"
          titulo={titulo}
          bajada={bajada}
          dibujo={dibujo}
          onVolver={volver}
        />
      }
      // Sin saber si se aplicó no se vuelve a enviar: primero «Verificar».
      pie={accion.fase === 'incierto' ? undefined : pie}
    >
      {children}
      {/* Vacío no cuenta para el espacio entre grupos: MensajeAccion decide si hay algo que decir. */}
      <MensajeAccion
        fase={accion.fase}
        error={accion.error}
        onVerificar={() => void accion.verificar()}
        recargable={accion.recargable}
        onRecargar={() => void accion.recargar()}
      />
    </Pantalla>
  );
}

/** El texto que la ley obliga a mostrar, tal cual. */
function TextoObligatorio({ children }: { children: string }) {
  return <AvisoV6 testID="texto-obligatorio" dibujo="alerta" tono="ambar" texto={children} />;
}

/** El motivo es dato del contrato: solo vive en la pantalla, nunca se registra. */
function CampoMotivo({
  etiqueta,
  valor,
  onCambio,
  error,
  ayuda,
}: {
  etiqueta: string;
  valor: string;
  onCambio: (texto: string) => void;
  error?: string;
  ayuda?: string;
}) {
  return (
    <View style={estilos.campo}>
      <CampoTexto
        etiqueta={etiqueta}
        valor={valor}
        onCambio={onCambio}
        error={error}
        placeholder={ayuda}
        keyboardType="default"
        autoCapitalize="sentences"
        maxLength={MAXIMO_MOTIVO}
        multiline
      />
      <Apoyo>{`${valor.length} / ${MAXIMO_MOTIVO}`}</Apoyo>
    </View>
  );
}

const dondeEs = ({ contrato, unidad = contrato.unidad.nombre, persona }: PropsDecision) => {
  const quien = persona ?? contrato.inquilino?.nombre;
  return {
    unidad,
    /** El portal del inquilino no trae `inquilino`: quien decide es la persona que vive ahí. */
    soyInquilino: contrato.inquilino === undefined,
    quien: quien ? primerNombre(quien) : null,
    contratoDe: [quien ? `Contrato con ${primerNombre(quien)}` : null, unidad]
      .filter(Boolean)
      .join(', '),
  };
};

/** Aviso de no renovación, con motivo opcional. */
export function DarAviso({
  accion,
  onEnviar,
  ...datos
}: PropsDecision & { accion: AccionLegal; onEnviar: (motivo: string) => void }) {
  const [motivo, setMotivo] = useState('');
  const [marcada, setMarcada] = useState(false);
  const fin = datos.contrato.fecha_fin;
  const { quien, soyInquilino } = dondeEs(datos);
  return (
    <Marco
      titulo={soyInquilino ? 'Avisar que no renuevas' : 'Avisar que no se renueva'}
      bajada={`${soyInquilino ? 'Te vas' : 'Termina'} el ${formatearFechaLarga(fin)}`}
      dibujo="calendario_x"
      respaldo={datos.respaldo}
      accion={accion}
      pie={
        <PieDecision
          titulo="Dar el aviso"
          detalle="Queda con fecha de hoy"
          variante="rojo"
          marcada={marcada}
          onMarcar={setMarcada}
          enviando={ocupada(accion)}
          onConfirmar={() => {
            if (marcada) onEnviar(motivo);
          }}
        />
      }
    >
      <Grupo>
        <Seccion>Qué va a pasar</Seccion>
        <Pasos
          pasos={[
            { dibujo: 'campana', cuando: 'Hoy', que: `${quien ?? 'La otra parte'} recibe el aviso` },
            { dibujo: 'casa', cuando: `Hasta ${mesYAnio(fin)}`, que: 'Todo sigue igual' },
            soyInquilino
              ? { dibujo: 'llave', cuando: 'Ese día', que: 'Entregas y el contrato se acaba' }
              : { dibujo: 'bandera', cuando: 'Ese día', que: 'El contrato se acaba' },
          ]}
        />
        <Cuerpo>Al llegar la fecha de fin, el contrato vencerá y no se prorrogará.</Cuerpo>
      </Grupo>
      <CampoMotivo etiqueta="Motivo (opcional)" valor={motivo} onCambio={setMotivo} />
      <TextoObligatorio>
        Sin aviso, el contrato se prorroga automáticamente por el mismo término.
      </TextoObligatorio>
    </Marco>
  );
}

/** Terminación por mutuo acuerdo: es una SOLICITUD, la otra parte la confirma. */
export function SolicitarTerminacion({
  accion,
  onEnviar,
  ...datos
}: PropsDecision & {
  accion: AccionLegal;
  /** El motivo ya recortado y la fecha elegida ("2026-10-31"). */
  onEnviar: (motivo: string, fecha: string) => void;
}) {
  const hoy = useMemo(() => hoyBogota(), []);
  const [motivo, setMotivo] = useState('');
  const [fecha, setFecha] = useState(hoy);
  const [errorMotivo, setErrorMotivo] = useState<string | null>(null);
  const [marcada, setMarcada] = useState(false);
  const { quien, contratoDe, soyInquilino } = dondeEs(datos);

  function enviar() {
    if (!marcada) return;
    const texto = motivo.trim();
    if (texto === '') {
      setErrorMotivo('Escribe el motivo de la terminación.');
      return;
    }
    setErrorMotivo(null);
    onEnviar(texto, fecha);
  }

  return (
    <Marco
      titulo={soyInquilino ? 'Pedir irte antes' : 'Terminar antes de tiempo'}
      bajada={contratoDe}
      dibujo="caja"
      respaldo={datos.respaldo}
      accion={accion}
      pie={
        <PieDecision
          titulo="Enviar solicitud"
          detalle={`${quien ?? 'La otra parte'} debe aceptarla`}
          variante="rojo"
          marcada={marcada}
          onMarcar={setMarcada}
          enviando={ocupada(accion)}
          onConfirmar={enviar}
        />
      }
    >
      <Grupo>
        <Seccion>Qué va a pasar</Seccion>
        <Pasos
          pasos={[
            {
              dibujo: 'sobre',
              cuando: 'Primero',
              que: `${quien ?? 'La otra parte'} recibe tu solicitud`,
            },
            { dibujo: 'contrato', cuando: 'Después', que: 'Debe aceptarla' },
            {
              dibujo: 'llave',
              cuando: 'Al final',
              que: `El contrato termina el ${formatearFechaLarga(fecha)}`,
            },
          ]}
        />
        <Apoyo>{`Hoy va hasta el ${formatearFechaLarga(datos.contrato.fecha_fin)}.`}</Apoyo>
      </Grupo>
      <SelectorFecha
        etiqueta={soyInquilino ? '¿Qué día entregarías?' : 'Fecha en que termina'}
        valor={fecha}
        hoy={hoy}
        onCambio={(nueva) => {
          // Cambió lo que se acepta: hay que volver a marcar.
          setMarcada(false);
          setFecha(nueva);
        }}
      />
      <CampoMotivo
        etiqueta="Motivo"
        ayuda="Cuéntale por qué."
        valor={motivo}
        onCambio={setMotivo}
        error={errorMotivo ?? undefined}
      />
      <TextoObligatorio>{ADVERTENCIA_TERMINACION}</TextoObligatorio>
    </Marco>
  );
}

/** Confirmar la terminación que pidió la otra parte: es irreversible. */
export function ConfirmarTerminacion({
  terminacion: t,
  accion,
  onConfirmar,
  ...datos
}: PropsDecision & {
  terminacion: ResumenTerminacionContrato | undefined;
  accion: AccionLegal;
  onConfirmar: () => void;
}) {
  const volver = useVolver(datos.respaldo ?? '/contratos-arrendador');
  const [marcada, setMarcada] = useState(false);
  const { quien, unidad } = dondeEs(datos);
  const nombre = quien ?? 'La otra parte';
  const pideInquilino = t?.solicitada_por === 'INQUILINO';
  const telefono = datos.contrato.inquilino?.telefono?.replace(/[\s().-]/g, '');
  const fecha = t?.fecha_efectiva ? formatearFechaLarga(t.fecha_efectiva) : null;
  const siAceptas: PasoV6[] = [
    ...(fecha
      ? [{ dibujo: 'llave', cuando: 'Fecha de entrega', que: `El ${fecha}` } as const]
      : []),
    { dibujo: 'bandera', cuando: 'Ese día', que: 'El contrato se acaba' },
    ...(datos.contrato.estado_pago === 'EN_MORA'
      ? [{ dibujo: 'monedas', cuando: 'Lo que se debe', que: 'Sigue pendiente' } as const]
      : []),
  ];
  // Cambió mientras se miraba: la retiró, o ya se aceptó desde otro celular. No queda nada que aceptar.
  if (t && t.estado !== 'SOLICITADA' && accion.fase === 'inactivo') {
    return (
      <Pantalla
        cabecera={
          <CabeceraMomento
            tema="durazno"
            titulo={t.estado === 'NINGUNA' ? `${nombre} retiró la solicitud` : 'Ya estaba aceptada'}
            bajada={
              t.estado === 'NINGUNA'
                ? 'El contrato sigue igual'
                : fecha
                  ? `El contrato termina el ${fecha}`
                  : unidad
            }
            dibujo="caja"
            onVolver={volver}
          />
        }
        pie={<Boton titulo="Volver al contrato" onPress={volver} />}
      >
        {null}
      </Pantalla>
    );
  }
  return (
    <Marco
      titulo={`${nombre} quiere ${pideInquilino ? 'irse' : 'terminar'} antes`}
      bajada={[
        unidad,
        `el contrato va hasta ${mesYAnio(datos.contrato.fecha_fin)}`,
      ]
        .filter(Boolean)
        .join(', ')}
      dibujo="caja"
      respaldo={datos.respaldo}
      accion={accion}
      pie={
        <>
          <PieDecision
            titulo="Aceptar"
            detalle={fecha ? `Termina el ${fecha}` : 'Termina el contrato'}
            marcada={marcada}
            onMarcar={setMarcada}
            enviando={ocupada(accion)}
            onConfirmar={() => {
              if (marcada) onConfirmar();
            }}
          />
          <View style={estilos.dos}>
            {telefono ? (
              <Boton
                compacto
                variante="secundario"
                titulo="Llamar"
                icono="telefono"
                accessibilityLabel={`Llamar a ${nombre}`}
                onPress={() => void Linking.openURL(`tel:${telefono}`).catch(() => undefined)}
                style={estilos.mitad}
              />
            ) : null}
            <Boton
              compacto
              variante="secundario"
              titulo="Ahora no"
              onPress={volver}
              style={estilos.mitad}
            />
          </View>
        </>
      }
    >
      {t?.motivo ? (
        <Grupo>
          <Seccion>{`${nombre} dice`}</Seccion>
          <View style={estilos.globo}>
            <Cuerpo>{t.motivo}</Cuerpo>
          </View>
        </Grupo>
      ) : null}
      <Grupo>
        <Seccion>Si aceptas</Seccion>
        <Pasos pasos={siAceptas} />
        <Cuerpo testID="irreversible">{textoConfirmarTerminacion(t?.fecha_efectiva)}</Cuerpo>
      </Grupo>
      <TextoObligatorio>{ADVERTENCIA_TERMINACION}</TextoObligatorio>
    </Marco>
  );
}

/** «El contrato termina el 31 de enero de 2027.», con la fecha que da el servidor. */
export function textoConfirmada(
  ...fuentes: ({ terminacion_anticipada?: ResumenTerminacionContrato } | null | undefined)[]
): string {
  const fecha = fuentes.find((f) => f?.terminacion_anticipada)?.terminacion_anticipada
    ?.fecha_efectiva;
  return fecha
    ? `El contrato termina el ${formatearFechaLarga(fecha)}.`
    : 'La terminación quedó confirmada.';
}

const estilos = StyleSheet.create({
  campo: { gap: 6 },
  dos: { flexDirection: 'row', gap: 8 },
  mitad: { flex: 1 },
  globo: {
    alignSelf: 'flex-start',
    padding: 16,
    borderRadius: 22,
    borderBottomLeftRadius: 6,
    backgroundColor: v6.colores.relleno,
  },
});
