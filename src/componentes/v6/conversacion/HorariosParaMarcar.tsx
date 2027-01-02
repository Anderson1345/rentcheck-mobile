import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { horaDe } from '../../../conversacion/horas';
import { tipografiaV6, v6 } from '../../../tema';
import { cabenLasPalabras } from '../cabenEnBarra';

interface Props {
  horarios: readonly string[];
  marcados: readonly string[];
  /** Ya hay otra visita a esa hora: se puede marcar, pero se dice. */
  ocupados: ReadonlySet<string>;
  /** Ya no se alcanza. */
  pasados: (horario: string) => boolean;
  onAlternar: (horario: string) => void;
  /** «Sábado 26 de diciembre». */
  dia: string;
}

/** Las horas de un día, de a dos. Las mismas opciones sueltas de siempre (OpcionesVarias), con lo que choca. */
export function HorariosParaMarcar({ horarios, marcados, ocupados, pasados, onAlternar, dia }: Props) {
  const { width, fontScale } = useWindowDimensions();
  const deADos = cabenLasPalabras(['10:00', 'a. m.'], (width - v6.medidas.margen * 2 - 8) / 2 - 12, fontScale);
  return (
    <View accessibilityLabel={dia} style={estilos.caja}>
      {horarios.map((horario) => {
        const marcado = marcados.includes(horario);
        const ocupado = ocupados.has(horario);
        const apagado = pasados(horario) && !marcado;
        const color = marcado ? { color: v6.colores.sobreTinta } : null;
        return (
          <Pressable
            key={horario}
            testID={`horario-${horario}`}
            accessibilityRole="checkbox"
            accessibilityLabel={`${dia}, ${horaDe(horario)}${ocupado ? '. Ya tienes otra visita' : ''}`}
            accessibilityState={{ checked: marcado, disabled: apagado }}
            disabled={apagado}
            onPress={() => onAlternar(horario)}
            style={[estilos.opcion, { flexBasis: deADos ? '45%' : '100%' }, marcado && estilos.marcado, apagado && estilos.apagado]}
          >
            <Text style={[estilos.hora, color]}>{horaDe(horario)}</Text>
            {ocupado ? <Text style={[estilos.choca, color]}>Tienes otra</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  opcion: {
    flexGrow: 1,
    minHeight: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    paddingVertical: 8,
    backgroundColor: v6.colores.relleno,
  },
  marcado: { backgroundColor: v6.colores.tinta },
  apagado: { opacity: 0.45 },
  hora: { ...tipografiaV6.etiqueta, textAlign: 'center', color: v6.colores.tinta },
  choca: { ...tipografiaV6.chica, textAlign: 'center', color: v6.colores.apoyo },
});
