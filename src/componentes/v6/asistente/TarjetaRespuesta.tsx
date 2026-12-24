import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { FilaPreparada, TarjetaPreparada } from '../../../asistente/respuesta';
import { textoDeTono, valorDeFila } from '../../../asistente/textos';
import { tipografiaV6, v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { Icono } from '../Icono';
import { ColumnasPorMes } from '../ingresos/GraficaMeses';
import { Fila } from '../Listas';
import { Apoyo, Monto, Seccion } from '../Textos';

type Destino = NonNullable<FilaPreparada['destino']>;

interface Props {
  tarjeta: TarjetaPreparada;
  onAbrir: (destino: Destino) => void;
}

/** Un valor más largo que esto (una explicación) va debajo del nombre, no al lado. */
const LARGO_VALOR_AL_LADO = 20;
const c = v6.colores;

/**
 * Los datos de una respuesta: cifras, barras por mes o una lista. Todo se pinta como llega; aquí no se suma ni se
 * compara nada, y ninguna cifra lleva dibujo al lado.
 */
export function TarjetaRespuesta({ tarjeta, onAbrir }: Props) {
  const { tipo, titulo, subtitulo, total, filas } = tarjeta;
  const parcial = total !== undefined && total > filas.length;
  const cuantas = parcial ? `Se muestran ${filas.length} de ${total}` : null;
  const enLista = tipo === 'LISTA' ? filas : tipo === 'CIFRAS' ? filas.slice(1) : [];

  return (
    <View testID="tarjeta-asistente" style={estilos.tarjeta}>
      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel={[titulo, subtitulo, cuantas ?? cuantosDatos(tarjeta)]
          .filter(Boolean)
          .join('. ')}
        style={estilos.encabezado}
      >
        <Seccion accessibilityRole="text">{titulo}</Seccion>
        {subtitulo ? <Apoyo>{subtitulo}</Apoyo> : null}
      </View>

      {tipo === 'BARRAS' ? <Barras tarjeta={tarjeta} /> : null}
      {tipo === 'CIFRAS' ? <CifraPrincipal fila={filas[0]} onAbrir={onAbrir} /> : null}
      {enLista.map((fila, i) => (
        <FilaDato key={i} fila={fila} onAbrir={onAbrir} />
      ))}

      {cuantas ? <Apoyo>{cuantas}</Apoyo> : null}
    </View>
  );
}

function cuantosDatos({ tipo, filas }: TarjetaPreparada): string {
  const n = filas.length;
  if (tipo === 'BARRAS') return n === 1 ? 'Gráfico de 1 mes' : `Gráfico de ${n} meses`;
  return n === 1 ? '1 dato' : `${n} datos`;
}

const etiquetaAccesible = (fila: FilaPreparada) =>
  [fila.etiqueta, fila.detalle, valorDeFila(fila), textoDeTono(fila)].filter(Boolean).join(', ');

/** La marca del tono: siempre con una palabra o un signo, nunca solo el color. Rojo solo si venció. */
function Tono({ fila }: { fila: FilaPreparada }) {
  if (fila.tono === 'BIEN') return <Icono nombre="visto" tamano={20} color={c.verde} />;
  const texto = textoDeTono(fila);
  if (!texto) return null;
  return <Text style={[estilos.tono, fila.tono === 'VENCIDO' && { color: c.rojo }]}>{texto}</Text>;
}

function FilaDato({ fila, onAbrir }: { fila: FilaPreparada; onAbrir: Props['onAbrir'] }) {
  const { destino } = fila;
  const valor = valorDeFila(fila);
  const largo = valor !== null && valor.length > LARGO_VALOR_AL_LADO;
  return (
    <Fila
      testID="fila-tarjeta"
      titulo={fila.etiqueta}
      detalle={fila.detalle}
      valor={valor !== null && !largo ? valor : undefined}
      tonoValor={fila.tono === 'VENCIDO' ? 'rojo' : undefined}
      accessibilityLabel={etiquetaAccesible(fila)}
      onPress={destino ? () => onAbrir(destino) : undefined}
    >
      {largo ? <Apoyo>{valor}</Apoyo> : null}
      <Tono fila={fila} />
    </Fila>
  );
}

function CifraPrincipal({ fila, onAbrir }: { fila: FilaPreparada; onAbrir: Props['onAbrir'] }) {
  const { destino } = fila;
  const contenido = (
    <>
      <View style={estilos.textos}>
        <Apoyo>{fila.etiqueta}</Apoyo>
        <Monto style={estilos.cifra} color={fila.tono === 'VENCIDO' ? c.rojo : c.tinta}>
          {valorDeFila(fila) ?? '—'}
        </Monto>
        {fila.detalle ? <Apoyo>{fila.detalle}</Apoyo> : null}
        <Tono fila={fila} />
      </View>
      {destino ? <Icono nombre="adelante" tamano={18} color={c.flecha} /> : null}
    </>
  );
  if (!destino) {
    return (
      <View
        testID="fila-tarjeta"
        accessible
        accessibilityLabel={etiquetaAccesible(fila)}
        style={estilos.principal}
      >
        {contenido}
      </View>
    );
  }
  return (
    <Pressable
      testID="fila-tarjeta"
      accessibilityRole="button"
      accessibilityLabel={etiquetaAccesible(fila)}
      onPress={() => onAbrir(destino)}
      style={({ pressed }) => [estilos.principal, pressed && estilos.presionada]}
    >
      {contenido}
    </Pressable>
  );
}

/** La gráfica de Ingresos: la columna es el año que se pregunta y la marca, el anterior. */
function Barras({ tarjeta: { titulo, filas } }: { tarjeta: TarjetaPreparada }) {
  const [elegida, setElegida] = useState(filas.length - 1);
  const anio = /\b(20\d\d)\b/.exec(titulo)?.[1];
  const nombres = anio
    ? { actual: anio, anterior: String(Number(anio) - 1) }
    : { actual: 'Este año', anterior: 'Año anterior' };
  const frase = (fila: FilaPreparada) =>
    [
      `${fila.etiqueta}: ${centavosAPesosTexto(fila.valor_centavos ?? 0)}`,
      fila.valor_anterior_centavos === undefined
        ? null
        : `${nombres.anterior}: ${centavosAPesosTexto(fila.valor_anterior_centavos)}`,
    ]
      .filter(Boolean)
      .join('. ');

  return (
    <View style={estilos.grafica}>
      <ColumnasPorMes
        testID="barras-asistente"
        nombres={nombres}
        elegida={String(elegida)}
        // Siempre hay un mes elegido: es el que se lee debajo.
        onElegir={(clave) => {
          if (clave !== null) setElegida(Number(clave));
        }}
        columnas={filas.map((fila, i) => ({
          clave: String(i),
          corto: fila.etiqueta.slice(0, 3),
          centavos: fila.valor_centavos ?? 0,
          anteriorCentavos: fila.valor_anterior_centavos ?? null,
          descripcion: frase(fila),
        }))}
      />
      <Text style={estilos.mesElegido} accessibilityLiveRegion="polite">
        {frase(filas[elegida])}
      </Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  tarjeta: { gap: 4 },
  encabezado: { gap: 2, marginBottom: 2 },
  principal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: v6.medidas.areaTactil,
    paddingVertical: 6,
  },
  presionada: { opacity: 0.6 },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  cifra: { fontSize: 36, lineHeight: 42 },
  tono: { ...tipografiaV6.etiqueta, color: c.tinta },
  grafica: { gap: 12 },
  mesElegido: { ...tipografiaV6.etiqueta, color: c.tinta },
});
