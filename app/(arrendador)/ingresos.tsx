import { type Href, useRouter } from 'expo-router';
import { type ComponentProps, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { InmueblePanel, PanelArrendador } from '@/api/panel';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace } from '@/componentes/v6/Acciones';
import { CabeceraCifra, CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { RecaudoDelMes } from '@/componentes/v6/inicio/RecaudoDelMes';
import { GraficaMeses } from '@/componentes/v6/ingresos/GraficaMeses';
import { ListaMeses } from '@/componentes/v6/ingresos/ListaMeses';
import { PorInmueble } from '@/componentes/v6/ingresos/PorInmueble';
import { Dato, Fila } from '@/componentes/v6/Listas';
import { BarraOpciones } from '@/componentes/v6/Opciones';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Apoyo } from '@/componentes/v6/Textos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useInmuebles } from '@/consultas/inmuebles';
import { usePanelArrendador } from '@/consultas/panel';
import {
  type Comparacion,
  comparacionDeDoceMeses,
  comparacionDelAnio,
  comparacionDelMes,
  hayDesglose,
  ingresosPorInmueble,
  inmueblesConSusMeses,
  mesesDeInmueble,
  mesesDelRango,
  rangoInicial,
  type RangoIngresos,
  sinAnteriorVacio,
  tieneDoceMeses,
  tituloDelRango,
} from '@/inicio/ingresos';
import type { MesIngreso } from '@/panel/ingresos';
import { mesYAnio, nombreDelMes, plural } from '@/panel/presentacion';
import { tipografiaV6, v6 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaAbreviada } from '@/utilidades/fechas';

// Ingresos (v6, pantalla 22). Todo sale del Panel que ya entrega el servidor (misma consulta y misma caché que el
// Inicio): los últimos 12 meses y el año, cada mes con el mismo del año anterior y por inmueble. Un servidor viejo solo
// da los últimos 6 meses con totales: lo que no llega no se dibuja ni se compara.
export default function Ingresos() {
  const volver = useVolver('/pagos-arrendador');
  const consulta = usePanelArrendador();
  const inmuebles = useInmuebles();
  const { data: panel } = consulta;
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

  const marco = { refrescando, onRefrescar: () => void arrastrar() };
  if (panel === undefined) {
    return (
      <Pantalla
        {...marco}
        cabecera={<CabeceraTitulo titulo="Lo que has recibido" onVolver={volver} />}
      >
        {consulta.isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento
            que="lo que has recibido"
            error={consulta.error}
            onReintentar={() => void consulta.refetch()}
          />
        )}
      </Pantalla>
    );
  }
  return (
    <ConPanel
      panel={panel}
      volver={volver}
      marco={marco}
      inmuebles={inmuebles.data}
      renovar={async () => (await inmuebles.refetch()).data}
    />
  );
}

