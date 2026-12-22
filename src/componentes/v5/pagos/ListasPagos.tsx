// Las tres listas de la pestaña Pagos del arrendador (rediseño v5, RD5-1): Por revisar (la cola de
// comprobantes), Por inquilino (el estado de cada contrato activo, con sus últimos meses como ventanas) y
// Rechazados (qué pasó después con cada mes). Todo sale de lo que responde la API: el estado del mes de
// un rechazado, de `periodo_cuenta` del propio pago; el de cada inquilino, de su estado de cuenta.
import { useQueries } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { obtenerEstadoCuenta } from '../../../api/contratos';
import type { PagoRespuesta } from '../../../api/pagos';
import {
  clavesContratos,
  STALE_TIME_CONTRATOS_MS,
  useContratos,
} from '../../../consultas/contratos';
import { usePagos } from '../../../consultas/pagos';
import { mesDePeriodo } from '../../../contratos/acciones';
import {
  diaMesCorto,
  inicialDeMes,
  mesesRecientes,
  textoPeriodoDeRechazado,
  titularCuaderno,
  ventanaDelMes,
} from '../../../pagos/presentacion';
import { textoMotivoRechazo } from '../../../pagos/reglas';
import { fuentes, v5 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { ErrorConReintento } from '../ErrorConReintento';
import { EsqueletoV2 } from '../../v2/EsqueletoV2';
import { Ventana } from '../../v2/Ventana';
import { BotonTexto } from '../BotonTexto';
import { Cifra } from '../Cifra';
import { EstadoVacio } from '../EstadoVacio';
import { FilaCola } from '../FilaCola';

/** Con más contratos activos que esto, la pestaña pide el estado de cuenta de los primeros y manda a Contratos. */
export const MAXIMO_INQUILINOS_EN_PAGOS = 12;
const MESES_EN_FILA = 6;

function Cargando() {
  return (
    <View style={estilos.bloque}>
      <EsqueletoV2 filas={3} />
    </View>
  );
}

// ---- Por revisar ----

function MiniaturaComprobante({ pago }: { pago: PagoRespuesta }) {
  if (pago.comprobante_tipo !== 'IMAGEN' || !pago.comprobante_url) return null;
  return (
    // En memoria, nunca en disco: la URL firmada es sensible y caduca.
    <Image
      source={{ uri: pago.comprobante_url }}
      cachePolicy="memory"
      contentFit="cover"
      accessible={false}
      style={estilos.miniatura}
    />
  );
}

function FilaPorRevisar({ pago, numero }: { pago: PagoRespuesta; numero: number }) {
  const router = useRouter();
  const { inquilino, unidad } = pago.contrato;
  const mesYUnidad = `${mesDePeriodo(pago.periodo)} · ${unidad.nombre}`;
  const monto = centavosAPesosTexto(pago.monto_centavos);
  const llego = `llegó el ${diaMesCorto(pago.creado_en)}`;
  const miniatura = <MiniaturaComprobante pago={pago} />;
  const conMiniatura = pago.comprobante_tipo === 'IMAGEN' && Boolean(pago.comprobante_url);
  return (
    <FilaCola
      testID="fila-pago"
      numero={numero}
      titulo={inquilino.nombre}
      subtitulo={
        <>
          <Text>{mesYUnidad}</Text>
          {'\n'}
          <Cifra tamano={14} fuerte>
            {monto}
          </Cifra>
          <Text>{` · ${llego}`}</Text>
        </>
      }
      accessibilityLabel={`${inquilino.nombre}, ${mesYUnidad}, ${monto}, ${llego}`}
      objeto={conMiniatura ? miniatura : undefined}
      icono={conMiniatura ? undefined : 'documento'}
      onPress={() => router.push({ pathname: '/pago/[id]', params: { id: pago.id } })}
    />
  );
}

export function ListaPorRevisar({ consulta }: { consulta: ReturnType<typeof usePagos> }) {
  if (consulta.data === undefined) {
    return consulta.isPending ? (
      <Cargando />
    ) : (
      <View style={estilos.bloque}>
        <ErrorConReintento error={consulta.error} onReintentar={() => void consulta.refetch()} />
      </View>
    );
  }
  if (consulta.data.length === 0) {
    return (
      <EstadoVacio
        style={estilos.bloque}
        titulo="No hay comprobantes por revisar"
        detalle="Cuando un inquilino reporte un pago, aparecerá aquí para que lo apruebes o lo rechaces."
      />
    );
  }
  return (
    <View testID="lista-por-revisar">
      {consulta.data.map((p, i) => (
        <FilaPorRevisar key={p.id} pago={p} numero={i + 1} />
      ))}
    </View>
  );
}

// ---- Por inquilino ----

export function ListaPorInquilino() {
  const router = useRouter();
  const contratos = useContratos();
  const activos = (contratos.data ?? []).filter((c) => c.estado === 'ACTIVO');
  const visibles = activos.slice(0, MAXIMO_INQUILINOS_EN_PAGOS);
  const restantes = activos.length - visibles.length;
  const cuentas = useQueries({
    queries: visibles.map((c) => ({
      queryKey: clavesContratos.estadoCuenta(c.id),
      queryFn: () => obtenerEstadoCuenta(c.id),
      staleTime: STALE_TIME_CONTRATOS_MS,
    })),
  });

  if (contratos.data === undefined) {
    return contratos.isPending ? (
      <Cargando />
    ) : (
      <View style={estilos.bloque}>
        <ErrorConReintento error={contratos.error} onReintentar={() => void contratos.refetch()} />
      </View>
    );
  }
  if (activos.length === 0) {
    return (
      <EstadoVacio
        style={estilos.bloque}
        titulo="No hay contratos activos"
        detalle="Cuando tengas un contrato activo, verás aquí cómo va el pago de cada inquilino."
      />
    );
  }

  // Los mismos meses para todos: las ventanas de cada fila quedan debajo de la inicial de su mes.
  const meses = mesesRecientes(
    cuentas.map((q) => q.data?.periodos ?? []),
    MESES_EN_FILA,
  );

  return (
    <View testID="lista-por-inquilino">
      <View testID="meses-cabecera" accessibilityElementsHidden style={estilos.cabeceraMeses}>
        {meses.map((dia) => (
          <Text key={dia} style={estilos.inicialMes}>
            {inicialDeMes(dia)}
          </Text>
        ))}
      </View>
      {visibles.map((c, i) => {
        const cuenta = cuentas[i];
        const periodos = cuenta?.data?.periodos;
        const titular = periodos ? titularCuaderno(periodos) : null;
        const nombre = c.inquilino.nombre;
        const texto =
          titular?.texto ?? (cuenta?.isError ? 'No pudimos cargar su estado' : 'Cargando…');
        return (
          <Pressable
            key={c.id}
            testID="fila-inquilino"
            accessibilityRole="button"
            accessibilityLabel={`${nombre}, ${c.unidad.nombre}. ${texto}`}
            onPress={() =>
              router.push({ pathname: '/contrato/[id]/estado-cuenta', params: { id: c.id } })
            }
            style={({ pressed }) => [estilos.filaInquilino, pressed && estilos.presionada]}
          >
            <View style={estilos.textosInquilino}>
              <Text style={estilos.nombre} numberOfLines={1}>
                {nombre}
              </Text>
              <Text style={estilos.unidad} numberOfLines={1}>
                {c.unidad.nombre}
              </Text>
              <Text
                style={[
                  estilos.estadoTexto,
                  titular?.tono === 'mora' && { color: v5.colores.ladrilloTexto },
                ]}
              >
                {texto}
              </Text>
            </View>
            <View style={estilos.ventanas}>
              {periodos
                ? meses.map((dia) => (
                    <Ventana key={dia} estado={ventanaDelMes(periodos, dia)} tamano="resumen" />
                  ))
                : null}
            </View>
          </Pressable>
        );
      })}
      {restantes > 0 ? (
        <View style={estilos.masContratos}>
          <Text style={estilos.unidad}>{`y ${restantes} más`}</Text>
          <BotonTexto
            titulo={`y ${restantes} más · Ver en Contratos`}
            icono="flecha"
            iconoAlFinal
            onPress={() => router.push('/contratos-arrendador')}
          />
        </View>
      ) : null}
    </View>
  );
}

// ---- Rechazados ----

function FilaRechazado({ pago }: { pago: PagoRespuesta }) {
  const router = useRouter();
  const { inquilino, unidad } = pago.contrato;
  const { motivo, mensaje } = textoMotivoRechazo(pago.motivo_rechazo, pago.mensaje_rechazo);
  const razon = motivo ?? mensaje;
  const quien = `${inquilino.nombre} · ${unidad.nombre}`;
  const mesYMonto = `${mesDePeriodo(pago.periodo)} · ${centavosAPesosTexto(pago.monto_centavos)}`;
  const despues = textoPeriodoDeRechazado(pago.periodo_cuenta);
  return (
    <Pressable
      testID="fila-rechazado"
      accessibilityRole="button"
      accessibilityLabel={[quien, mesYMonto, razon ? `Motivo: ${razon}` : null, despues]
        .filter(Boolean)
        .join('. ')}
      onPress={() => router.push({ pathname: '/pago/[id]', params: { id: pago.id } })}
      style={({ pressed }) => [estilos.filaRechazado, pressed && estilos.presionada]}
    >
      <Ventana estado="rechazado" tamano="resumen" />
      <View style={estilos.textosInquilino}>
        <Text style={estilos.nombre} numberOfLines={2}>
          {quien}
        </Text>
        <Text style={estilos.unidad}>{mesYMonto}</Text>
        {razon ? <Text style={estilos.motivo}>{`Motivo: ${razon}`}</Text> : null}
        {motivo && mensaje ? <Text style={estilos.unidad}>{mensaje}</Text> : null}
        <Text style={estilos.estadoTexto}>{despues}</Text>
      </View>
    </Pressable>
  );
}

export function ListaRechazados() {
  const consulta = usePagos('RECHAZADO');
  if (consulta.data === undefined) {
    return consulta.isPending ? (
      <Cargando />
    ) : (
      <View style={estilos.bloque}>
        <ErrorConReintento error={consulta.error} onReintentar={() => void consulta.refetch()} />
      </View>
    );
  }
  if (consulta.data.length === 0) {
    return (
      <EstadoVacio
        style={estilos.bloque}
        titulo="No hay pagos rechazados"
        detalle="Los comprobantes que rechaces quedan aquí, con su motivo."
      />
    );
  }
  return (
    <View testID="lista-rechazados">
      {consulta.data.map((p) => (
        <FilaRechazado key={p.id} pago={p} />
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  bloque: { marginTop: 18 },
  miniatura: { width: 56, height: 56, borderRadius: 12, backgroundColor: v5.colores.segmentoFondo },
  presionada: { opacity: 0.7 },
  cabeceraMeses: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 6,
    paddingTop: 8,
  },
  inicialMes: {
    width: 22,
    textAlign: 'center',
    fontFamily: fuentes.negrita,
    fontSize: 13,
    color: v5.colores.textoTer,
  },
  filaInquilino: {
    minHeight: 80,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: v5.colores.divisor,
  },
  filaRechazado: {
    minHeight: 80,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: v5.colores.divisor,
  },
  textosInquilino: { flex: 1, minWidth: 0, gap: 2 },
  nombre: { fontFamily: fuentes.extranegrita, fontSize: 17, color: v5.colores.tinta },
  unidad: { fontFamily: fuentes.media, fontSize: 14, lineHeight: 20, color: v5.colores.texto },
  motivo: { fontFamily: fuentes.negrita, fontSize: 14, lineHeight: 20, color: v5.colores.tinta },
  estadoTexto: {
    fontFamily: fuentes.negrita,
    fontSize: 14,
    lineHeight: 20,
    color: v5.colores.texto,
  },
  ventanas: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  masContratos: { paddingTop: 12, gap: 2 },
});
