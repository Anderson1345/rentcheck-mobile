import * as Clipboard from 'expo-clipboard';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { mensajeDeError } from '@/api/errores';
import { Aviso } from '@/componentes/Aviso';
import { Boton as BotonBase } from '@/componentes/Boton';
import { EsqueletoCarga } from '@/componentes/EsqueletoCarga';
import { PantallaPila } from '@/componentes/PantallaPila';
import { Boton } from '@/componentes/v5/Boton';
import { BotonTexto } from '@/componentes/v5/BotonTexto';
import { Ceja } from '@/componentes/v5/Ceja';
import { TarjetaCodigo } from '@/componentes/v5/nuevo-contrato/TarjetaCodigo';
import {
  mensajeDeCodigo,
  primerNombre,
  REGLA_PRIMER_COBRO,
} from '@/componentes/v5/nuevo-contrato/textos';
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
  const [copia, setCopia] = useState<'copiado' | 'error' | null>(null);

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
      <PantallaPila>
        {isPending ? (
          <EsqueletoCarga filas={3} />
        ) : (
          <>
            <Aviso mensaje={mensajeDeError(error)} />
            <BotonBase
              titulo="Reintentar"
              variante="secundario"
              ancho="completo"
              onPress={() => void refetch()}
            />
          </>
        )}
      </PantallaPila>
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

  // Se copia SOLO el texto del código. Si falla, el aviso no repite el código.
  async function copiar(codigo: string) {
    try {
      await Clipboard.setStringAsync(codigo);
      setCopia('copiado');
    } catch {
      setCopia('error');
    }
  }

  return (
    <View style={estilos.pantalla}>
      <Stack.Screen options={{ headerShown: false }} />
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

        {vigente ? (
          <>
            <TarjetaCodigo codigo={vigente.codigo} />
            <Text style={estilos.texto}>
              {`Sirve hasta el ${formatearFechaLarga(vigente.expira_en)} (7 días). Con él, ${nombre} ve su contrato y reporta pagos.`}
            </Text>
            <Boton
              titulo="Enviar por WhatsApp"
              icono="compartir"
              onPress={() =>
                void Share.share({
                  message: mensajeDeCodigo(nombre, vigente.codigo, vigente.expira_en),
                })
              }
            />
            <Boton
              titulo="Copiar código"
              icono="copiar"
              variante="linea"
              onPress={() => void copiar(vigente.codigo)}
            />
            {copia ? (
              <Text
                accessibilityLiveRegion="polite"
                style={copia === 'error' ? estilos.error : estilos.destacado}
              >
                {copia === 'copiado' ? 'Copiado' : 'No pudimos copiar el código.'}
              </Text>
            ) : null}
          </>
        ) : null}
        {expirado ? (
          <>
            <Text style={estilos.error}>Este código expiró.</Text>
            <Text style={estilos.texto}>Abre el contrato para generar uno nuevo.</Text>
          </>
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
  error: { fontFamily: fuentes.negrita, fontSize: 15, color: v5.colores.ladrilloTexto },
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
