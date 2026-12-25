import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { PagoRespuesta } from '../../../api/pagos';
import type { PanelArrendador } from '../../../api/panel';
import { usePorDecidir } from '../../../consultas/decidir';
import { usePagos } from '../../../consultas/pagos';
import { type ClaveTarea, colaDeTareas, type Tarea } from '../../../inicio/cola';
import { primerNombre } from '../../../pagos/presentacion';
import { v6 } from '../../../tema';
import { Boton } from '../Boton';
import { Dibujo } from '../Dibujo';
import type { NombreDibujo } from '../dibujos';
import { AvisoV6, Fila, PendientePrincipal } from '../Listas';
import { Lugar } from '../Lugar';
import { dibujoDeUnidad } from '../lugares';
import { Grupo } from '../Pantalla';
import { Seccion } from '../Textos';

const ASPECTO: Record<ClaveTarea, { dibujo: NombreDibujo; boton: string; detalle?: string }> = {
  comprobantes: { dibujo: 'recibo', boton: 'Revisar', detalle: 'Mira si la plata te llegó' },
  cobrar: { dibujo: 'monedas', boton: 'Cobrar', detalle: 'Empieza por quien debe más' },
  solicitudes: { dibujo: 'herramientas', boton: 'Ver los arreglos' },
  terminaciones: { dibujo: 'caja', boton: 'Ver la terminación' },
  incrementos: { dibujo: 'grafica', boton: 'Subir el arriendo' },
  desacuerdos: { dibujo: 'balanza', boton: 'Ver las dos versiones' },
  reclamos: { dibujo: 'chat', boton: 'Responder' },
  partes: { dibujo: 'monedas', boton: 'Ver si llegó' },
  servicios: { dibujo: 'factura', boton: 'Ver y confirmar' },
  decidir: { dibujo: 'calendario', boton: 'Ver cuáles' },
  porVencer: { dibujo: 'calendario', boton: 'Ver los contratos' },
};

/** Lo que pide hacer algo hoy: lo primero con su botón, y lo demás en filas. */
export function HoyTeToca({ panel }: { panel: PanelArrendador }) {
  const router = useRouter();
  const { contratos_por_vencer: porVencer, contratos_por_decidir: porDecidir } = panel.pendientes;
  // Solo si podrían repetirse hace falta saber cuáles son.
  const decidir = usePorDecidir(porVencer.cantidad > 0 && (porDecidir?.cantidad ?? 0) > 0).data;
  const [primera, ...resto] = colaDeTareas(
    panel,
    new Set(Array.isArray(decidir) ? decidir.map((c) => c.contrato_id) : []),
  );
  return (
    <Grupo testID="por-hacer">
      <Seccion>Hoy te toca</Seccion>
      {primera === undefined ? (
        <AvisoV6
          dibujo="medalla"
          titulo="Nada pendiente por hoy"
          texto="Te avisamos cuando alguien pague o pida un arreglo."
        />
      ) : primera.clave === 'comprobantes' ? (
        <RevisarPagos tarea={primera} />
      ) : (
        <Primera
          tarea={primera}
          // Al lado de una cifra de plata no va ningún dibujo.
          imagen={
            primera.clave === 'cobrar' ? null : (
              <Dibujo nombre={ASPECTO[primera.clave].dibujo} tamano={72} />
            )
          }
        />
      )}
      {resto.map((tarea) => (
        <Fila
          key={tarea.clave}
          testID={`tarea-${tarea.clave}`}
          dibujo={ASPECTO[tarea.clave].dibujo}
          titulo={tarea.titulo}
          detalle={tarea.urgentes ?? tarea.detalle ?? undefined}
          tono={tarea.urgentes ? 'rojo' : 'apoyo'}
          onPress={() => router.push(tarea.destino)}
        />
      ))}
    </Grupo>
  );
}

function Primera({
  tarea,
  detalle,
  imagen,
}: {
  tarea: Tarea;
  detalle?: string;
  imagen?: ReactNode;
}) {
  const router = useRouter();
  const { boton, detalle: detalleBoton } = ASPECTO[tarea.clave];
  return (
    <PendientePrincipal
      testID={`tarea-${tarea.clave}`}
      titulo={tarea.titulo}
      detalle={detalle ?? tarea.urgentes ?? tarea.detalle ?? undefined}
      imagen={imagen}
    >
      <Boton titulo={boton} detalle={detalleBoton} onPress={() => router.push(tarea.destino)} />
    </PendientePrincipal>
  );
}

/** «De Andrés y Natalia»; con más de dos, «De Andrés, Natalia y otros». */
function deQuienes(pagos: readonly PagoRespuesta[]): string | undefined {
  const nombres = [
    ...new Set(pagos.map((p) => primerNombre(p.contrato.inquilino.nombre)).filter(Boolean)),
  ];
  if (nombres.length === 0) return undefined;
  if (nombres.length === 1) return `De ${nombres[0]}`;
  if (nombres.length === 2) return `De ${nombres[0]} y ${nombres[1]}`;
  return `De ${nombres[0]}, ${nombres[1]} y ${nombres.length - 2} más`;
}

/** Los comprobantes por revisar, con los dos primeros lugares. Las fotos solo viven en memoria. */
function RevisarPagos({ tarea }: { tarea: Tarea }) {
  const { data } = usePagos('PENDIENTE');
  const lugares = [
    ...new Map((data ?? []).map((p) => [p.contrato.unidad.id, p.contrato.unidad])).values(),
  ].slice(0, 2);
  return (
    <Primera
      tarea={tarea}
      detalle={data ? deQuienes(data) : undefined}
      imagen={
        lugares.length > 0 ? (
          <View style={estilos.lugares}>
            {lugares.map((u, i) => (
              <Lugar
                key={u.id}
                uri={u.foto_principal_url}
                dibujo={dibujoDeUnidad(u.tipo, i)}
                tamano={72}
                style={[estilos.lugar, i > 0 && estilos.encima]}
              />
            ))}
          </View>
        ) : (
          <Dibujo nombre="recibo" tamano={72} />
        )
      }
    />
  );
}

const estilos = StyleSheet.create({
  lugares: { flexDirection: 'row' },
  lugar: { borderWidth: 3, borderColor: v6.colores.fondo },
  encima: { marginLeft: -22 },
});
