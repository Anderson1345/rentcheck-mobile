import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { type ReactNode, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { PanelArrendador } from '../../../api/panel';
import { usePagos } from '../../../consultas/pagos';
import { type ClaveTarea, colaDeTareas } from '../../../inicio/cola';
import { plural } from '../../../panel/presentacion';
import { v5 } from '../../../tema';
import { Ventana } from '../../v2/Ventana';
import { Ceja } from '../Ceja';
import { EstadoVacio } from '../EstadoVacio';
import { FilaCola } from '../FilaCola';
import { IconoV5, type NombreIconoV5 } from '../iconos/IconoV5';
import { Titular } from '../Titular';

const ICONOS: Record<Exclude<ClaveTarea, 'comprobantes' | 'cobrar'>, NombreIconoV5> = {
  solicitudes: 'mantenimiento',
  terminaciones: 'documento',
  incrementos: 'pagos',
  porVencer: 'calendario',
};

/** La cola de tareas: una fila numerada por cada cosa que pide hacer algo. */
export function PorHacer({ panel }: { panel: PanelArrendador }) {
  const router = useRouter();
  const tareas = colaDeTareas(panel);
  return (
    <View testID="por-hacer">
      <View style={estilos.encabezado}>
        <Titular nivel="seccion" tamano={26}>
          Por hacer
        </Titular>
        {tareas.length > 0 ? (
          <Ceja>{`${tareas.length} ${plural(tareas.length, 'pendiente', 'pendientes')}`}</Ceja>
        ) : null}
      </View>
      {tareas.length === 0 ? (
        <EstadoVacio titulo="Nada pendiente por hoy" />
      ) : (
        tareas.map((tarea, indice) => {
          let objeto: ReactNode;
          if (tarea.clave === 'comprobantes') objeto = <Miniaturas />;
          else if (tarea.clave === 'cobrar') objeto = <Vencidas contratos={panel.mora.contratos} />;
          return (
            <FilaCola
              key={tarea.clave}
              testID={`tarea-${tarea.clave}`}
              numero={indice + 1}
              titulo={tarea.titulo}
              subtitulo={tarea.detalle ?? undefined}
              distintivo={tarea.urgentes ?? undefined}
              objeto={objeto}
              icono={
                tarea.clave === 'comprobantes' || tarea.clave === 'cobrar'
                  ? undefined
                  : ICONOS[tarea.clave]
              }
              onPress={() => router.push(tarea.destino)}
            />
          );
        })
      )}
    </View>
  );
}

/** Las dos primeras fotos de comprobantes por revisar. La URL firmada solo vive en memoria. */
function Miniaturas() {
  const { data } = usePagos('PENDIENTE');
  const [rotas, setRotas] = useState<string[]>([]);
  const fotos = (data ?? [])
    .filter(
      (p) =>
        p.comprobante_tipo === 'IMAGEN' && p.comprobante_url && !rotas.includes(p.comprobante_url),
    )
    .slice(0, 2);
  if (fotos.length === 0) {
    return (
      <View style={estilos.mosaico}>
        <IconoV5 nombre="comprobante" color={v5.colores.ambar} />
      </View>
    );
  }
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={estilos.pila}
    >
      {fotos.map((pago, i) => (
        <Image
          key={pago.id}
          testID="miniatura-comprobante"
          source={{ uri: pago.comprobante_url as string }}
          contentFit="cover"
          cachePolicy="memory"
          onError={() => setRotas((antes) => [...antes, pago.comprobante_url as string])}
          style={[estilos.miniatura, i === 0 ? estilos.delante : estilos.detras]}
        />
      ))}
    </View>
  );
}

/** Ventanas de ladrillo: una por contrato en mora, hasta tres. */
function Vencidas({ contratos }: { contratos: number }) {
  return (
    <View style={estilos.mosaico}>
      <View style={estilos.ventanas}>
        {Array.from({ length: Math.min(contratos, 3) }, (_, i) => (
          <Ventana key={i} estado="mora" tamano="lista" marca />
        ))}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  encabezado: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  mosaico: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: v5.colores.tinta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ventanas: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  pila: { width: 56, height: 62 },
  miniatura: {
    position: 'absolute',
    width: 40,
    height: 54,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: v5.colores.divisor,
    backgroundColor: v5.colores.papel,
  },
  delante: { left: 4, top: 6, zIndex: 1, transform: [{ rotate: '-4deg' }] },
  detras: { left: 14, top: 2, transform: [{ rotate: '7deg' }] },
});
