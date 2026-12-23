import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { FilaPreparada, TarjetaPreparada } from '@/asistente/respuesta';
import { textoDeTono, valorDeFila } from '@/asistente/textos';
import { GraficaBarrasPeriodo } from '@/componentes/v2/GraficaBarrasPeriodo';
import { fuentes, v5 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';

import { Cifra } from '../Cifra';
import { IconoV5 } from '../iconos/IconoV5';
import { Titular } from '../Titular';

type Destino = NonNullable<FilaPreparada['destino']>;

interface Props {
  tarjeta: TarjetaPreparada;
  onAbrir: (destino: Destino) => void;
}

/** Un valor más largo que esto (una explicación) va debajo de la etiqueta, no en la columna de cifras. */
const LARGO_VALOR_EN_COLUMNA = 20;

/**
 * Los datos de una respuesta, escritos sobre el mismo papel de la ficha (sin otro recuadro): cifras, barras
 * por mes o una lista. Todo se pinta como llega; aquí no se suma ni se compara nada.
 */
export function TarjetaRespuesta({ tarjeta, onAbrir }: Props) {
  const { tipo, titulo, subtitulo, total, filas } = tarjeta;
  const parcial = total !== undefined && total > filas.length;
  const cuantas = parcial ? `Se muestran ${filas.length} de ${total}` : null;
  const [principal, ...demas] = filas;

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
        <Titular nivel="seccion" tamano={20} accessibilityRole="text">
          {titulo}
        </Titular>
        {subtitulo ? <Text style={estilos.detalle}>{subtitulo}</Text> : null}
      </View>

      {tipo === 'BARRAS' ? <Barras tarjeta={tarjeta} /> : null}
      {tipo === 'LISTA'
        ? filas.map((fila, i) => (
            <Fila key={i} fila={fila} ultima={i === filas.length - 1} onAbrir={onAbrir} />
          ))
        : null}
      {tipo === 'CIFRAS' ? (
        <>
          <CifraPrincipal fila={principal} onAbrir={onAbrir} />
          {demas.map((fila, i) => (
            <Fila key={i} fila={fila} ultima={i === demas.length - 1} onAbrir={onAbrir} />
          ))}
        </>
      ) : null}

      {cuantas ? <Text style={estilos.detalle}>{cuantas}</Text> : null}
    </View>
  );
}

function cuantosDatos({ tipo, filas }: TarjetaPreparada): string {
  const n = filas.length;
  if (tipo === 'BARRAS') return n === 1 ? 'Gráfico de 1 mes' : `Gráfico de ${n} meses`;
  return n === 1 ? '1 dato' : `${n} datos`;
}

/** La marca del tono: siempre con una palabra o un signo, nunca solo el color. Ladrillo solo si venció. */
function Tono({ fila }: { fila: FilaPreparada }) {
  if (fila.tono === 'BIEN') return <IconoV5 nombre="aprobar" tamano={14} grosor={2.4} />;
  const texto = textoDeTono(fila);
  if (!texto) return null;
  return (
    <Text style={[estilos.tono, fila.tono === 'VENCIDO' && { color: v5.colores.ladrilloTexto }]}>
      {texto}
    </Text>
  );
}

const colorDeValor = (fila: FilaPreparada) =>
  fila.tono === 'VENCIDO' ? v5.colores.ladrilloTexto : v5.colores.tinta;

const etiquetaAccesible = (fila: FilaPreparada) =>
  [fila.etiqueta, fila.detalle, valorDeFila(fila), textoDeTono(fila)].filter(Boolean).join(', ');

function Tocable({ fila, onAbrir, estilo, children }: {
  fila: FilaPreparada;
  onAbrir: (destino: Destino) => void;
  estilo: object[];
  children: React.ReactNode;
}) {
  const { destino } = fila;
  if (!destino) {
    return (
      <View accessible accessibilityLabel={etiquetaAccesible(fila)} testID="fila-tarjeta" style={estilo}>
        {children}
      </View>
    );
  }
  return (
    <Pressable
      testID="fila-tarjeta"
      accessibilityRole="button"
      accessibilityLabel={etiquetaAccesible(fila)}
      onPress={() => onAbrir(destino)}
      style={({ pressed }) => [...estilo, pressed && estilos.presionada]}
    >
      {children}
      <IconoV5 nombre="adelante" tamano={18} />
    </Pressable>
  );
}