function ConPanel({
  panel,
  volver,
  marco,
  inmuebles,
  renovar,
}: {
  panel: PanelArrendador;
  volver: () => void;
  marco: { refrescando: boolean; onRefrescar: () => void };
  inmuebles: ComponentProps<typeof PorInmueble>['inmuebles'];
  renovar: ComponentProps<typeof PorInmueble>['renovar'];
}) {
  const router = useRouter();
  const [rangoElegido, setRango] = useState<RangoIngresos | null>(null);
  const [mesElegido, setMes] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<string | null>(null);
  const [lista, setLista] = useState(false);

  const rango = rangoElegido ?? rangoInicial(panel);
  const totales = sinAnteriorVacio(panel, mesesDelRango(panel, rango));
  const porInmueble = inmueblesConSusMeses(panel);
  const conDesglose = hayDesglose(panel, totales);
  const inmueble = conDesglose ? (porInmueble.find((x) => x.inmueble_id === filtro) ?? null) : null;
  const meses = inmueble ? mesesDeInmueble(totales, inmueble) : totales;
  const mes = meses.find((m) => m.mes === mesElegido) ?? null;
  // El servidor manda los 12 meses aunque nunca haya entrado nada: eso no es una gráfica.
  const nadaAun =
    meses.length === 0 ||
    (tieneDoceMeses(panel) &&
      rango !== 'anio' &&
      mesesDelRango(panel, 12).every((m) => m.ingresosCentavos === 0));

  function cambiarRango(siguiente: RangoIngresos) {
    setRango(siguiente);
    setMes(null);
    // Si del rango nuevo no hay desglose, el filtro no se puede sostener.
    if (!hayDesglose(panel, mesesDelRango(panel, siguiente))) setFiltro(null);
  }

  function filtrar(id: string | null) {
    setFiltro(id);
    // Sin desglose lo de cada inmueble es el total del año: para verlo hay que pasar al año.
    if (id !== null && !conDesglose) {
      setRango('anio');
      setMes(null);
    }
  }

  // De un mes sin desglose por inmueble, esa parte se oculta.
  const reparto =
    mes === null
      ? ingresosPorInmueble(panel.anio.anio, totales, porInmueble, conDesglose)
      : hayDesglose(panel, [mes])
        ? ingresosPorInmueble(panel.anio.anio, [mes], porInmueble, true)
        : null;

  return (
    <Pantalla
      {...marco}
      cabecera={
        <Cifra
          panel={panel}
          volver={volver}
          rango={rango}
          meses={meses}
          mes={mes}
          inmueble={inmueble}
          onVerTodo={() => {
            setMes(null);
            setFiltro(null);
          }}
        />
      }
    >
      <Grupo>
        <BarraOpciones
          testID="rango"
          rol="radio"
          accessibilityLabel="Período"
          opciones={[
            { clave: '3', etiqueta: '3 meses' },
            { clave: '6', etiqueta: '6 meses' },
            ...(tieneDoceMeses(panel) ? [{ clave: '12', etiqueta: '12 meses' }] : []),
            { clave: 'anio', etiqueta: 'Este año' },
          ]}
          activa={String(rango)}
          onCambiar={(clave) =>
            cambiarRango(clave === 'anio' ? 'anio' : (Number(clave) as 3 | 6 | 12))
          }
        />
        {nadaAun ? (
          <EstadoVacio
            dibujo="monedas"
            titulo="Aún no hay ingresos para mostrar"
            detalle="Cuando apruebes el primer pago, lo verás aquí."
          />
        ) : (
          <>
            {lista ? (
              <ListaMeses meses={meses} />
            ) : (
              <GraficaMeses meses={meses} elegido={mes?.mes ?? null} onElegir={setMes} />
            )}
            <Enlace
              titulo={lista ? 'Ver como gráfica' : 'Ver como lista'}
              onPress={() => setLista(!lista)}
            />
          </>
        )}
      </Grupo>
      {mes === null && !inmueble ? (
        <RecaudoDelMes
          mes={nombreDelMes(panel.calculado_para.slice(0, 7))}
          recaudo={panel.recaudo}
        />
      ) : null}
      {mes?.enCurso && !inmueble && panel.recaudo.esperado_centavos > 0 ? (
        <View testID="mes-en-curso">
          <Dato
            nombre="Por revisar"
            valor={centavosAPesosTexto(panel.recaudo.en_revision_centavos)}
          />
          <Dato nombre="Falta" valor={centavosAPesosTexto(panel.recaudo.sin_reportar_centavos)} />
          <Dato
            nombre="Esperas este mes"
            valor={centavosAPesosTexto(panel.recaudo.esperado_centavos)}
          />
        </View>
      ) : null}
      {reparto ? (
        <PorInmueble
          titulo={
            mes
              ? `De dónde salió en ${nombreDelMes(mes.mes)}`
              : conDesglose
                ? 'Por inmueble'
                : `Por inmueble en ${panel.anio.anio}`
          }
          filas={reparto.filas}
          inmuebles={inmuebles}
          renovar={renovar}
          filtro={inmueble ? filtro : null}
          onFiltrar={filtrar}
        />
      ) : null}
      {panel.mora.total_centavos > 0 ? (
        <Fila
          testID="por-cobrar"
          dibujo="calendario"
          titulo="Por cobrar"
          detalle={`${centavosAPesosTexto(panel.mora.total_centavos)}, de ${panel.mora.contratos} ${plural(panel.mora.contratos, 'persona', 'personas')}`}
          onPress={() => router.push('/cobrar')}
        />
      ) : null}
      <Enlace
        testID="no-aprobados"
        titulo="Pagos que no aprobaste"
        onPress={() => router.push('/pagos-no-aprobados' as Href)}
      />
      <Apoyo>
        {`Son pagos aprobados, según la fecha en que el inquilino dice haber pagado. Datos del ${formatearFechaAbreviada(panel.calculado_para)}`}
      </Apoyo>
    </Pantalla>
  );
}

