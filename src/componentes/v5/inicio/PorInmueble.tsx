import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { Inmueble } from '../../../api/inmuebles';
import type { PanelArrendador } from '../../../api/panel';
import { ingresosPorInmueble } from '../../../inicio/ingresos';
import type { MesIngreso } from '../../../panel/ingresos';
import { escalarBarras } from '../../../panel/presentacion';
import { fuentes, v5 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { BotonTexto } from '../BotonTexto';
import { Ceja } from '../Ceja';
import { Cifra } from '../Cifra';
import { Titular } from '../Titular';
import { FotoLugar } from './FotoLugar';

/** Inmuebles que se ven antes de «Ver todos». */
const VISIBLES = 5;

interface Props {
  anio: number;
  meses: readonly MesIngreso[];
  porInmueble: PanelArrendador['por_inmueble'];
  inmuebles: readonly Inmueble[] | undefined;
  renovarInmuebles: () => void;
}

/** Los ingresos por inmueble del rango visible o del año del panel. */
export function PorInmueble({ anio, meses, porInmueble, inmuebles, renovarInmuebles }: Props) {
  const [todos, setTodos] = useState(false);
  if (porInmueble.length === 0) return null;
  const { titulo, filas } = ingresosPorInmueble(anio, meses, porInmueble);
  const fracciones = escalarBarras(filas.map((f) => f.centavos));
  const visibles = todos ? filas : filas.slice(0, VISIBLES);
  return (
    <View testID="por-inmueble" style={estilos.seccion}>
      <Titular nivel="seccion">Por inmueble</Titular>
      <Ceja>{titulo}</Ceja>
      {visibles.map(({ inmueble, centavos }, i) => (
        <View key={inmueble.inmueble_id} testID="fila-inmueble" style={estilos.fila}>
          <FotoLugar
            uri={inmuebles?.find((x) => x.id === inmueble.inmueble_id)?.foto_portada_url ?? null}
            renovar={renovarInmuebles}
            style={estilos.foto}
          />
          <View style={estilos.textos}>
            <Text numberOfLines={2} style={estilos.direccion}>
              {inmueble.direccion}
            </Text>
            <View style={estilos.pista}>
              <View style={[estilos.relleno, { width: `${Math.round(fracciones[i] * 100)}%` }]} />
            </View>
          </View>
          <Cifra tamano={14} fuerte>
            {centavosAPesosTexto(centavos)}
          </Cifra>
        </View>
      ))}
      {!todos && porInmueble.length > VISIBLES ? (
        <BotonTexto titulo="Ver todos" onPress={() => setTodos(true)} />
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  seccion: { marginTop: 28 },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: v5.colores.divisor,
  },
  foto: { width: 48, height: 48, borderRadius: 12 },
  textos: { flex: 1, minWidth: 0, gap: 8 },
  direccion: { fontFamily: fuentes.extranegrita, fontSize: 15, color: v5.colores.tinta },
  pista: {
    height: 6,
    borderRadius: 3,
    backgroundColor: v5.colores.segmentoFondo,
    overflow: 'hidden',
  },
  relleno: { height: '100%', borderRadius: 3, backgroundColor: v5.colores.tinta },
});
