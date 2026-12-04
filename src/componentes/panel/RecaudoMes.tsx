import { type Href, useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { PanelArrendador } from '../../api/panel';
import { fraccionesRecaudo, nombreDelMes } from '../../panel/presentacion';
import { fuentes, v2 } from '../../tema';
import { centavosAPesosTexto } from '../../utilidades/dinero';
import { CifraAnimada } from '../v2/CifraAnimada';
import { Rayado } from '../v2/Rayado';
import { TextoV2 } from '../v2/TextoV2';

/** Ruta nueva de Ingresos y cartera (los tipos de rutas se regeneran al iniciar Expo). */
export const RUTA_INGRESOS = '/ingresos' as Href;

/**
 * El recaudo del mes: la cifra protagonista (lo aprobado, que cuenta al aparecer), «de $X» esperado y una
 * barra de tres tramos (aprobado en ámbar, en revisión rayado, sin reportar en contorno) con su leyenda.
 * Debajo, la mora «aparte» y el paso a Ingresos y cartera. Todas las cifras son las del servidor.
 */
export function RecaudoMes({ panel }: { panel: PanelArrendador }) {
  const router = useRouter();
  const { recaudo, mora } = panel;
  const hayEsperado = recaudo.esperado_centavos > 0;
  const f = fraccionesRecaudo(recaudo);
  const hayMora = mora.contratos > 0 || mora.total_centavos > 0;
  return (
    <View testID="recaudo-mes" style={estilos.contenedor}>
      <TextoV2 variante="cuerpoMedio" color={v2.colores.textoSec}>
        {`Recaudado en ${nombreDelMes(panel.mes)}`}
      </TextoV2>
      <View style={estilos.cifraFila}>
        <CifraAnimada centavos={recaudo.aprobado_centavos} style={estilos.cifra} />
        {hayEsperado ? (
          <TextoV2 variante="enlace" cifras color={v2.colores.textoTer} style={estilos.deEsperado}>
            {`de ${centavosAPesosTexto(recaudo.esperado_centavos)}`}
          </TextoV2>
        ) : null}
      </View>

      {hayEsperado ? (
        <>
          <View
            testID="barra-recaudo"
            accessible
            accessibilityLabel={`Aprobado ${centavosAPesosTexto(recaudo.aprobado_centavos)}, en revisión ${centavosAPesosTexto(recaudo.en_revision_centavos)}, sin reportar ${centavosAPesosTexto(recaudo.sin_reportar_centavos)}`}
            style={estilos.barra}
          >
            {f.aprobado > 0 ? (
              <View
                testID="tramo-aprobado"
                style={[estilos.tramo, estilos.aprobado, { flex: f.aprobado }]}
              />
            ) : null}
            {f.enRevision > 0 ? (
              <Rayado
                borde
                periodo={6}
                style={[estilos.tramo, { flex: f.enRevision }]}
              />
            ) : null}
            {f.sinReportar > 0 ? (
              <View
                testID="tramo-sin-reportar"
                style={[estilos.tramo, estilos.sinReportar, { flex: f.sinReportar }]}
              />
            ) : null}
          </View>
          <View style={estilos.leyenda}>
            <Dato etiqueta="■ Aprobado" color={v2.colores.ambarTexto} monto={recaudo.aprobado_centavos} />
            <Dato etiqueta="▨ En revisión" color={v2.colores.tinta} monto={recaudo.en_revision_centavos} />
            <Dato etiqueta="□ Sin reportar" color={v2.colores.textoTer} monto={recaudo.sin_reportar_centavos} />
          </View>
        </>
      ) : (
        <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer}>
          Aún no hay recaudo esperado este mes.
        </TextoV2>
      )}

      <Pressable
        testID="enlace-cartera"
        accessibilityRole="link"
        accessibilityLabel={
          hayMora
            ? `Ver ingresos y cartera: ${centavosAPesosTexto(mora.total_centavos)} en mora`
            : 'Ver ingresos y cartera'
        }
        onPress={() => router.push(RUTA_INGRESOS)}
        style={estilos.cartera}
      >
        {hayMora ? (
          <TextoV2 variante="filaSubtitulo" color={v2.colores.textoSec} style={estilos.carteraTexto}>
            {'Aparte, '}
            <TextoV2 variante="filaSubtitulo" cifras color={v2.colores.ladrilloTexto} style={estilos.negrita}>
              {`${centavosAPesosTexto(mora.total_centavos)} en mora`}
            </TextoV2>
          </TextoV2>
        ) : (
          <TextoV2 variante="filaSubtitulo" color={v2.colores.textoSec} style={estilos.carteraTexto}>
            Nadie te debe.
          </TextoV2>
        )}
        <TextoV2 variante="accionFila">{hayMora ? 'Cartera →' : 'Ingresos →'}</TextoV2>
      </Pressable>
    </View>
  );
}

function Dato({ etiqueta, color, monto }: { etiqueta: string; color: string; monto: number }) {
  return (
    <View style={estilos.dato}>
      <TextoV2 variante="etiquetaGrupo" mayusculas color={color}>
        {etiqueta}
      </TextoV2>
      <TextoV2 variante="accionFila" cifras style={estilos.montoDato}>
        {centavosAPesosTexto(monto)}
      </TextoV2>
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: { marginTop: 20 },
  cifraFila: { flexDirection: 'row', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' },
  cifra: { flexShrink: 1 },
  deEsperado: { flexShrink: 0 },
  barra: { marginTop: 12, height: 14, flexDirection: 'row', gap: 3 },
  tramo: { height: 14, borderRadius: 4 },
  aprobado: { backgroundColor: v2.colores.ambar },
  sinReportar: { boxShadow: `inset 0 0 0 1.5px ${v2.colores.contornoSuave}` },
  leyenda: { flexDirection: 'row', gap: 8, marginTop: 10 },
  dato: { flex: 1, minWidth: 0 },
  montoDato: { marginTop: 2 },
  cartera: {
    marginTop: 12,
    minHeight: v2.medidas.areaTactilMinima,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  carteraTexto: { flex: 1 },
  negrita: { fontFamily: fuentes.negrita },
});
