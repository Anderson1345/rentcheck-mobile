// Las dos hojas de «Revisar»: confirmar que se aprueba (siempre, diciendo qué va a pasar) y contestar que no llegó, con
// uno de 4 motivos y un mensaje de hasta 200 caracteres, obligatorio con «Otro motivo». Solo muestran y recogen: el
// envío, la recuperación tras «sin respuesta» y los mensajes los maneja quien las usa.
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { MotivoRechazoPago } from '../../../api/pagos';
import {
  MAXIMO_MENSAJE_RECHAZO,
  MOTIVOS_RECHAZO,
  MOTIVOS_RECHAZO_EFECTIVO,
} from '../../../pagos/reglas';
import { tipografiaV6 } from '../../../tema';
import { Aviso } from '../../Aviso';
import { CampoTexto } from '../../CampoTexto';
import { HojaInferior } from '../HojaInferior';
import { Boton } from '../Boton';
import { OpcionConCirculo } from '../Opciones';
import { Apoyo, Cuerpo, Seccion } from '../Textos';

interface HojaAprobarProps {
  visible: boolean;
  /** «Apto 102 queda con diciembre pagado y Andrés recibe su recibo por $1.300.000.» */
  resumen: string;
  titulo?: string;
  boton?: string;
  /** Lo que respondió el servidor, si no se pudo. */
  mensajes?: ReactNode;
  enviando: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
}

export function HojaAprobar({
  visible,
  resumen,
  titulo = '¿Aprobar el pago?',
  boton = 'Sí, aprobar',
  mensajes,
  enviando,
  onConfirmar,
  onCancelar,
}: HojaAprobarProps) {
  return (
    <HojaInferior
      visible={visible}
      onCerrar={onCancelar}
      accessibilityLabel={
        titulo === '¿Aprobar el pago?' ? 'Confirmar la aprobación del pago' : titulo
      }
      testID="hoja-aprobar"
    >
      <View style={estilos.hoja}>
        <Seccion style={tipografiaV6.titulo}>{titulo}</Seccion>
        <Cuerpo>{resumen}</Cuerpo>
        {mensajes}
        <Boton
          testID="confirmar-aprobar"
          titulo={boton}
          icono="visto"
          tituloCargando={boton === 'Sí, aprobar' ? 'Aprobando…' : 'Guardando…'}
          cargando={enviando}
          onPress={onConfirmar}
        />
        <Boton
          variante="secundario"
          titulo="Cancelar"
          icono="cerrar"
          deshabilitado={enviando}
          onPress={onCancelar}
        />
      </View>
    </HojaInferior>
  );
}

interface HojaRechazarProps {
  visible: boolean;
  /** Primer nombre de quien recibe la respuesta. */
  nombre: string;
  /** Un pago en efectivo tiene otros motivos y otra explicación. */
  efectivo?: boolean;
  motivo: MotivoRechazoPago | null;
  onMotivo: (motivo: MotivoRechazoPago) => void;
  mensaje: string;
  onMensaje: (texto: string) => void;
  /** El error de validación («Elige el motivo del rechazo.»). */
  error: string | null;
  enviando: boolean;
  /** Los mensajes de la acción (no se aplicó, «Verificar»…). */
  mensajes: ReactNode;
  onConfirmar: () => void;
  onCancelar: () => void;
}

export function HojaRechazar({
  visible,
  nombre,
  efectivo = false,
  motivo,
  onMotivo,
  mensaje,
  onMensaje,
  error,
  enviando,
  mensajes,
  onConfirmar,
  onCancelar,
}: HojaRechazarProps) {
  return (
    <HojaInferior
      visible={visible}
      onCerrar={onCancelar}
      accessibilityLabel="Contestar qué pasó con el pago"
      testID="hoja-rechazar"
    >
      <View style={estilos.hoja}>
        <Seccion style={tipografiaV6.titulo}>¿Qué pasó con el pago?</Seccion>
        <Cuerpo>
          {motivo === 'EFECTIVO_NO_RECIBIDO'
            ? `Le decimos a ${nombre} que no coincide. Quedan las dos versiones y el pago no cuenta mientras lo aclaran.`
            : `${nombre} verá tu respuesta y podrá enviar otro ${efectivo ? 'pago' : 'comprobante'}.`}
        </Cuerpo>
        <View accessibilityRole="radiogroup">
          {(efectivo ? MOTIVOS_RECHAZO_EFECTIVO : MOTIVOS_RECHAZO).map((m) => (
            <OpcionConCirculo
              key={m.valor}
              titulo={m.etiqueta}
              elegida={m.valor === motivo}
              onElegir={() => onMotivo(m.valor)}
            />
          ))}
        </View>
        <CampoTexto
          etiqueta={`Mensaje para ${nombre}`}
          valor={mensaje}
          onCambio={onMensaje}
          ayuda={motivo === 'OTRO' ? 'Con «Otro motivo» es obligatorio.' : 'Es opcional.'}
          keyboardType="default"
          autoCapitalize="sentences"
          maxLength={MAXIMO_MENSAJE_RECHAZO}
          multiline
        />
        <Apoyo>{`${mensaje.length} de ${MAXIMO_MENSAJE_RECHAZO} letras`}</Apoyo>
        {error ? <Aviso mensaje={error} /> : null}
        {mensajes}
        <Boton
          variante="rojo"
          titulo="Enviar respuesta"
          tituloCargando="Enviando…"
          cargando={enviando}
          testID="confirmar-rechazo"
          onPress={onConfirmar}
        />
        <Boton
          variante="secundario"
          titulo="Cancelar"
          icono="cerrar"
          deshabilitado={enviando}
          onPress={onCancelar}
        />
      </View>
    </HojaInferior>
  );
}

const estilos = StyleSheet.create({ hoja: { gap: 14 } });
