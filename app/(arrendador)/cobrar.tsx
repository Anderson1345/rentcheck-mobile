import { type Href, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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

// Cobrar: los contratos con saldo vencido, en el orden del servidor (más deuda primero).
// El total, los conteos, los meses y el teléfono salen del Panel. Escribir y llamar siguen las reglas
// de src/cobro. Al volver solo se marca que abrió WhatsApp y se señala la fila que sigue.
export default function Cobrar() {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const consulta = usePanelArrendador();
  const { data: panel } = consulta;
  useRefrescarAlEnfocar(consulta);
  const ahora = useAhora();
  const morosos = panel?.morosos ?? [];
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
      await consulta.refetch();
    } finally {
      setRefrescando(false);
    }
  }

  const ids = morosos.map((m) => m.contrato_id);
  const tope = panel ? textoTope(panel.mora.contratos, morosos.length) : null;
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
          {morosos.map((m) => (
            <FilaMoroso
              key={m.contrato_id}
              moroso={m}
              meses={mesesVencidos(m.periodos_detalle, anioActual)}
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
          <View style={estilos.relleno}>
            <NotaRecordatorio />
          </View>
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
