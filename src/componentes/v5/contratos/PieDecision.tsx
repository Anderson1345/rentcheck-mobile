import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fuentes, v5 } from '../../../tema';
import { Boton, type VarianteBoton } from '../Boton';

interface Props {
  marcada: boolean;
  onMarcar: (marcada: boolean) => void;
  titulo: string;
  variante: VarianteBoton;
  enviando: boolean;
  /** Además de la casilla, algo más impide enviar (p. ej. sin vista previa). */
  bloqueado?: boolean;
  onConfirmar: () => void;
}

/** La casilla de acuerdo pegada al botón de la acción: ambos siempre visibles, abajo. */
export function PieAcuerdo({
  marcada,
  onMarcar,
  titulo,
  variante,
  enviando,
  bloqueado = false,
  onConfirmar,
}: Props) {
  return (
    <View style={estilos.grupo}>
      <Pressable
        testID="casilla-entiendo"
        accessibilityRole="checkbox"
        accessibilityLabel="Entiendo lo que esto significa"
        accessibilityState={{ checked: marcada }}
        disabled={enviando}
        onPress={() => onMarcar(!marcada)}
        style={estilos.casilla}
      >
        <View style={[estilos.cuadro, marcada && estilos.cuadroMarcado]}>
          {marcada ? <Text style={estilos.marca}>✓</Text> : null}
        </View>
        <Text style={estilos.texto}>Entiendo lo que esto significa</Text>
      </Pressable>
      <Boton
        testID="boton-decision"
        titulo={titulo}
        tituloCargando="Enviando…"
        variante={variante}
        cargando={enviando}
        deshabilitado={!marcada || bloqueado}
        onPress={onConfirmar}
      />
    </View>
  );
}

/** El pie fijo de una pantalla de acción: respeta el área segura y va fuera del contenido que se desplaza. */
export function PieDecision(props: Props) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View testID="accion-fija" style={[estilos.pie, { paddingBottom: Math.max(bottom, 12) + 4 }]}>
      <PieAcuerdo {...props} />
    </View>
  );
}

const estilos = StyleSheet.create({
  pie: {
    paddingTop: 8,
    paddingHorizontal: 22,
    backgroundColor: v5.colores.crema,
    borderTopWidth: 1,
    borderTopColor: v5.colores.divisor,
  },
  grupo: { gap: 8 },
  casilla: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: v5.medidas.areaTactil,
  },
  cuadro: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: v5.colores.tinta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cuadroMarcado: { backgroundColor: v5.colores.tinta },
  marca: { fontFamily: fuentes.extranegrita, fontSize: 15, lineHeight: 18, color: v5.colores.crema },
  texto: { flex: 1, fontFamily: fuentes.negrita, fontSize: 15, color: v5.colores.tinta },
});
