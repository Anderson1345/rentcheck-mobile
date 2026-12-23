import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { PanelArrendador } from '@/api/panel';
import { ErrorConReintento } from '@/componentes/v5/ErrorConReintento';
import { EsqueletoV2 } from '@/componentes/v2/EsqueletoV2';
import { GraficaBarrasPeriodo } from '@/componentes/v2/GraficaBarrasPeriodo';
import { Ceja } from '@/componentes/v5/Ceja';
import { Cifra } from '@/componentes/v5/Cifra';
import { BotonAtras } from '@/componentes/v5/inicio/BotonAtras';
import { CabeceraMeses, FilaMesIngreso } from '@/componentes/v5/inicio/FilaMesIngreso';
import { PorInmueble } from '@/componentes/v5/inicio/PorInmueble';
import { Segmento } from '@/componentes/v5/Segmento';
import { Titular } from '@/componentes/v5/Titular';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useInmuebles } from '@/consultas/inmuebles';
import { usePanelArrendador } from '@/consultas/panel';
import {
  mesesDelRango,
  type RangoIngresos,
  textoComparacion,
  tituloDelRango,
} from '@/inicio/ingresos';
import { barrasDeIngresos, type MesIngreso, tituloDelMes } from '@/panel/ingresos';
import { nombreDelMes } from '@/panel/presentacion';
import { fuentes, v5 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaAbreviada } from '@/utilidades/fechas';

type Vista = 'grafico' | 'lista';

// Ingresos (rediseño v5, RD5-3 y RD5-6): el total del año frente al mismo tramo del año anterior, los últimos
// 3 o 6 meses (la tendencia, que puede cruzar de año) o el año en curso como gráfico o como lista, y el rango
// por inmueble. Todo sale del Panel que ya entrega el servidor (misma consulta y misma caché que el Inicio).
export default function Ingresos() {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const consulta = usePanelArrendador();
  const inmuebles = useInmuebles();
  const { data: panel } = consulta;
  const [periodo, setPeriodo] = useState<RangoIngresos>(6);
  const [vista, setVista] = useState<Vista>('grafico');
  const [elegido, setElegido] = useState<string | null>(null);
  const [refrescando, setRefrescando] = useState(false);
  useRefrescarAlEnfocar(inmuebles);
  useRefrescarAlEnfocar(consulta);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([consulta.refetch(), inmuebles.refetch()]);
    } finally {
      setRefrescando(false);
    }
  }

  function volver() {
    if (router.canGoBack()) router.back();
    else router.replace('/panel' as Href);
  }

  const meses = panel ? mesesDelRango(panel, periodo) : [];
  // Las dos columnas («este año / el anterior») solo tienen sentido si todo el rango es del año del Panel.
  const unSoloAnio = meses.every((m) => m.mes.startsWith(`${panel?.anio.anio}-`));

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      style={estilos.pantalla}
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={arrastrar} />}
      contentContainerStyle={[
        estilos.contenido,
        { paddingTop: top + 8, paddingBottom: bottom + 32 },
      ]}
    >
      <BotonAtras onPress={volver} />
      {panel === undefined ? (
        <View style={estilos.cargando}>
          {consulta.isPending ? (
            <EsqueletoV2 filas={4} />
          ) : (
            <ErrorConReintento
              error={consulta.error}
              onReintentar={() => void consulta.refetch()}
            />
          )}
        </View>
      ) : (
        <>
          <Ceja style={estilos.ceja}>{`Ingresos de ${panel.anio.anio}`}</Ceja>
          <Titular tamano={40}>{centavosAPesosTexto(panel.anio.total_actual_centavos)}</Titular>
          <Text style={estilos.texto}>{textoComparacion(panel.anio)}</Text>
          <Text style={estilos.aclaracion}>
            Son pagos aprobados, según la fecha en que el inquilino dice haber pagado.
          </Text>

          <View style={estilos.controles}>
            <Segmento
              testID="rango"
              rol="radio"
              accessibilityLabel="Período"
              style={estilos.rango}
              opciones={[
                { clave: '3', etiqueta: '3 meses' },
                { clave: '6', etiqueta: '6 meses' },
                { clave: 'anio', etiqueta: `Año ${panel.anio.anio}` },
              ]}
              activa={String(periodo)}
              onCambiar={(clave) => {
                setPeriodo(clave === 'anio' ? 'anio' : (Number(clave) as 3 | 6));
                setElegido(null);
              }}
            />
            <Segmento<Vista>
              testID="vista"
              rol="radio"
              accessibilityLabel="Ver como"
              style={estilos.vista}
              opciones={[
                { clave: 'grafico', etiqueta: 'Gráfico' },
                { clave: 'lista', etiqueta: 'Lista' },
              ]}
              activa={vista}
              onCambiar={setVista}
            />
          </View>

          {meses.length === 0 ? (
            <Text style={[estilos.texto, estilos.tituloRango]}>
              Aún no hay ingresos para mostrar.
            </Text>
          ) : (
            <>
              <Titular nivel="seccion" tamano={20} style={estilos.tituloRango}>
                {tituloDelRango(meses)}
              </Titular>
              {vista === 'grafico' ? (
                <Grafico panel={panel} meses={meses} elegido={elegido} onElegir={setElegido} />
              ) : (
                <View testID="ingresos-lista">
                  {unSoloAnio ? <CabeceraMeses anio={panel.anio.anio} /> : null}
                  {[...meses]
                    .reverse()
                    .map((m) =>
                      unSoloAnio ? (
                        <FilaMesIngreso key={m.mes} mes={m} />
                      ) : (
                        <FilaConAnio key={m.mes} mes={m} />
                      ),
                    )}
                </View>
              )}
            </>
          )}

          <PorInmueble
            anio={panel.anio.anio}
            meses={meses}
            porInmueble={panel.por_inmueble}
            inmuebles={inmuebles.data}
            renovarInmuebles={() => void inmuebles.refetch()}
          />
        </>
      )}
    </ScrollView>
  );
}

