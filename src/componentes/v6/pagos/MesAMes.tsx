// «Mes a mes»: cada persona es un piso del edificio y las ventanas, los meses que debe o que faltan por revisar.
// Primero quienes deben (en el orden del Panel: más deuda primero), luego quienes tienen algo por revisar y al final los
// que están al día. No pide nada por persona: con muchos contratos eran muchas peticiones a la vez.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { PagoRespuesta } from '../../../api/pagos';
import type { PanelArrendador } from '../../../api/panel';
import { useContratos } from '../../../consultas/contratos';
import { textoTope } from '../../../inicio/cobrar';
import { mesCorto } from '../../../pagos/presentacion';
import { tipografiaV6, v6 } from '../../../tema';
import { Esqueleto } from '../Esqueleto';
import { ErrorConReintento } from '../ErrorConReintento';
import { EstadoVacio } from '../EstadoVacio';
import { Enlace } from '../Acciones';
import { Edificio, LeyendaVentanas, VentanaMes } from '../Escena';
import { Etiqueta } from '../Listas';
import { Grupo } from '../Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../Textos';
import { mesesDePisos, type Piso, pisosDeMesAMes } from './pisos';

const c = v6.colores;

/** Con más personas que esto, las demás se ven en Contratos. */
export const MAXIMO_PISOS_EN_PAGOS = 12;
/** Con más personas al día que esto, quedan detrás de un enlace. */
export const MAXIMO_AL_DIA_A_LA_VISTA = 8;
const MESES_EN_PISO = 5;

interface Props {
  panel: PanelArrendador | undefined;
  porRevisar: readonly PagoRespuesta[] | undefined;
}

export function MesAMes({ panel, porRevisar }: Props) {
  const router = useRouter();
  const contratos = useContratos();
  const [verAlDia, setVerAlDia] = useState(false);

  const { atentos, alDia } = pisosDeMesAMes(contratos.data ?? [], panel, porRevisar);
  const ocultos = !verAlDia && alDia.length > MAXIMO_AL_DIA_A_LA_VISTA ? alDia.length : 0;
  const candidatos = ocultos > 0 ? atentos : [...atentos, ...alDia];
  // Quien debe siempre se ve; de los demás, los primeros.
  const visibles = candidatos.filter((p, i) => p.debe || i < MAXIMO_PISOS_EN_PAGOS);
  const restantes = candidatos.length - visibles.length;

  if (contratos.data === undefined) {
    return (
      <Grupo>
        <Seccion>Mes a mes</Seccion>
        {contratos.isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento
            que="tus contratos"
            error={contratos.error}
            onReintentar={() => void contratos.refetch()}
          />
        )}
      </Grupo>
    );
  }
  if (atentos.length + alDia.length === 0) {
    return (
      <Grupo>
        <Seccion>Mes a mes</Seccion>
        <EstadoVacio
          dibujo="contrato"
          titulo="No hay contratos activos"
          detalle="Cuando tengas uno, verás aquí cómo va el pago de cada persona."
        />
      </Grupo>
    );
  }

  // Los mismos meses para todos: cada ventana queda debajo del nombre de su mes.
  const meses = mesesDePisos(visibles, MESES_EN_PISO);
  const tope = panel ? textoTope(panel.mora.contratos, panel.morosos.length) : null;

  return (
    <Grupo testID="mes-a-mes">
      <Seccion>Mes a mes</Seccion>
      <Cuerpo>Toca a alguien para cobrarle o ver sus recibos.</Cuerpo>
      {meses.length > 0 ? <LeyendaVentanas clases={['debe', 'revision']} /> : null}
      {tope ? <Apoyo>{tope}</Apoyo> : null}
      {visibles.length > 0 ? (
        <Edificio>
          {meses.length > 0 ? (
            <View
              testID="meses-cabecera"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={estilos.cabecera}
            >
              {meses.map((dia) => (
                <Text key={dia} maxFontSizeMultiplier={1.3} style={estilos.mes}>
                  {mesCorto(dia)}
                </Text>
              ))}
            </View>
          ) : null}
          {visibles.map((piso, i) => (
            <PisoDePersona
              key={piso.contratoId}
              piso={piso}
              meses={meses}
              ultimo={i === visibles.length - 1}
              onPress={() =>
                router.push({
                  pathname: '/contrato/[id]/estado-cuenta',
                  params: { id: piso.contratoId },
                })
              }
            />
          ))}
        </Edificio>
      ) : null}
      {ocultos > 0 ? (
        <Enlace
          titulo={`Ver a los que están al día (${ocultos})`}
          onPress={() => setVerAlDia(true)}
        />
      ) : null}
      {restantes > 0 ? (
        <Enlace
          titulo={`y ${restantes} más. Ver en Contratos`}
          onPress={() => router.push('/contratos-arrendador')}
        />
      ) : null}
    </Grupo>
  );
}

function PisoDePersona({
  piso,
  meses,
  ultimo,
  onPress,
}: {
  piso: Piso;
  meses: readonly string[];
  ultimo: boolean;
  onPress: () => void;
}) {
  const { estado } = piso;
  return (
    <Pressable
      testID="fila-inquilino"
      accessibilityRole="button"
      accessibilityLabel={`${piso.nombre}, ${piso.unidad}.${estado ? ` ${estado.texto}` : ''}`}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.piso,
        ultimo && estilos.pisoUltimo,
        pressed && estilos.presionado,
      ]}
    >
      <View style={estilos.quien}>
        <View style={estilos.textos}>
          <Text numberOfLines={2} style={estilos.nombre}>
            {piso.nombre}
          </Text>
          <Text numberOfLines={2} style={estilos.unidad}>
            {piso.unidad}
          </Text>
        </View>
        {estado === null ? null : estado.tono ? (
          <Etiqueta texto={estado.texto} tono={estado.tono} />
        ) : (
          <Text style={[estilos.unidad, estilos.alDia]}>{estado.texto}</Text>
        )}
      </View>
      {meses.some((dia) => piso.meses.has(dia)) ? (
        <View style={estilos.ventanas}>
          {meses.map((dia) => (
            <View key={dia} style={estilos.ventana}>
              <VentanaMes clase={piso.meses.get(dia) ?? null} />
            </View>
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  cabecera: { flexDirection: 'row', gap: 4, paddingHorizontal: 12, paddingTop: 4 },
  mes: {
    ...tipografiaV6.chica,
    flex: 1,
    fontFamily: tipografiaV6.etiqueta.fontFamily,
    textAlign: 'center',
    color: c.sobreTinta,
  },
  piso: {
    gap: 8,
    paddingTop: 9,
    paddingBottom: 14,
    paddingHorizontal: 12,
    borderBottomWidth: 7,
    borderBottomColor: c.piso,
  },
  pisoUltimo: { borderBottomWidth: 0 },
  presionado: { opacity: 0.75 },
  quien: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  textos: { flex: 1, minWidth: 0 },
  nombre: { ...tipografiaV6.fila, color: c.sobreTinta },
  unidad: { ...tipografiaV6.apoyo, color: c.sobreTinta },
  alDia: { flexShrink: 1, maxWidth: '45%', textAlign: 'right' },
  ventanas: { flexDirection: 'row', gap: 4 },
  ventana: { flex: 1, alignItems: 'center' },
});
