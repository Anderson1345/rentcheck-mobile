import { type Href, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Inmueble } from '../../../api/inmuebles';
import type { PanelArrendador } from '../../../api/panel';
import { nombreDelMes } from '../../../panel/presentacion';
import { fuentes, v5 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { CampanaAlertas } from '../../alertas/CampanaAlertas';
import { BotonTexto } from '../BotonTexto';
import { Ceja } from '../Ceja';
import { Cifra } from '../Cifra';
import { FranjaFoto } from '../FranjaFoto';
import { Titular } from '../Titular';
import { BarraRecaudo } from './BarraRecaudo';

/** La pantalla Ingresos (los tipos de rutas se regeneran al iniciar Expo). */
const RUTA_INGRESOS = '/ingresos' as Href;

interface Props {
  panel: PanelArrendador | undefined;
  nombre: string;
  inmuebles: readonly Inmueble[] | undefined;
  /** Vuelve a pedir los inmuebles y entrega la lista nueva (URL firmada vencida). */
  renovarInmuebles: () => Promise<readonly Inmueble[] | undefined>;
}

const portadaDe = (inmuebles: readonly Inmueble[] | undefined) =>
  inmuebles?.find((i) => i.foto_portada_url)?.foto_portada_url ?? null;

/** «Diciembre · Marta»: el mes del corte que da el servidor y el primer nombre de la sesión. */
function cejaDe(panel: PanelArrendador | undefined, nombre: string): string {
  if (!panel) return 'Tu panel';
  const mes = nombreDelMes(panel.calculado_para.slice(0, 7));
  const primero = nombre.trim().split(/\s+/)[0] ?? '';
  return [`${mes.charAt(0).toUpperCase()}${mes.slice(1)}`, primero].filter(Boolean).join(' · ');
}

/** Sobre tinta y la foto de uno de sus inmuebles: cuánto va aprobado del mes, de cuánto. */
export function CabeceraInicio({ panel, nombre, inmuebles, renovarInmuebles }: Props) {
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const foto = portadaDe(inmuebles);
  const recaudo = panel?.recaudo;
  return (
    <View style={[estilos.cabecera, { paddingTop: top + 14 }]}>
      <FranjaFoto
        testID="foto-inicio"
        uri={foto}
        alto={300}
        hacia="tinta"
        areaSegura={false}
        renovarUri={async () => portadaDe(await renovarInmuebles())}
        style={[estilos.fondo, foto ? estilos.atenuada : null]}
      />
      <View style={estilos.fila}>
        <Ceja sobreTinta style={estilos.ceja}>
          {cejaDe(panel, nombre)}
        </Ceja>
        <CampanaAlertas rol="arrendador" />
      </View>
      {recaudo ? (
        <View testID="recaudo-mes">
          <Titular
            tamano={44}
            color={v5.colores.crema}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {centavosAPesosTexto(recaudo.aprobado_centavos)}
          </Titular>
          {recaudo.esperado_centavos > 0 ? (
            <>
              <Cifra tamano={14} color={v5.colores.tintaSuave}>
                {`aprobados de ${centavosAPesosTexto(recaudo.esperado_centavos)} que esperas`}
              </Cifra>
              <BarraRecaudo recaudo={recaudo} />
              <Cifra tamano={13} color={v5.colores.tintaSuave} style={estilos.resto}>
                {`En revisión ${centavosAPesosTexto(recaudo.en_revision_centavos)} · Sin reportar ${centavosAPesosTexto(recaudo.sin_reportar_centavos)}`}
              </Cifra>
            </>
          ) : (
            <Text style={estilos.sinEsperado}>Aún no hay recaudo esperado este mes.</Text>
          )}
          <BotonTexto
            titulo="Ingresos del año"
            icono="flecha"
            iconoAlFinal
            color={v5.colores.ambar}
            onPress={() => router.push(RUTA_INGRESOS)}
            style={estilos.ingresos}
          />
        </View>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  cabecera: {
    backgroundColor: v5.colores.tinta,
    paddingHorizontal: 22,
    paddingBottom: 40,
    overflow: 'hidden',
  },
  fondo: { position: 'absolute', top: 0, left: 0, right: 0 },
  atenuada: { opacity: 0.25 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  ceja: { flex: 1 },
  resto: { marginTop: 10 },
  sinEsperado: {
    fontFamily: fuentes.media,
    fontSize: 15,
    lineHeight: 22,
    color: v5.colores.tintaSuave,
  },
  ingresos: { marginTop: 6 },
});