function CifraPrincipal({ fila, onAbrir }: { fila: FilaPreparada; onAbrir: Props['onAbrir'] }) {
  return (
    <Tocable fila={fila} onAbrir={onAbrir} estilo={[estilos.principal]}>
      <View style={estilos.textos}>
        <View style={estilos.renglon}>
          <Text style={estilos.etiqueta}>{fila.etiqueta}</Text>
          <Tono fila={fila} />
        </View>
        <Titular tamano={30} accessibilityRole="text" color={colorDeValor(fila)}>
          {valorDeFila(fila) ?? '—'}
        </Titular>
        {fila.detalle ? <Text style={estilos.detalle}>{fila.detalle}</Text> : null}
      </View>
    </Tocable>
  );
}

function Fila({ fila, ultima, onAbrir }: {
  fila: FilaPreparada;
  ultima: boolean;
  onAbrir: Props['onAbrir'];
}) {
  const valor = valorDeFila(fila);
  const largo = valor !== null && valor.length > LARGO_VALOR_EN_COLUMNA;
  return (
    <Tocable fila={fila} onAbrir={onAbrir} estilo={[estilos.fila, ultima ? {} : estilos.divisor]}>
      <View style={estilos.textos}>
        <View style={estilos.renglon}>
          <Text style={estilos.etiqueta}>{fila.etiqueta}</Text>
          <Tono fila={fila} />
        </View>
        {fila.detalle ? <Text style={estilos.detalle}>{fila.detalle}</Text> : null}
        {largo ? <Text style={estilos.detalle}>{valor}</Text> : null}
      </View>
      {valor && !largo ? (
        <Cifra fuerte tamano={15} color={colorDeValor(fila)} style={estilos.valor}>
          {valor}
        </Cifra>
      ) : null}
    </Tocable>
  );
}

/** El gráfico de Ingresos: la barra es el año que se pregunta y el contorno, el anterior. */
function Barras({ tarjeta: { titulo, filas } }: { tarjeta: TarjetaPreparada }) {
  const [elegida, setElegida] = useState(filas.length - 1);
  const anio = /\b(20\d\d)\b/.exec(titulo)?.[1];
  const nombres = anio
    ? { barra: anio, contorno: String(Number(anio) - 1) }
    : { barra: 'Este año', contorno: 'Año anterior' };
  const frase = (fila: FilaPreparada) =>
    [
      `${fila.etiqueta}: ${centavosAPesosTexto(fila.valor_centavos ?? 0)}`,
      fila.valor_anterior_centavos === undefined
        ? null
        : `${nombres.contorno}: ${centavosAPesosTexto(fila.valor_anterior_centavos)}`,
    ]
      .filter(Boolean)
      .join('. ');
  // Con más de 6 meses, el nombre no cabe bajo la barra: va la inicial y el nombre sale al tocarla.
  const largoRotulo = filas.length > 6 ? 1 : 3;

  return (
    <View style={estilos.grafica}>
      <GraficaBarrasPeriodo
        testID="barras-asistente"
        leyenda={nombres}
        seleccionada={String(elegida)}
        onSeleccionar={(clave) => setElegida(Number(clave))}
        barras={filas.map((fila, i) => ({
          clave: String(i),
          etiqueta: fila.etiqueta.slice(0, largoRotulo),
          aprobadoCentavos: fila.valor_centavos ?? 0,
          esperadoCentavos: fila.valor_anterior_centavos,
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
  principal: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: v5.medidas.areaTactil },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: v5.medidas.areaTactil,
    paddingVertical: 8,
  },
  divisor: { borderBottomWidth: 1, borderBottomColor: v5.colores.divisor },
  presionada: { opacity: 0.6 },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  renglon: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 },
  etiqueta: { fontFamily: fuentes.negrita, fontSize: 15, lineHeight: 21, color: v5.colores.tinta },
  tono: { fontFamily: fuentes.extranegrita, fontSize: 13, lineHeight: 18, color: v5.colores.sello },
  detalle: { fontFamily: fuentes.media, fontSize: 14, lineHeight: 20, color: v5.colores.texto },
  valor: { flexShrink: 1, maxWidth: '50%', textAlign: 'right' },
  grafica: { marginTop: 10, gap: 10 },
  mesElegido: { fontFamily: fuentes.negrita, fontSize: 14, lineHeight: 20, color: v5.colores.tinta },
});
