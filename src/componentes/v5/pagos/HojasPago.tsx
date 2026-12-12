// Las dos hojas inferiores de «Revisar comprobante»: la confirmación de aprobar (siempre, con el resumen de
// lo que se va a aprobar) y el rechazo con motivo (4 motivos como radios y un mensaje de hasta 200
// caracteres, obligatorio con «Otro»). Solo muestran y recogen: el envío, la recuperación tras «sin
// respuesta» y los mensajes los maneja quien las usa.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { MotivoRechazoPago } from '../../../api/pagos';
import { MAXIMO_MENSAJE_RECHAZO, MOTIVOS_RECHAZO } from '../../../pagos/reglas';
import { fuentes, v5 } from '../../../tema';
import { Aviso } from '../../Aviso';
import { CampoTexto } from '../../CampoTexto';
import { HojaInferior } from '../../v2/HojaInferior';
import { Boton } from '../Boton';
import { BotonTexto } from '../BotonTexto';
import { Cifra } from '../Cifra';
import { Titular } from '../Titular';

interface HojaAprobarProps {
  visible: boolean;
  /** «Aprobar $ 600.000 de Camilo Pardo para octubre». */
  resumen: string;
  /** «Al aprobar, el período queda Pagado.» (null si el servidor no mandó el período). */
  efecto: string | null;
  enviando: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
}

export function HojaAprobar({
  visible,
  resumen,
  efecto,
  enviando,
  onConfirmar,
  onCancelar,
}: HojaAprobarProps) {
  return (
    <HojaInferior
      visible={visible}
      onCerrar={onCancelar}
      accessibilityLabel="Confirmar la aprobación del pago"
      testID="hoja-aprobar"
    >
      <View style={estilos.hoja}>
        <Titular nivel="seccion">{resumen}</Titular>
        {efecto ? <Text style={estilos.nota}>{efecto}</Text> : null}
        <Boton
          titulo="Sí, aprobar"
          tituloCargando="Aprobando…"
          cargando={enviando}
          onPress={onConfirmar}
        />
        <BotonTexto titulo="Cancelar" deshabilitado={enviando} onPress={onCancelar} />
      </View>
    </HojaInferior>
  );
}

interface HojaRechazarProps {
  visible: boolean;
  motivo: MotivoRechazoPago | null;
  onMotivo: (motivo: MotivoRechazoPago) => void;
  mensaje: string;
  onMensaje: (texto: string) => void;
  /** El error de validación («Elige el motivo del rechazo.»). */
  error: string | null;
  enviando: boolean;
  /** Los mensajes de la acción de rechazar (no se aplicó, «Verificar»…). */
  mensajes: ReactNode;
  onConfirmar: () => void;
  onCancelar: () => void;
}

export function HojaRechazar({
  visible,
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
      accessibilityLabel="Rechazar comprobante"
      testID="hoja-rechazar"
    >
      <View style={estilos.hoja}>
        <Titular nivel="seccion">¿Por qué lo rechazas?</Titular>
        <View accessibilityRole="radiogroup" style={estilos.radios}>
          {MOTIVOS_RECHAZO.map((m) => {
            const marcado = m.valor === motivo;
            return (
              <Pressable
                key={m.valor}
                accessibilityRole="radio"
                accessibilityLabel={m.etiqueta}
                accessibilityState={{ checked: marcado }}
                onPress={() => onMotivo(m.valor)}
                style={estilos.radio}
              >
                <View style={[estilos.circulo, marcado && estilos.circuloMarcado]}>
                  {marcado ? <View style={estilos.punto} /> : null}
                </View>
                <Text style={estilos.textoRadio}>{m.etiqueta}</Text>
              </Pressable>
            );
          })}
        </View>
        <CampoTexto
          etiqueta="Mensaje"
          valor={mensaje}
          onCambio={onMensaje}
          ayuda={motivo === 'OTRO' ? 'Obligatorio con "Otro".' : 'Opcional.'}
          keyboardType="default"
          autoCapitalize="sentences"
          maxLength={MAXIMO_MENSAJE_RECHAZO}
          returnKeyType="done"
        />
        <Cifra tamano={13} color={v5.colores.textoTer}>
          {`${mensaje.length} / ${MAXIMO_MENSAJE_RECHAZO}`}
        </Cifra>
        {error ? <Aviso mensaje={error} /> : null}
        {mensajes}
        <Boton
          titulo="Rechazar comprobante"
          tituloCargando="Rechazando…"
          variante="ladrillo"
          cargando={enviando}
          testID="confirmar-rechazo"
          onPress={onConfirmar}
        />
        <BotonTexto titulo="Cancelar" deshabilitado={enviando} onPress={onCancelar} />
      </View>
    </HojaInferior>
  );
}

const estilos = StyleSheet.create({
  hoja: { gap: 12 },
  nota: { fontFamily: fuentes.regular, fontSize: 15, lineHeight: 22, color: v5.colores.texto },
  radios: { gap: 2 },
  radio: {
    minHeight: v5.medidas.areaTactil,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  circulo: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: v5.colores.campoBorde,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circuloMarcado: { borderColor: v5.colores.ladrillo },
  punto: { width: 10, height: 10, borderRadius: 5, backgroundColor: v5.colores.ladrillo },
  textoRadio: { fontFamily: fuentes.negrita, fontSize: 16, color: v5.colores.tinta, flexShrink: 1 },
});
