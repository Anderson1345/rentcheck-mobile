import { Stack } from 'expo-router';

import { OPCIONES_STACK } from '@/componentes/navegacion/opcionesStack';

// El acceso por rol lo protege el layout raíz (Stack.Protected). Las pestañas viven en (pestanas);
// el detalle y los formularios van en la pila, con encabezado y botón atrás.
export default function LayoutArrendador() {
  return (
    <Stack screenOptions={OPCIONES_STACK}>
      <Stack.Screen name="(pestanas)" options={{ headerShown: false }} />
      <Stack.Screen name="inmueble/nuevo" options={{ title: 'Nuevo inmueble' }} />
      {/* RD3: el detalle del inmueble dibuja su propia cabecera de tinta (con «← Inmuebles»). */}
      <Stack.Screen name="inmueble/[id]/index" options={{ headerShown: false }} />
      <Stack.Screen name="inmueble/[id]/editar" options={{ title: 'Editar inmueble' }} />
      <Stack.Screen name="inmueble/[id]/unidad/nueva" options={{ title: 'Nueva unidad' }} />
      <Stack.Screen name="inmueble/[id]/unidad/[unidadId]" options={{ title: 'Editar unidad' }} />
      {/* El editor dibuja su propio «Volver a la unidad». */}
      <Stack.Screen
        name="inmueble/[id]/unidad/[unidadId]/editar"
        options={{ headerShown: false }}
      />
      <Stack.Screen name="perfil" options={{ title: 'Mi perfil' }} />
      <Stack.Screen name="asistente-arrendador" options={{ headerShown: false }} />
      {/* RD2 (v2): Alertas, Ingresos y Revisar pago dibujan su propia cabecera (con «← Atrás»). */}
      <Stack.Screen name="alertas-arrendador" options={{ headerShown: false }} />
      <Stack.Screen name="ingresos" options={{ headerShown: false }} />
      {/* RD5-3: Cobrar dibuja su propia cabecera. */}
      <Stack.Screen name="cobrar" options={{ headerShown: false }} />
      <Stack.Screen name="contrato/nuevo" options={{ title: 'Nuevo contrato' }} />
      <Stack.Screen name="pago/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="mantenimiento/index" options={{ title: 'Mantenimiento' }} />
      <Stack.Screen name="mantenimiento/[id]" options={{ title: 'Solicitud' }} />
      {/* R2-B: el detalle dibuja su propia cabecera de tinta (con atrás). */}
      <Stack.Screen name="contrato/[id]/index" options={{ headerShown: false }} />
      <Stack.Screen name="contrato/[id]/documentos" options={{ title: 'Documentos' }} />
      <Stack.Screen name="contrato/[id]/acceso" options={{ title: 'Código de acceso' }} />
      {/* RD5: el cuaderno dibuja su propia cabecera (la foto de la unidad, con atrás). */}
      <Stack.Screen name="contrato/[id]/estado-cuenta" options={{ headerShown: false }} />
      {/* RD5-6: las acciones legales dibujan su propia cabecera de tinta (con atrás). */}
      <Stack.Screen name="contrato/[id]/incremento" options={{ headerShown: false }} />
      <Stack.Screen name="contrato/[id]/prorroga" options={{ headerShown: false }} />
      <Stack.Screen name="contrato/[id]/aviso" options={{ headerShown: false }} />
      <Stack.Screen name="contrato/[id]/terminacion" options={{ headerShown: false }} />
      <Stack.Screen name="contrato/[id]/corregir" options={{ title: 'Corregir datos' }} />
      <Stack.Screen
        name="contrato/[id]/corregir-inquilino"
        options={{ title: 'Corregir inquilino' }}
      />
      <Stack.Screen name="contrato/[id]/inventario" options={{ title: 'Inventario' }} />
      <Stack.Screen
        name="contrato/[id]/creado"
        options={{ title: 'Contrato creado', headerBackVisible: false, gestureEnabled: false }}
      />
    </Stack>
  );
}
