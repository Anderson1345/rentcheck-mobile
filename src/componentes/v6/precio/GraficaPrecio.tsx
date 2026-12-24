import { StyleSheet, Text, View } from 'react-native';

import type { PrecioSugerido } from '../../../api/precioSugerido';
import { escalaDelPrecio } from '../../../precio/presentacion';
import { tipografiaV6, v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';

const c = v6.colores;
const LADO = 24;

interface Props {
  precio: PrecioSugerido;
  /** Solo los arriendos que escribió la persona: los propios no llegan uno por uno. */
  parecidosCentavos: readonly number[];
}

/**
 * Dónde queda el precio: la banda de lo usual, el sugerido, los parecidos y el tope. Las cifras van completas en la
 * leyenda, no sobre la vía: así ninguna se monta sobre otra. No se anima.
 */
export function GraficaPrecio({ precio, parecidosCentavos }: Props) {
  const escala = escalaDelPrecio(precio, parecidosCentavos);
  if (!escala || !precio.rango || precio.sugerido_centavos === null) return null;
  const tope = precio.tope_legal.tope_centavos;
  const usual = `De ${centavosAPesosTexto(precio.rango.minimo_centavos)} a ${centavosAPesosTexto(precio.rango.maximo_centavos)}`;
  const cuantos = parecidosCentavos.length;
  const parecidos = cuantos === 1 ? 'El que escribiste' : `Los ${cuantos} que escribiste`;
  const resumen = [
    `Sugerido ${centavosAPesosTexto(precio.sugerido_centavos)}`,
    `lo usual: ${usual.toLowerCase()}`,
    cuantos > 0
      ? `parecidos: ${parecidosCentavos.map((v) => centavosAPesosTexto(v)).join(', ')}`
      : null,
    tope !== null ? `tope legal ${centavosAPesosTexto(tope)}` : null,
  ]
    .filter(Boolean)
    .join('; ');
  const lado = escala.sugerido < 18 ? 'flex-start' : escala.sugerido > 82 ? 'flex-end' : 'center';
  return (
    <View testID="grafica-precio" accessible accessibilityRole="image" accessibilityLabel={resumen}>
      <View style={estilos.alto}>
        <View
          style={[
            estilos.nombre,
            { alignItems: lado },
            lado === 'center' && { left: `${escala.sugerido - 50}%`, right: `${50 - escala.sugerido}%` },
          ]}
        >
          <Text style={estilos.textoNombre}>Sugerido</Text>
        </View>
        <View style={estilos.via}>
          <View
            testID="banda-usual"
            style={[
              estilos.banda,
              { left: `${escala.banda.desde}%`, right: `${100 - escala.banda.hasta}%` },
            ]}
          />
          {escala.tope !== null ? (
            <View testID="raya-tope" style={[estilos.tope, { left: `${escala.tope}%` }]} />
          ) : null}
          {escala.parecidos.map((x, i) => (
            <View key={i} testID="punto-parecido" style={[estilos.parecido, { left: `${x}%` }]} />
          ))}
          <View testID="punto-sugerido" style={[estilos.sugerido, { left: `${escala.sugerido}%` }]} />
        </View>
      </View>
      <View style={estilos.leyenda}>
        <Clave muestra={estilos.muestraBanda} nombre="Lo usual" valor={usual} />
        {cuantos > 0 ? (
          <Clave muestra={estilos.muestraPunto} nombre="Parecidos" valor={parecidos} />
        ) : null}
        {tope !== null ? (
          <Clave
            muestra={estilos.muestraTope}
            nombre="Tope legal"
            valor={`${centavosAPesosTexto(tope)}${escala.tope === null ? ', bastante más arriba' : ''}`}
          />
        ) : null}
      </View>
    </View>
  );
}

function Clave({ muestra, nombre, valor }: { muestra: object; nombre: string; valor: string }) {
  return (
    <View style={estilos.clave}>
      <View style={estilos.columna}>
        <View style={muestra} />
      </View>
      <Text style={estilos.textoClave}>
        <Text style={estilos.fuerte}>{nombre}: </Text>
        {valor}
      </Text>
    </View>
  );
}

const PUNTO = { width: 14, height: 14, borderRadius: 7, backgroundColor: c.dato } as const;

const estilos = StyleSheet.create({
  alto: { paddingTop: 34, paddingBottom: 10 },
  nombre: { position: 'absolute', top: 0, left: 0, right: 0 },
  textoNombre: { ...tipografiaV6.fila, color: c.tinta },
  via: { height: 30, borderRadius: 8, backgroundColor: c.relleno },
  banda: { position: 'absolute', top: 0, bottom: 0, borderRadius: 8, backgroundColor: c.datoSuave },
  parecido: {
    ...PUNTO,
    position: 'absolute',
    top: 6,
    width: 18,
    height: 18,
    borderRadius: 9,
    marginLeft: -9,
    borderWidth: 2,
    borderColor: c.fondo,
  },
  sugerido: {
    position: 'absolute',
    top: (30 - LADO - 6) / 2,
    marginLeft: -(LADO + 6) / 2,
    width: LADO + 6,
    height: LADO + 6,
    borderRadius: (LADO + 6) / 2,
    borderWidth: 4,
    borderColor: c.tinta,
    backgroundColor: c.ambar,
  },
  tope: {
    position: 'absolute',
    top: -8,
    bottom: -8,
    width: 0,
    borderLeftWidth: 2,
    borderStyle: 'dashed',
    borderColor: c.rojo,
  },
  leyenda: { marginTop: 10, gap: 4 },
  clave: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  columna: { width: 22, alignItems: 'center' },
  muestraBanda: { width: 22, height: 14, borderRadius: 4, backgroundColor: c.datoSuave },
  muestraPunto: PUNTO,
  muestraTope: { height: 18, borderLeftWidth: 2, borderStyle: 'dashed', borderColor: c.rojo },
  textoClave: { ...tipografiaV6.bajada, flex: 1, color: c.tinta },
  fuerte: { fontFamily: tipografiaV6.fila.fontFamily },
});