/** La cifra grande: el rango, un mes o un inmueble, y con qué se compara (solo si el servidor lo da). */
function Cifra({
  panel,
  volver,
  rango,
  meses,
  mes,
  inmueble,
  onVerTodo,
}: {
  panel: PanelArrendador;
  volver: () => void;
  rango: RangoIngresos;
  meses: readonly MesIngreso[];
  mes: MesIngreso | null;
  inmueble: InmueblePanel | null;
  onVerTodo: () => void;
}) {
  const total = meses.reduce((s, m) => s + m.ingresosCentavos, 0);
  let frase: string;
  let centavos: number;
  let comparacion: Comparacion | null = null;
  let nota: string | null = null;
  if (mes) {
    frase = mesYAnio(mes.mes);
    centavos = mes.ingresosCentavos;
    comparacion = comparacionDelMes(mes);
    if (mes.enCurso) {
      nota =
        mes.anteriorCentavos === null
          ? 'El mes va en curso.'
          : `El mes va en curso. Hace un año fueron ${centavosAPesosTexto(mes.anteriorCentavos)}.`;
    }
  } else if (rango === 'anio') {
    frase = `En ${panel.anio.anio} has recibido`;
    centavos = inmueble ? total : panel.anio.total_actual_centavos;
    if (!inmueble) comparacion = comparacionDelAnio(panel.anio);
  } else {
    frase = meses.length > 1 ? `En los últimos ${meses.length} meses` : 'En este mes';
    centavos = total;
    nota = tituloDelRango(meses);
    if (rango === 12 && !inmueble) comparacion = comparacionDeDoceMeses(panel.comparacion_12_meses);
  }
  if (inmueble) frase = `${inmueble.direccion}. ${frase}`;
  return (
    <CabeceraCifra
      onVolver={volver}
      frase={frase}
      cifra={centavosAPesosTexto(centavos)}
      explicacion={
        <View testID="comparacion" style={estilos.comparacion}>
          {comparacion ? (
            <Text style={estilos.texto}>
              <Text
                style={[
                  estilos.destacado,
                  { color: comparacion.sube ? v6.colores.verde : v6.colores.rojo },
                ]}
              >
                {comparacion.destacado}
              </Text>
              {comparacion.resto}
            </Text>
          ) : nota ? (
            <Text style={estilos.texto}>{nota}</Text>
          ) : inmueble ? (
            <Text style={estilos.texto}>Solo este inmueble</Text>
          ) : null}
          {mes || inmueble ? <Enlace alInicio titulo="Ver todo" onPress={onVerTodo} /> : null}
        </View>
      }
    />
  );
}

const estilos = StyleSheet.create({
  // Alto fijo: al recorrer los meses la gráfica no salta.
  comparacion: {
    minHeight: 50,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 12,
  },
  texto: { ...tipografiaV6.bajada, flexShrink: 1, color: v6.colores.apoyo },
  destacado: { fontFamily: tipografiaV6.fila.fontFamily },
});
