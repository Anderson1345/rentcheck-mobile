import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { horaEnPalabras, instanteDe } from '../../../conversacion/horas';
import { porQueNoSePuede, rangoDeDias } from '../../../conversacion/horarios';
import { fuentes, v6 } from '../../../tema';
import { estilosCampo, EtiquetaCampo, PieCampo } from '../../CampoTexto';
import { SelectorFecha } from '../../contratos/SelectorFecha';
import { Boton } from '../Boton';
import { Icono } from '../Icono';
import { Grupo } from '../Pantalla';

const dos = (n: number) => String(n).padStart(2, '0');
/** El reloj del teléfono solo sirve para escoger: las 10:00 que se tocan son las 10:00 de Bogotá, esté donde esté el teléfono. */
const horaElegida = (fecha: Date) => `${dos(fecha.getHours())}:${dos(fecha.getMinutes())}`;
function paraElSelector(hora: string): Date {
  const [h, m] = hora.split(':').map(Number);
  return new Date(2026, 0, 15, h, m, 0);
}
const QUE_PASA = {
  pronto: 'Escoge una hora que sea por lo menos dentro de una hora.',
  lejos: 'Escoge una hora dentro de los próximos 30 días.',
} as const;

/** Un día y una hora que no están entre los sugeridos. */
export function OtroHorario({ ahora, onAgregar }: { ahora: number; onAgregar: (instante: string) => void }) {
  const { desde, hasta } = rangoDeDias(ahora);
  const [dia, setDia] = useState('');
  const [hora, setHora] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const visible = hora ? horaEnPalabras(hora) : 'Elegir hora';
  const agregar = () => {
    if (dia === '' || hora === '') return setError('Escoge el día y la hora.');
    const instante = instanteDe(dia, hora);
    const porque = porQueNoSePuede(instante, Date.now());
    if (porque) return setError(QUE_PASA[porque]);
    onAgregar(instante);
  };
  return (
    <Grupo testID="otro-horario">
      <SelectorFecha
        etiqueta="Qué día"
        valor={dia}
        hoy={desde}
        minimo={desde}
        maximo={hasta}
        onCambio={(d) => {
          setError(null);
          setDia(d);
        }}
      />
      <View style={estilosCampo.contenedor}>
        <EtiquetaCampo>A qué hora</EtiquetaCampo>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="A qué hora"
          accessibilityValue={{ text: visible }}
          onPress={() => setAbierto(true)}
          style={[estilosCampo.caja, estilos.caja]}
        >
          <Text style={estilos.valor}>{visible}</Text>
          <Icono nombre="reloj" />
        </Pressable>
        <PieCampo error={error ?? undefined} />
        {abierto ? (
          <DateTimePicker
            testID="selector-hora"
            value={paraElSelector(hora || '10:00')}
            mode="time"
            minuteInterval={5}
            onChange={(evento: DateTimePickerEvent, fecha?: Date) => {
              setAbierto(false);
              if (evento.type !== 'set' || !fecha) return;
              setError(null);
              setHora(horaElegida(fecha));
            }}
          />
        ) : null}
      </View>
      <Boton testID="agregar-horario" variante="secundario" titulo="Agregar este horario" onPress={agregar} />
    </Grupo>
  );
}

const estilos = StyleSheet.create({
  caja: { justifyContent: 'space-between', paddingVertical: 8 },
  valor: { flex: 1, fontFamily: fuentes.media, fontSize: 17, color: v6.colores.tinta },
});
