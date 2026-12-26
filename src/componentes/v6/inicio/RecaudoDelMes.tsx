// El arriendo del mes en curso, en «Lo que has recibido». No es toda la plata que entró este mes: lo que se pagó de meses
// viejos, de un arreglo o de una cuota no suma aquí. Recibido, por revisar y lo que falta. Las cifras son
// las del servidor; el ancho de cada tramo lo reparte src/inicio/recaudo.
import { StyleSheet, Text, View } from 'react-native';

import type { RecaudoPanel } from '../../../api/panel';
import { tramosDeRecaudo } from '../../../inicio/recaudo';
import { tipografiaV6, v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';

const c = v6.colores;
const FALTA = 'rgba(15,26,23,0.2)';
const POR_REVISAR = c.ambar;

export function RecaudoDelMes({ mes, recaudo }: { mes: string; recaudo: RecaudoPanel }) {
  const tramos = tramosDeRecaudo(recaudo);
  const recibido = centavosAPesosTexto(recaudo.aprobado_centavos);
  return (
    <View testID="recaudo-mes" style={estilos.grupo}>
      <View accessible accessibilityRole="header" accessibilityLabel={`Del arriendo de ${mes} has recibido ${recibido}`}>
        <Text style={estilos.frase}>{`Del arriendo de ${mes} has recibido`}</Text>
        <Text style={estilos.recibido}>{recibido}</Text>
      </View>
      {tramos ? (
        <>
          <View
            testID="barra-recaudo"
            accessible
            accessibilityLabel={`Recibido ${recibido}, por revisar ${centavosAPesosTexto(recaudo.en_revision_centavos)}, falta ${centavosAPesosTexto(recaudo.sin_reportar_centavos)}, de ${centavosAPesosTexto(recaudo.esperado_centavos)}`}
            style={estilos.barra}
          >
            <Tramo testID="tramo-aprobado" centavos={tramos.aprobado} color={c.tinta} />
            <Tramo testID="tramo-en-revision" centavos={tramos.enRevision} color={POR_REVISAR} />
            <Tramo testID="tramo-sin-reportar" centavos={tramos.sinReportar} color={FALTA} />
          </View>
          <View style={estilos.partes}>
            {tramos.enRevision > 0 ? (
              <Parte nombre="Por revisar" centavos={recaudo.en_revision_centavos} color={POR_REVISAR} />
            ) : null}
            {tramos.sinReportar > 0 ? (
              <Parte nombre="Falta" centavos={recaudo.sin_reportar_centavos} color={FALTA} />
            ) : null}
          </View>
        </>
      ) : (
        <Text style={estilos.frase}>Este mes todavía no esperas arriendos.</Text>
      )}
    </View>
  );
}

function Tramo({ centavos, color, testID }: { centavos: number; color: string; testID: string }) {
  if (centavos <= 0) return null;
  return <View testID={testID} style={[estilos.tramo, { flex: centavos, backgroundColor: color }]} />;
}

function Parte({ nombre, centavos, color }: { nombre: string; centavos: number; color: string }) {
  const valor = centavosAPesosTexto(centavos);
  return (
    <View accessible accessibilityLabel={`${nombre}: ${valor}`}>
      <View style={estilos.nombreParte}>
        <View style={[estilos.muestra, { backgroundColor: color }]} />
        <Text style={estilos.apoyo}>{nombre}</Text>
      </View>
      <Text numberOfLines={1} style={estilos.valor}>
        {valor}
      </Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 10 },
  frase: { ...tipografiaV6.bajada, color: c.tinta },
  recibido: { ...tipografiaV6.pendiente, fontVariant: ['tabular-nums'], color: c.tinta },
  barra: { flexDirection: 'row', gap: 3, height: 20 },
  tramo: { minWidth: 6, borderRadius: 5 },
  partes: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 22, rowGap: 8 },
  nombreParte: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  muestra: { width: 12, height: 12, borderRadius: 4 },
  apoyo: { ...tipografiaV6.apoyo, color: c.tinta },
  valor: { ...tipografiaV6.dato, fontSize: 18, lineHeight: 24, fontVariant: ['tabular-nums'], color: c.tinta },
});
