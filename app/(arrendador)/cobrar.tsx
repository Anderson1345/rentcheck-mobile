import { useQueries } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { obtenerContrato, obtenerEstadoCuenta } from '@/api/contratos';
import { puedeContactar } from '@/cobro/horario';
import {
  AvisoFueraDeHorario,
  NotaRecordatorio,
  useAhora,
} from '@/componentes/cobro/BotonRecordatorio';
import { ErrorConReintento } from '@/componentes/v5/ErrorConReintento';
import { EsqueletoV2 } from '@/componentes/v2/EsqueletoV2';
import { Ceja } from '@/componentes/v5/Ceja';
import { EstadoVacio } from '@/componentes/v5/EstadoVacio';
import { BotonAtras } from '@/componentes/v5/inicio/BotonAtras';
import { FilaMoroso } from '@/componentes/v5/inicio/FilaMoroso';
import { Titular } from '@/componentes/v5/Titular';
import { clavesContratos, STALE_TIME_CONTRATOS_MS } from '@/consultas/contratos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { usePanelArrendador } from '@/consultas/panel';
import {
  abrioWhatsApp,
  marcaDeFila,
  mesesVencidos,
  noAbrio,
  RECORRIDO_INICIAL,
  textoContratosVencidos,
  textoTope,
  volvio,
} from '@/inicio/cobrar';
import { fuentes, v5 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';

/** El Panel entrega como máximo 10 morosos (G-9). */
const MAXIMO = 10;

// Cobrar (rediseño v5, RD5-3): los contratos con saldo vencido, en el orden del servidor (más deuda
// primero). El total y los conteos son del Panel; los meses salen del estado de cuenta y el teléfono del
// detalle de cada contrato. Escribir y llamar siguen las reglas de src/cobro. La app no sabe si el mensaje
// salió: al volver solo marca que abrió WhatsApp y señala la fila que sigue, sin guardar nada.
export default function Cobrar() {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const consulta = usePanelArrendador();
  const { data: panel } = consulta;
  useRefrescarAlEnfocar(consulta);
  const ahora = useAhora();
  const morosos = panel?.morosos.slice(0, MAXIMO) ?? [];
  const contratos = useQueries({
    queries: morosos.map((m) => ({
      queryKey: clavesContratos.detalle(m.contrato_id),
      queryFn: () => obtenerContrato(m.contrato_id),
      staleTime: STALE_TIME_CONTRATOS_MS,
    })),
  });
  const cuentas = useQueries({
    queries: morosos.map((m) => ({
      queryKey: clavesContratos.estadoCuenta(m.contrato_id),
      queryFn: () => obtenerEstadoCuenta(m.contrato_id),
      staleTime: STALE_TIME_CONTRATOS_MS,
    })),
  });
  const [recorrido, setRecorrido] = useState(RECORRIDO_INICIAL);
  const [refrescando, setRefrescando] = useState(false);

  useEffect(() => {
    const suscripcion = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') setRecorrido(volvio);
    });
    return () => suscripcion.remove();
  }, []);

  function volver() {
    if (router.canGoBack()) router.back();
    else router.replace('/panel' as Href);
  }

  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([consulta, ...contratos, ...cuentas].map((c) => c.refetch()));
    } finally {
      setRefrescando(false);
    }
  }

  const ids = morosos.map((m) => m.contrato_id);
  const tope = panel ? textoTope(panel.mora.contratos, morosos.length) : null;
  const hayContactos = contratos.some((c) => c.data !== undefined);
  const anioActual = Number(panel?.calculado_para.slice(0, 4));

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      style={estilos.pantalla}
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={arrastrar} />}
      contentContainerStyle={{ paddingTop: top + 8, paddingBottom: bottom + 32 }}
    >
      <View style={estilos.encabezado}>
        <BotonAtras onPress={volver} />
        <Ceja style={estilos.ceja}>Por cobrar</Ceja>
        {panel && morosos.length > 0 ? (
          <>
            <Titular tamano={40} color={v5.colores.ladrilloTexto}>
              {centavosAPesosTexto(panel.mora.total_centavos)}
            </Titular>
            <Text style={estilos.texto}>{textoContratosVencidos(panel.mora.contratos)}</Text>
            {tope ? <Text style={estilos.texto}>{tope}</Text> : null}
            {puedeContactar(ahora) ? null : <AvisoFueraDeHorario />}
          </>
        ) : null}
      </View>

      {panel === undefined ? (
        <View style={estilos.relleno}>
          {consulta.isPending ? (
            <EsqueletoV2 filas={3} />
          ) : (
            <ErrorConReintento
              error={consulta.error}
              onReintentar={() => void consulta.refetch()}
            />
          )}
        </View>
      ) : morosos.length === 0 ? (
        <EstadoVacio titulo="Nadie tiene saldo vencido" style={estilos.relleno} />
      ) : (
        <>
          {morosos.map((m, i) => (
            <FilaMoroso
              key={m.contrato_id}
              moroso={m}
              detalle={contratos[i]?.data}
              meses={mesesVencidos(cuentas[i]?.data?.periodos ?? [], anioActual)}
              ahora={ahora}
              marca={marcaDeFila(recorrido, ids, m.contrato_id)}
              onAbriendo={() => setRecorrido((r) => abrioWhatsApp(r, m.contrato_id))}
              onNoAbrio={() => setRecorrido(noAbrio)}
              onVerPagos={() =>
                router.push({
                  pathname: '/contrato/[id]/estado-cuenta',
                  params: { id: m.contrato_id },
                })
              }
            />
          ))}
          {hayContactos ? (
            <View style={estilos.relleno}>
              <NotaRecordatorio />
            </View>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v5.colores.crema },
  encabezado: { paddingHorizontal: 22, paddingBottom: 16, gap: 4 },
  ceja: { marginTop: 12 },
  texto: { fontFamily: fuentes.media, fontSize: 15, lineHeight: 22, color: v5.colores.texto },
  relleno: { paddingHorizontal: 22, paddingVertical: 12 },
});
