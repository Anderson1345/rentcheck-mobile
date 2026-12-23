import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fuentes, v5 } from '../../tema';
import { formatearFechaLarga } from '../../utilidades/fechas';
import { estilosCampo, EtiquetaCampo, PieCampo } from '../CampoTexto';
import { IconoV5 } from '../v5/iconos/IconoV5';

/** El valor de negocio es siempre "AAAA-MM-DD": se toman el año, mes y día que eligió la persona. */
export function textoDeFechaElegida(fecha: Date): string {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

/** Date local solo para abrir el selector (a mediodía, para que ninguna zona horaria cambie el día). */
function fechaParaSelector(texto: string, respaldo: string): Date {
  const [anio, mes, dia] = (/^\d{4}-\d{2}-\d{2}$/.test(texto) ? texto : respaldo)
    .split('-')
    .map(Number);
  return new Date(anio, mes - 1, dia, 12, 0, 0);
}

/** Campo de fecha: la caja de los demás campos, que abre el selector del sistema. */
export function SelectorFecha({
  etiqueta,
  valor,
  hoy,
  error,
  minimo,
  maximo,
  onCambio,
}: {
  etiqueta: string;
  valor: string;
  hoy: string;
  error?: string;
  /** Fecha mínima y máxima que admite el selector (AAAA-MM-DD). Sin ellas no hay tope. */
  minimo?: string;
  maximo?: string;
  onCambio: (fecha: string) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const alElegir = (evento: DateTimePickerEvent, fecha?: Date) => {
    setAbierto(false);
    if (evento.type === 'set' && fecha) onCambio(textoDeFechaElegida(fecha));
  };
  const visible = valor ? formatearFechaLarga(valor) : 'Elegir fecha';
  return (
    <View style={estilosCampo.contenedor}>
      <EtiquetaCampo>{etiqueta}</EtiquetaCampo>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={etiqueta}
        accessibilityValue={{ text: visible }}
        onPress={() => setAbierto(true)}
        style={[estilosCampo.caja, estilos.caja, error ? estilosCampo.conError : null]}
      >
        <Text style={estilos.valor}>{visible}</Text>
        <IconoV5 nombre="calendario" tamano={20} />
      </Pressable>
      <PieCampo error={error} />
      {abierto ? (
        <DateTimePicker
          value={fechaParaSelector(valor, hoy)}
          mode="date"
          onChange={alElegir}
          minimumDate={minimo ? fechaParaSelector(minimo, hoy) : undefined}
          maximumDate={maximo ? fechaParaSelector(maximo, hoy) : undefined}
        />
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { justifyContent: 'space-between', paddingVertical: 8 },
  valor: { flex: 1, fontFamily: fuentes.media, fontSize: 17, color: v5.colores.tinta },
});
