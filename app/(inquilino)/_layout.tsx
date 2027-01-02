import { Stack } from 'expo-router';

import { useOpcionesStack } from '@/componentes/navegacion/opcionesStack';
import { PuertaPolitica } from '@/componentes/v6/cuenta/PuertaPolitica';
import { clavePerfilInquilino, usePerfilInquilino } from '@/consultas/inquilino';
import { ContratoSeleccionadoProvider } from '@/inquilino/ContratoSeleccionado';

// El acceso por rol lo protege el layout raíz (Stack.Protected). Las pestañas viven en (pestanas);
// el resto va en la pila y pone su propia cabecera (título y volver). El contrato seleccionado se comparte
// con todas las pantallas del grupo y se pierde al salir de él.
export default function LayoutInquilino() {
  const opciones = useOpcionesStack();
  const perfil = usePerfilInquilino().data;
  return (
    <PuertaPolitica
      rol="inquilino"
      requiere={perfil?.requiere_aceptar_politica}
      clavePerfil={clavePerfilInquilino}
    >
      <ContratoSeleccionadoProvider>
        <Stack screenOptions={opciones}>
          <Stack.Screen name="(pestanas)" options={{ headerShown: false }} />
          <Stack.Screen name="mis-contratos" options={{ headerShown: false }} />
          <Stack.Screen name="mis-arriendos" options={{ headerShown: false }} />
          <Stack.Screen name="mi-arriendo/nuevo" options={{ headerShown: false }} />
          <Stack.Screen name="mi-arriendo/[id]/index" options={{ headerShown: false }} />
          <Stack.Screen name="mi-arriendo/[id]/editar" options={{ headerShown: false }} />
          <Stack.Screen name="mi-arriendo/[id]/pagos" options={{ headerShown: false }} />
          <Stack.Screen name="mi-arriendo/[id]/mes" options={{ headerShown: false }} />
          <Stack.Screen name="mi-arriendo/[id]/pago" options={{ headerShown: false }} />
          <Stack.Screen name="mi-arriendo/[id]/danos" options={{ headerShown: false }} />
          <Stack.Screen name="mi-arriendo/[id]/dano" options={{ headerShown: false }} />
          <Stack.Screen name="mi-arriendo/[id]/fotos" options={{ headerShown: false }} />
          <Stack.Screen name="mi-arriendo/[id]/invitar" options={{ headerShown: false }} />
          <Stack.Screen name="mi-arriendo/[id]/quien-arrienda" options={{ headerShown: false }} />
          <Stack.Screen name="agregar-contrato" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/index" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/estado-cuenta" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/saldo" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/abonar" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/recibos" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/recibo" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/leer" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/fotos" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/paz-y-salvo" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/irme" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/terminacion" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/aviso" options={{ headerShown: false }} />
          <Stack.Screen name="mis-avisos" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/al-dia" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/mes/[periodo]" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/servicio" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/subir-recibo" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/pago-recibo" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/anular-recibo" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/partes" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/parte" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/reclamar" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/historia" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/expediente" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/cartas" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/carta" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/guardar-carta" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/anular-paz" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/acuerdo" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/proponer-acuerdo" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/acta" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/comparar" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/otros-cobros" options={{ headerShown: false }} />
          <Stack.Screen name="mi-contrato/[id]/cierre" options={{ headerShown: false }} />
          <Stack.Screen name="mis-datos" options={{ headerShown: false }} />
          <Stack.Screen name="mi-que-hacer" options={{ headerShown: false }} />
          <Stack.Screen name="mi-perfil" options={{ headerShown: false }} />
          <Stack.Screen name="asistente" options={{ headerShown: false }} />
          <Stack.Screen name="alertas" options={{ headerShown: false }} />
          <Stack.Screen name="como-pagar" options={{ headerShown: false }} />
          <Stack.Screen name="reportar-pago" options={{ headerShown: false }} />
          <Stack.Screen name="enviados" options={{ headerShown: false }} />
          <Stack.Screen name="enviado/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="nueva-solicitud" options={{ headerShown: false }} />
          <Stack.Screen name="solicitud/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="solicitud/[id]/agregar" options={{ headerShown: false }} />
          <Stack.Screen name="solicitud/[id]/sigue" options={{ headerShown: false }} />
          <Stack.Screen name="solicitud/[id]/descuento" options={{ headerShown: false }} />
          <Stack.Screen name="mis-busquedas" options={{ headerShown: false }} />
          <Stack.Screen name="mis-bloqueados" options={{ headerShown: false }} />
          <Stack.Screen name="charla/[id]/index" options={{ headerShown: false }} />
          <Stack.Screen name="charla/[id]/visita" options={{ headerShown: false }} />
          <Stack.Screen name="charla/[id]/contrato" options={{ headerShown: false }} />
          <Stack.Screen name="solicitud/[id]/cobro" options={{ headerShown: false }} />
        </Stack>
      </ContratoSeleccionadoProvider>
    </PuertaPolitica>
  );
}
