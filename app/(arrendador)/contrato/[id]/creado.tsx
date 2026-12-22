import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { BackHandler, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CodigoAcceso } from '@/componentes/contratos/CodigoAcceso';
import { EsqueletoCarga } from '@/componentes/EsqueletoCarga';
import { Boton } from '@/componentes/v5/Boton';
import { BotonTexto } from '@/componentes/v5/BotonTexto';
import { Ceja } from '@/componentes/v5/Ceja';
import { primerNombre, REGLA_PRIMER_COBRO } from '@/componentes/v5/nuevo-contrato/textos';
import { ErrorConReintento } from '@/componentes/v5/ErrorConReintento';
import { PantallaV5 } from '@/componentes/v5/PantallaV5';
import { Titular } from '@/componentes/v5/Titular';
import { useContrato, useEstadoCuenta } from '@/consultas/contratos';
import { codigoExpirado } from '@/contratos/lectura';
import { fuentes, v5 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaLarga } from '@/utilidades/fechas';

// Contrato creado (v5, RD5-5): el código de acceso es el protagonista, con «Enviar por WhatsApp» (el menú
// de compartir de siempre), «Copiar» e «Ir a contratos». El primer cobro sale del estado de cuenta; si aún
// no hay períodos, se dice la regla, sin calcular fechas. El código no va a logs ni a mensajes de error.
export default function ContratoCreado() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: contrato, isPending, error, refetch } = useContrato(id);
  const cuenta = useEstadoCuenta(id);

  // El asistente ya no existe en la pila; Atrás (físico) lleva a Inmuebles, no a un paso viejo.
  useEffect(() => {
    const suscripcion = BackHandler.addEventListener('hardwareBackPress', () => {
      router.replace('/inmuebles');
      return true;
    });
    return () => suscripcion.remove();
  }, [router]);

  if (contrato === undefined) {
    return (
      <PantallaV5 titulo="Contrato creado" respaldo="/inmuebles">
        {isPending ? (
          <EsqueletoCarga filas={3} />
        ) : (
          <ErrorConReintento error={error} onReintentar={() => void refetch()} />
        )}
      </PantallaV5>
    );
  }

  const acceso = contrato.codigo_acceso;
  const expirado = acceso ? codigoExpirado(acceso.expira_en) : false;
  const vigente = acceso && !expirado ? acceso : null;
  const nombre = contrato.inquilino.nombre;
  const corto = primerNombre(nombre);
  const primero = [...(cuenta.data?.periodos ?? [])].sort((a, b) =>
    a.periodo.localeCompare(b.periodo),
  )[0];

  return (
    <View style={estilos.pantalla}>
      <ScrollView
        contentContainerStyle={[
          estilos.contenido,
          { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 },
        ]}
      >
        <Ceja>{`Contrato creado · ${contrato.unidad.nombre}`}</Ceja>
        <Titular tamano={32}>
          {vigente ? `Ahora mándale su código a ${corto}` : `El contrato de ${corto} quedó listo`}
        </Titular>
        {contrato.estado === 'PROGRAMADO' ? (
          <Text style={estilos.destacado}>
            {`Queda programado desde el ${formatearFechaLarga(contrato.fecha_inicio)}.`}
          </Text>
        ) : null}

        {acceso ? (
          <CodigoAcceso acceso={acceso} nombreInquilino={nombre} conQr={false} duracion="7 días" />
        ) : null}
        {expirado ? (
          <Text style={estilos.texto}>Abre el contrato para generar uno nuevo.</Text>
        ) : null}

        {cuenta.isPending ? null : (
          <Text style={estilos.cobro}>
            {primero
              ? `Primer cobro: ${formatearFechaLarga(primero.fechaLimite)} · ${centavosAPesosTexto(primero.canonVigenteCentavos)}`
              : REGLA_PRIMER_COBRO}
          </Text>
        )}

        <Boton
          titulo="Ir a contratos"
          variante="linea"
          onPress={() => router.replace('/contratos-arrendador')}
        />
        <View style={estilos.enlaces}>
          <BotonTexto
            titulo="Ver contrato"
            onPress={() => router.replace({ pathname: '/contrato/[id]', params: { id } })}
          />
          <BotonTexto
            titulo="Hacer inventario"
            icono="camara"
            onPress={() =>
              router.push({ pathname: '/contrato/[id]/inventario', params: { id: contrato.id } })
            }
          />
        </View>
      </ScrollView>
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v5.colores.crema },
  contenido: { paddingHorizontal: 20, gap: 14 },
  texto: { fontFamily: fuentes.media, fontSize: 15, lineHeight: 22, color: v5.colores.texto },
  destacado: { fontFamily: fuentes.extranegrita, fontSize: 15, color: v5.colores.tinta },
  cobro: {
    fontFamily: fuentes.seminegrita,
    fontSize: 15,
    lineHeight: 22,
    color: v5.colores.tinta,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: v5.colores.divisor,
    paddingVertical: 12,
  },
  enlaces: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 },
});
