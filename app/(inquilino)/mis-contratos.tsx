import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ContratoInquilinoResumen } from '@/api/inquilino';
import { EsqueletoCarga } from '@/componentes/EsqueletoCarga';
import { ESTADOS_CONTRATO, ESTADOS_PAGO_CONTRATO } from '@/componentes/estados';
import { Boton } from '@/componentes/v5/Boton';
import { Cifra } from '@/componentes/v5/Cifra';
import { ErrorConReintento } from '@/componentes/v5/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v5/EstadoVacio';
import { Punto } from '@/componentes/v5/formulario/Controles';
import { estilosInquilino } from '@/componentes/v5/inquilino/estilos';
import { PantallaV5, useVolver } from '@/componentes/v5/PantallaV5';
import { Titular } from '@/componentes/v5/Titular';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { fuentes, v5 } from '@/tema';
import { formatearFechaCorta } from '@/utilidades/fechas';

const TITULO = 'Mis contratos';
const RESPALDO = '/mi-panel';
const ESTADO_PAGO = { al_dia: 'AL_DIA', en_mora: 'EN_MORA', pendiente: 'PENDIENTE' } as const;

type Estado = ContratoInquilinoResumen['estado'];
/** Los que ya terminaron van al final (el servidor no manda los CANCELADO). */
const CERRADOS: readonly Estado[] = ['VENCIDO', 'TERMINADO_ANTICIPADAMENTE'];
const GRUPOS: { titulo: string; testID: string; incluye: (estado: Estado) => boolean }[] = [
  {
    titulo: 'Vigentes',
    testID: 'contratos-vigentes',
    incluye: (e) => e !== 'PROGRAMADO' && !CERRADOS.includes(e),
  },
  { titulo: 'Por empezar', testID: 'contratos-programados', incluye: (e) => e === 'PROGRAMADO' },
  { titulo: 'Cerrados', testID: 'contratos-cerrados', incluye: (e) => CERRADOS.includes(e) },
];

// Selector de contrato (v5, lista agrupada por estado): elegir uno lo deja seleccionado para el panel y el
// detalle, y vuelve. Cada grupo conserva el orden del servidor; el elegido lleva el punto y lo dice.
export default function MisContratos() {
  const router = useRouter();
  const { lista, contratoId, seleccionar } = useContratoSeleccionado();
  const volver = useVolver(RESPALDO);

  function elegir(id: string) {
    seleccionar(id);
    volver();
  }

  if (lista.data === undefined) {
    return (
      <PantallaV5 titulo={TITULO} respaldo={RESPALDO}>
        {lista.isPending ? (
          <>
            <Text style={estilosInquilino.parrafo}>Cargando tus contratos…</Text>
            <EsqueletoCarga filas={3} />
          </>
        ) : (
          <ErrorConReintento error={lista.error} onReintentar={() => void lista.refetch()} />
        )}
      </PantallaV5>
    );
  }

  const contratos = lista.data;
  return (
    <PantallaV5
      titulo={TITULO}
      respaldo={RESPALDO}
      pie={
        <Boton
          titulo="Agregar contrato con código"
          onPress={() => router.push('/agregar-contrato')}
        />
      }
    >
      {contratos.length === 0 ? (
        <EstadoVacio
          titulo="Aún no tienes contratos"
          detalle="Agrega tu contrato con el código que te dio tu arrendador."
        />
      ) : null}
      {GRUPOS.map(({ titulo, testID, incluye }) => {
        const delGrupo = contratos.filter((c) => incluye(c.estado));
        return delGrupo.length === 0 ? null : (
          <View key={testID} testID={testID}>
            <Titular nivel="seccion" style={estilos.grupo}>
              {titulo}
            </Titular>
            {delGrupo.map((c) => (
              <FilaContrato
                key={c.id}
                contrato={c}
                seleccionado={c.id === contratoId}
                onPress={() => elegir(c.id)}
              />
            ))}
          </View>
        );
      })}
    </PantallaV5>
  );
}

/**
 * Un contrato: "dirección · unidad", su estado (y, si el servidor lo manda, el de pago), ciudad y fechas. A la
 * derecha, el punto del elegido.
 */
function FilaContrato({
  contrato: c,
  seleccionado,
  onPress,
}: {
  contrato: ContratoInquilinoResumen;
  seleccionado: boolean;
  onPress: () => void;
}) {
  const pago = c.estado_pago ? ESTADOS_PAGO_CONTRATO[ESTADO_PAGO[c.estado_pago]] : null;
  return (
    <Pressable
      testID="fila-mi-contrato"
      accessibilityRole="button"
      accessibilityState={{ selected: seleccionado }}
      onPress={onPress}
      style={({ pressed }) => [estilos.fila, pressed && estilos.presionada]}
    >
      <View style={estilos.textos}>
        <Text
          style={estilosInquilino.fuerte}
        >{`${c.inmueble.direccion} · ${c.unidad.nombre}`}</Text>
        <View style={estilos.estados}>
          <Text style={estilos.estado}>{ESTADOS_CONTRATO[c.estado].etiqueta}</Text>
          {pago ? (
            <Text style={[estilos.estado, c.estado_pago === 'en_mora' && estilos.mora]}>
              {pago.etiqueta}
            </Text>
          ) : null}
        </View>
        <Text style={estilosInquilino.nota}>{c.inmueble.ciudad}</Text>
        <Cifra tamano={13}>
          {`${formatearFechaCorta(c.fecha_inicio)} – ${formatearFechaCorta(c.fecha_fin)}`}
        </Cifra>
        {seleccionado ? <Text style={estilos.elegido}>Seleccionado</Text> : null}
      </View>
      <Punto elegido={seleccionado} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  grupo: { marginBottom: 8 },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 72,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: v5.colores.divisor,
  },
  presionada: { opacity: 0.6 },
  textos: { flex: 1, minWidth: 0, gap: 3 },
  estados: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10 },
  estado: { fontFamily: fuentes.negrita, fontSize: 14, color: v5.colores.texto },
  mora: { color: v5.colores.ladrilloTexto },
  elegido: { fontFamily: fuentes.extranegrita, fontSize: 14, color: v5.colores.tinta },
});
