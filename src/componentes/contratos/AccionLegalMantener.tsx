import { StyleSheet, View } from 'react-native';

import { useReinicioMantener } from '../../contratos/useReinicioMantener';
import type { FaseAccion } from '../../contratos/useAccionContrato';
import { v2 } from '../../tema';
import { MantenerParaConfirmar } from '../v2/MantenerParaConfirmar';
import { TextoV2 } from '../v2/TextoV2';

interface Props {
  /** Lo que se pierde o queda registrado: el texto legal que antes iba en la confirmación. */
  explicacion?: string;
  /** «Mantén para confirmar la terminación». */
  titulo: string;
  /** «Mantén presionado para confirmar la terminación». */
  accessibilityLabel: string;
  fase: FaseAccion;
  onConfirmar: () => void;
  /** Bloquea el gesto (p. ej. con un envío en curso o sin verificar). */
  deshabilitado?: boolean;
  /** Súbelo para devolver el botón al inicio (p. ej. si faltó un dato y no se envió nada). */
  reinicioExterno?: number;
  testID?: string;
}

/**
 * Acción con efecto legal (RD3-2): el texto de lo que va a pasar y el botón «mantener presionado» de 1,5 s.
 * Reemplaza al botón + alerta: la confirmación es el gesto deliberado. Si el servidor no aplica la acción,
 * el botón vuelve solo al inicio.
 */
export function AccionLegalMantener({
  explicacion,
  titulo,
  accessibilityLabel,
  fase,
  onConfirmar,
  deshabilitado = false,
  reinicioExterno = 0,
  testID,
}: Props) {
  const reinicio = useReinicioMantener(fase) + reinicioExterno;
  const bloqueado = deshabilitado || fase === 'enviando' || fase === 'verificando' || fase === 'incierto';
  return (
    <View style={estilos.grupo}>
      {explicacion ? (
        <TextoV2 variante="cuerpo" color={v2.colores.textoSec} style={estilos.texto}>
          {explicacion}
        </TextoV2>
      ) : null}
      <MantenerParaConfirmar
        titulo={titulo}
        accessibilityLabel={accessibilityLabel}
        onConfirmar={onConfirmar}
        deshabilitado={bloqueado}
        reinicio={reinicio}
        testID={testID}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 12 },
  texto: { fontSize: 14, lineHeight: 20 },
});
