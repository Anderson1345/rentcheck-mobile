// «Mes a mes»: cada persona es un piso del edificio y sus últimos meses, las ventanas. Primero quienes deben (en
// el orden del Panel: más deuda primero), luego quienes tienen algo por revisar y al final los que están al día.
import { useQueries } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { obtenerEstadoCuenta } from '../../../api/contratos';
import type { PagoRespuesta } from '../../../api/pagos';
import type { PanelArrendador } from '../../../api/panel';
import {
  clavesContratos,
  STALE_TIME_CONTRATOS_MS,
  useContratos,
} from '../../../consultas/contratos';
import { textoTope } from '../../../inicio/cobrar';
import { estadoDePiso, mesCorto, mesesRecientes, textoDebe } from '../../../pagos/presentacion';
import { diaDePeriodo } from '../../../pagos/reglas';
import { tipografiaV6, v6 } from '../../../tema';
import { EsqueletoV2 } from '../../v2/EsqueletoV2';
import { ErrorConReintento } from '../../v5/ErrorConReintento';
import { EstadoVacio } from '../../v5/EstadoVacio';
import { Enlace } from '../Acciones';
import { Edificio, LeyendaVentanas, VENTANA_DE_ESTADO, VentanaMes } from '../Escena';
import { Etiqueta } from '../Listas';
import { Grupo } from '../Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../Textos';
import { type Piso, pisosDeMesAMes } from './pisos';

const c = v6.colores;

/** Con más contratos que esto, solo se pide el estado de cuenta de los primeros. */
export const MAXIMO_CUENTAS_EN_PAGOS = 12;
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

  const { atentos, alDia } = pisosDeMesAMes(contratos.data ?? [], panel?.morosos ?? [], porRevisar ?? []);
  const ocultos = !verAlDia && alDia.length > MAXIMO_AL_DIA_A_LA_VISTA ? alDia.length : 0;
  const candidatos = ocultos > 0 ? atentos : [...atentos, ...alDia];
  // Quien debe siempre se ve; de los demás, hasta completar los que se piden.
  const visibles = candidatos.filter((p, i) => p.meses !== null || i < MAXIMO_CUENTAS_EN_PAGOS);
  const conCuenta = visibles.slice(0, MAXIMO_CUENTAS_EN_PAGOS);
  const restantes = candidatos.length - visibles.length;
  const cuentas = useQueries({
    queries: conCuenta.map((p) => ({
      queryKey: clavesContratos.estadoCuenta(p.contratoId),
      queryFn: () => obtenerEstadoCuenta(p.contratoId),
      staleTime: STALE_TIME_CONTRATOS_MS,
    })),
  });

  if (contratos.data === undefined) {
    return (
      <Grupo>
        <Seccion>Mes a mes</Seccion>
        {contratos.isPending ? (
          <EsqueletoV2 filas={3} />
        ) : (
          <ErrorConReintento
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
  const meses = mesesRecientes(
    cuentas.map((q) => q.data?.periodos ?? []),
    MESES_EN_PISO,
  );
  const tope = panel ? textoTope(panel.mora.contratos, panel.morosos.length) : null;

  return (
    <Grupo testID="mes-a-mes">
      <Seccion>Mes a mes</Seccion>
      <Cuerpo>Toca a alguien para cobrarle o ver sus recibos.</Cuerpo>
      {visibles.length > 0 ? <LeyendaVentanas /> : null}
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
              cuenta={cuentas[i]}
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

type Cuenta =
  | { data?: Awaited<ReturnType<typeof obtenerEstadoCuenta>>; isError: boolean }
  | undefined;

function PisoDePersona({
  piso,
  cuenta,
  meses,
  ultimo,
  onPress,
}: {
  piso: Piso;
  cuenta: Cuenta;
  meses: readonly string[];
  ultimo: boolean;
  onPress: () => void;
}) {
  const periodos = cuenta?.data?.periodos;
  const estado = periodos
    ? estadoDePiso(periodos)
    : piso.meses !== null
      ? { texto: textoDebe(piso.meses), tono: 'rojo' as const }
      : { texto: cuenta?.isError ? 'No pudimos cargar su estado' : 'Cargando…', tono: null };
  return (
    <Pressable
      testID="fila-inquilino"
      accessibilityRole="button"
      accessibilityLabel={`${piso.nombre}, ${piso.unidad}. ${estado.texto}`}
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
        {estado.tono ? (
          <Etiqueta texto={estado.texto} tono={estado.tono} />
        ) : (
          <Text style={[estilos.unidad, estilos.alDia]}>{estado.texto}</Text>
        )}
      </View>
      {periodos && meses.length > 0 ? (
        <View style={estilos.ventanas}>
          {meses.map((dia) => {
            const p = periodos.find((x) => diaDePeriodo(x.periodo) === dia);
            return (
              <View key={dia} style={estilos.ventana}>
                <VentanaMes clase={p ? VENTANA_DE_ESTADO[p.estado] : null} />
              </View>
            );
          })}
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