/** La gráfica del rango y el detalle del mes que se toca (por defecto, el último). */
function Grafico({
  panel,
  meses,
  elegido,
  onElegir,
}: {
  panel: PanelArrendador;
  meses: MesIngreso[];
  elegido: string | null;
  onElegir: (clave: string) => void;
}) {
  const { recaudo } = panel;
  const mes = meses.find((m) => m.mes === elegido) ?? meses[meses.length - 1];
  const conRecaudo = mes.enCurso && recaudo.esperado_centavos > 0;
  const nombre = nombreDelMes(mes.mes);
  return (
    <View testID="ingresos-mes">
      <GraficaBarrasPeriodo
        barras={barrasDeIngresos(meses, recaudo)}
        seleccionada={mes.mes}
        onSeleccionar={onElegir}
        notaDerecha={`Corte ${formatearFechaAbreviada(panel.calculado_para)}`}
      />
      <View testID="detalle-mes" style={estilos.detalle}>
        <Ceja>{tituloDelMes(mes)}</Ceja>
        <Text style={estilos.texto}>
          <Cifra tamano={22} fuerte>
            {centavosAPesosTexto(mes.ingresosCentavos)}
          </Cifra>
          {' aprobados.'}
        </Text>
        {conRecaudo ? (
          <>
            <Linea etiqueta="En revisión" centavos={recaudo.en_revision_centavos} />
            <Linea etiqueta="Sin reportar" centavos={recaudo.sin_reportar_centavos} />
            <Linea etiqueta="Esperado del mes" centavos={recaudo.esperado_centavos} />
          </>
        ) : null}
        {mes.anteriorCentavos !== null ? (
          <Linea
            etiqueta={`${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} de ${Number(mes.mes.slice(0, 4)) - 1}`}
            centavos={mes.anteriorCentavos}
          />
        ) : null}
      </View>
    </View>
  );
}

/** Un mes de un rango que cruza de año: el año va en el nombre y no en la cabecera de columnas. */
function FilaConAnio({ mes }: { mes: MesIngreso }) {
  const nombre = nombreDelMes(mes.mes);
  const anio = Number(mes.mes.slice(0, 4));
  const titulo = `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} de ${anio}`;
  const actual = centavosAPesosTexto(mes.ingresosCentavos);
  const anterior =
    mes.anteriorCentavos === null
      ? null
      : `${centavosAPesosTexto(mes.anteriorCentavos)} en ${anio - 1}`;
  return (
    <View
      testID="fila-mes"
      accessible
      accessibilityLabel={`${titulo}${mes.enCurso ? ', en curso' : ''}: ${actual}${anterior ? `; ${anterior}` : ''}`}
      style={estilos.linea}
    >
      <View>
        <Text style={estilos.texto}>{titulo}</Text>
        {anterior ? <Text style={estilos.aclaracion}>{anterior}</Text> : null}
      </View>
      <Cifra tamano={15} fuerte>
        {actual}
      </Cifra>
    </View>
  );
}

function Linea({ etiqueta, centavos }: { etiqueta: string; centavos: number }) {
  return (
    <View style={estilos.linea}>
      <Text style={estilos.texto}>{etiqueta}</Text>
      <Cifra tamano={15} fuerte>
        {centavosAPesosTexto(centavos)}
      </Cifra>
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v5.colores.crema },
  contenido: { paddingHorizontal: 22 },
  cargando: { marginTop: 20 },
  ceja: { marginTop: 12 },
  texto: { fontFamily: fuentes.media, fontSize: 15, lineHeight: 22, color: v5.colores.texto },
  aclaracion: {
    marginTop: 4,
    fontFamily: fuentes.media,
    fontSize: 14,
    lineHeight: 20,
    color: v5.colores.textoTer,
  },
  controles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  rango: { flexGrow: 3 },
  vista: { flexGrow: 1 },
  tituloRango: { marginTop: 22, marginBottom: 12 },
  detalle: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 2,
    borderTopColor: v5.colores.tinta,
    gap: 4,
  },
  linea: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: v5.colores.divisor,
  },
});
