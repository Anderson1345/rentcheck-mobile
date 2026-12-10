import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorApi } from '@/api/cliente';
import { NoEncontradoContrato } from '@/componentes/contratos/AccionesContrato';
import { PantallaPila } from '@/componentes/PantallaPila';
import { ErrorConReintento } from '@/componentes/inquilino/PortalInquilino';
import { EsqueletoV2 } from '@/componentes/v2/EsqueletoV2';
import { BotonTexto } from '@/componentes/v5/BotonTexto';
import { Ceja } from '@/componentes/v5/Ceja';
import { Cifra } from '@/componentes/v5/Cifra';
import { FranjaFoto } from '@/componentes/v5/FranjaFoto';
import { DetallePeriodo } from '@/componentes/v5/pagos/DetallesCuaderno';
import { CuadernoPagos } from '@/componentes/v5/pagos/CuadernoPagos';
import { Titular } from '@/componentes/v5/Titular';
import { useContrato, useEstadoCuenta } from '@/consultas/contratos';
import { fotoDeUnidad, titularCuaderno } from '@/pagos/presentacion';
import { fuentes, v5 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaAbreviada } from '@/utilidades/fechas';

// Cuaderno de pagos del arrendador (rediseño v5, RD5-1): la foto de la unidad, quién es, una frase que
// resume cómo va («Al día hasta noviembre», «Debe 2 meses») y un renglón por mes que se abre en el sitio.
// La frase y los estados salen del estado de cuenta; la foto y las condiciones, del detalle del contrato (si
// este falla, el cuaderno se ve igual).
export default function EstadoCuenta() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const cuenta = useEstadoCuenta(id);
  const contrato = useContrato(id);
  const [refrescando, setRefrescando] = useState(false);
  const { data, isPending, error } = cuenta;
  const detalle = contrato.data;

  function volver() {
    if (router.canGoBack()) router.back();
    else router.replace('/contratos-arrendador');
  }

  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([cuenta.refetch(), contrato.refetch()]);
    } finally {
      setRefrescando(false);
    }
  }

  // La pantalla dibuja su propia cabecera (la foto de la unidad, con atrás); en cada estado hay cómo volver.
  const sinCabecera = <Stack.Screen options={{ headerShown: false }} />;

  if (error instanceof ErrorApi && error.status === 404) {
    return (
      <PantallaPila>
        {sinCabecera}
        <NoEncontradoContrato />
      </PantallaPila>
    );
  }

  if (data === undefined) {
    return (
      <PantallaPila>
        {sinCabecera}
        <BotonTexto titulo="Volver" icono="atras" onPress={volver} />
        {isPending ? (
          <EsqueletoV2 filas={4} />
        ) : (
          <ErrorConReintento error={error} onReintentar={() => void cuenta.refetch()} />
        )}
      </PantallaPila>
    );
  }

  const titular = titularCuaderno(data.periodos);
  const unidad = detalle?.unidad;
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      style={estilos.pantalla}
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={arrastrar} />}
      contentContainerStyle={{ paddingBottom: bottom + 32 }}
    >
      {sinCabecera}
      <FranjaFoto
        uri={fotoDeUnidad(detalle)}
        alto={210}
        descripcion={unidad ? `Foto de ${unidad.nombre}` : undefined}
        renovarUri={async () => fotoDeUnidad((await contrato.refetch()).data)}
        onAtras={volver}
        etiquetaAtras="Volver"
      />
      <View style={estilos.contenido}>
        {detalle && unidad ? <Ceja>{`${detalle.inquilino.nombre} · ${unidad.nombre}`}</Ceja> : null}
        <Titular color={titular.tono === 'mora' ? v5.colores.ladrilloTexto : undefined}>
          {titular.texto}
        </Titular>
        {detalle ? (
          <View style={estilos.condiciones}>
            <Text style={estilos.linea}>
              {'Paga '}
              <Cifra tamano={15} fuerte>
                {centavosAPesosTexto(detalle.canon_centavos)}
              </Cifra>
              {detalle.dia_pago ? ` el día ${detalle.dia_pago} de cada mes` : ' cada mes'}
            </Text>
            <Cifra tamano={13} color={v5.colores.texto}>
              {`Contrato ${formatearFechaAbreviada(detalle.fecha_inicio)} → ${formatearFechaAbreviada(detalle.fecha_fin)}`}
            </Cifra>
          </View>
        ) : null}
        <CuadernoPagos
          periodos={data.periodos}
          detalle={(p) => <DetallePeriodo periodo={p} contratoId={id} />}
        />
      </View>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v5.colores.crema },
  contenido: { paddingHorizontal: 22, gap: 8 },
  condiciones: { gap: 2, marginBottom: 18 },
  linea: { fontFamily: fuentes.media, fontSize: 15, lineHeight: 22, color: v5.colores.texto },
});
