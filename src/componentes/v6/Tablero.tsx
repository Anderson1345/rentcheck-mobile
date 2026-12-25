// El tablero del mes (v6, pantallas 156 y 159): una casilla por cosa, con su dibujo, el valor y el estado
// escrito. El color acompaña a la palabra, nunca la reemplaza.
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { tipografiaV6, v6 } from '../../tema';
import { Dibujo } from './Dibujo';
import type { NombreDibujo } from './dibujos';
import { Icono } from './Icono';
import type { NombreIconoV6 } from './trazos';
import { useEspacioJusto } from './useEspacioJusto';

const c = v6.colores;

/** `gris`: ni debe ni pagó (no le toca, nadie ha subido el recibo). */
export type TonoCasilla = 'verde' | 'rojo' | 'azul' | 'gris';

const ASPECTO: Record<TonoCasilla, { fondo: string; borde: string; texto: string; icono?: NombreIconoV6 }> = {
  verde: { fondo: c.menta, borde: c.menta, texto: c.verde, icono: 'visto' },
  rojo: { fondo: c.rojoSuave, borde: c.rojo, texto: c.rojo, icono: 'cerrar' },
  azul: { fondo: c.azulSuave, borde: c.azulSuave, texto: c.azul, icono: 'reloj' },
  gris: { fondo: c.relleno, borde: c.relleno, texto: c.apoyo },
};

export interface CasillaTablero {
  clave: string;
  dibujo: NombreDibujo;
  nombre: string;
  /** Ya con formato, o una frase corta («Va en el arriendo»). */
  valor?: string | null;
  estado: string;
  tono: TonoCasilla;
  onPress?: () => void;
}

export function Tablero({ casillas }: { casillas: readonly CasillaTablero[] }) {
  const justo = useEspacioJusto();
  return (
    <View testID="tablero" style={estilos.tablero}>
      {casillas.map((x) => {
        const a = ASPECTO[x.tono];
        const etiqueta = [x.nombre, x.valor, x.estado].filter(Boolean).join(', ');
        const contenido = (
          <>
            <Dibujo nombre={x.dibujo} tamano={58} style={estilos.dibujo} />
            <Text style={estilos.nombre}>{x.nombre}</Text>
            {x.valor ? <Text style={estilos.valor}>{x.valor}</Text> : null}
            <View style={estilos.estado}>
              {a.icono ? <Icono nombre={a.icono} tamano={18} color={a.texto} /> : null}
              <Text style={[estilos.textoEstado, { color: a.texto }]}>{x.estado}</Text>
            </View>
          </>
        );
        const forma = [
          estilos.casilla,
          { flexBasis: justo ? ('100%' as const) : ('46%' as const) },
          { backgroundColor: a.fondo, borderColor: a.borde },
        ];
        return x.onPress ? (
          <Pressable
            key={x.clave}
            testID={`casilla-${x.clave}`}
            accessibilityRole="button"
            accessibilityLabel={etiqueta}
            onPress={x.onPress}
            style={({ pressed }) => [forma, pressed && estilos.presionada]}
          >
            {contenido}
          </Pressable>
        ) : (
          <View
            key={x.clave}
            testID={`casilla-${x.clave}`}
            accessible
            accessibilityLabel={etiqueta}
            style={forma}
          >
            {contenido}
          </View>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  tablero: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  casilla: { flexGrow: 1, borderWidth: 2.5, borderRadius: 24, padding: 14, paddingTop: 10 },
  presionada: { opacity: 0.6 },
  dibujo: { alignSelf: 'flex-end' },
  nombre: { ...tipografiaV6.fila, fontSize: 18, lineHeight: 23, color: c.tinta },
  valor: { ...tipografiaV6.bajada, fontVariant: ['tabular-nums'], color: c.tinta },
  estado: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 5 },
  textoEstado: { ...tipografiaV6.etiqueta, flexShrink: 1, fontSize: 16, lineHeight: 21 },
});
