import { Stack } from 'expo-router';

import { useOpcionesStack } from '@/componentes/navegacion/opcionesStack';
import { PuertaPolitica } from '@/componentes/v6/cuenta/PuertaPolitica';
import { clavePerfil, usePerfil } from '@/consultas/perfil';

// El acceso por rol lo protege el layout raíz (Stack.Protected). Las pestañas viven en (pestanas);
// el detalle y los formularios van en la pila y cada pantalla dibuja su propia cabecera (con volver).
export default function LayoutArrendador() {
  const opciones = useOpcionesStack();
  const perfil = usePerfil().data;
  return (
    <PuertaPolitica
      rol="arrendador"
      requiere={perfil?.requiere_aceptar_politica}
      clavePerfil={clavePerfil}
    >
      <Stack screenOptions={opciones}>
        <Stack.Screen name="(pestanas)" options={{ headerShown: false }} />
        <Stack.Screen name="inmueble/nuevo" options={{ headerShown: false }} />
        <Stack.Screen name="inmueble/[id]/index" options={{ headerShown: false }} />
        <Stack.Screen name="inmueble/[id]/editar" options={{ headerShown: false }} />
        <Stack.Screen name="inmueble/[id]/unidad/nueva" options={{ headerShown: false }} />
        <Stack.Screen name="inmueble/[id]/unidad/[unidadId]" options={{ headerShown: false }} />
        <Stack.Screen
          name="inmueble/[id]/unidad/[unidadId]/editar"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="inmueble/[id]/unidad/[unidadId]/precio"
          options={{ headerShown: false }}
        />
        <Stack.Screen name="inmueble/[id]/unidad/[unidadId]/lugar" options={{ headerShown: false }} />
        <Stack.Screen name="inmueble/[id]/unidad/[unidadId]/ficha" options={{ headerShown: false }} />
        <Stack.Screen name="inmueble/[id]/unidad/[unidadId]/fotos" options={{ headerShown: false }} />
        <Stack.Screen name="inmueble/[id]/unidad/[unidadId]/foto" options={{ headerShown: false }} />
        <Stack.Screen name="avisos-celular" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/al-dia" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/mes/[periodo]" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/servicio" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/subir-recibo" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/pago-recibo" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/anular-recibo" options={{ headerShown: false }} />
        <Stack.Screen name="inmueble/[id]/unidad/[unidadId]/servicios" options={{ headerShown: false }} />
        <Stack.Screen name="inmueble/[id]/unidad/[unidadId]/quien-paga" options={{ headerShown: false }} />
        <Stack.Screen name="inmueble/[id]/compartidos" options={{ headerShown: false }} />
        <Stack.Screen name="inmueble/[id]/compartido" options={{ headerShown: false }} />
        <Stack.Screen name="inmueble/[id]/regla" options={{ headerShown: false }} />
        <Stack.Screen name="inmueble/[id]/repartir" options={{ headerShown: false }} />
        <Stack.Screen name="recibo-compartido/[id]/index" options={{ headerShown: false }} />
        <Stack.Screen name="recibo-compartido/[id]/repartir" options={{ headerShown: false }} />
        <Stack.Screen name="recibo-compartido/[id]/parte" options={{ headerShown: false }} />
        <Stack.Screen name="recibo-compartido/[id]/reclamo" options={{ headerShown: false }} />
        <Stack.Screen name="recibo-compartido/[id]/pago" options={{ headerShown: false }} />
        <Stack.Screen name="recibo-compartido/[id]/anular" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/historia" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/expediente" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/cartas" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/carta" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/guardar-carta" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/anular-paz" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/acuerdo" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/proponer-acuerdo" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/entrega" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/acta" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/comparar" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/otros-cobros" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/cierre" options={{ headerShown: false }} />
        <Stack.Screen name="por-decidir" options={{ headerShown: false }} />
        <Stack.Screen name="pendientes" options={{ headerShown: false }} />
        <Stack.Screen name="que-hacer" options={{ headerShown: false }} />
        <Stack.Screen name="que-hacer/[momento]" options={{ headerShown: false }} />
        <Stack.Screen name="de-quien" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/decidir" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/paz-completo" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/hoja-empresa" options={{ headerShown: false }} />
        <Stack.Screen name="quien-ve" options={{ headerShown: false }} />
        <Stack.Screen name="tus-datos" options={{ headerShown: false }} />
        <Stack.Screen name="perfil" options={{ headerShown: false }} />
        <Stack.Screen name="asistente-arrendador" options={{ headerShown: false }} />
        <Stack.Screen name="alertas-arrendador" options={{ headerShown: false }} />
        <Stack.Screen name="ingresos" options={{ headerShown: false }} />
        <Stack.Screen name="cobrar" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/nuevo" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/existente" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/ya-vive" options={{ headerShown: false }} />
        <Stack.Screen name="invitacion" options={{ headerShown: false }} />
        <Stack.Screen name="invitaciones" options={{ headerShown: false }} />
        <Stack.Screen name="contratos-terminados" options={{ headerShown: false }} />
        <Stack.Screen name="pago/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="pago/[id]/recibo" options={{ headerShown: false }} />
        <Stack.Screen name="pago/[id]/anular" options={{ headerShown: false }} />
        <Stack.Screen name="me-pago" options={{ headerShown: false }} />
        <Stack.Screen name="pagos-no-aprobados" options={{ headerShown: false }} />
        <Stack.Screen name="enlaces" options={{ headerShown: false }} />
        <Stack.Screen name="mantenimiento/index" options={{ headerShown: false }} />
        <Stack.Screen name="mantenimiento/terminados" options={{ headerShown: false }} />
        <Stack.Screen name="mantenimiento/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="mantenimiento/nuevo" options={{ headerShown: false }} />
        <Stack.Screen name="mantenimiento/[id]/datos" options={{ headerShown: false }} />
        <Stack.Screen name="mantenimiento/[id]/agregar" options={{ headerShown: false }} />
        <Stack.Screen name="mantenimiento/[id]/como-quedo" options={{ headerShown: false }} />
        <Stack.Screen name="mantenimiento/[id]/proponer" options={{ headerShown: false }} />
        <Stack.Screen name="mantenimiento/[id]/cobro" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/index" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/documentos" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/paz-y-salvo" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/acceso" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/estado-cuenta" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/saldo" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/incremento" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/prorroga" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/aviso" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/terminacion" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/corregir" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/corregir-inquilino" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/papeles" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/cambiar" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/como-termina" options={{ headerShown: false }} />
        <Stack.Screen name="contrato/[id]/inventario" options={{ headerShown: false }} />
        <Stack.Screen name="inmueble/[id]/unidad/[unidadId]/publicar" options={{ headerShown: false }} />
        <Stack.Screen name="inmueble/[id]/unidad/[unidadId]/vista-previa" options={{ headerShown: false }} />
        <Stack.Screen name="mis-anuncios" options={{ headerShown: false }} />
        <Stack.Screen name="mi-anuncio/[id]/index" options={{ headerShown: false }} />
        <Stack.Screen name="mi-anuncio/[id]/publicado" options={{ headerShown: false }} />
        <Stack.Screen name="mi-anuncio/[id]/compartir" options={{ headerShown: false }} />
        <Stack.Screen name="mi-anuncio/[id]/letrero" options={{ headerShown: false }} />
        <Stack.Screen name="mi-anuncio/[id]/textos" options={{ headerShown: false }} />
        <Stack.Screen name="mi-anuncio/[id]/quitar" options={{ headerShown: false }} />
        <Stack.Screen name="interesados" options={{ headerShown: false }} />
        <Stack.Screen name="interesado/[id]/index" options={{ headerShown: false }} />
        <Stack.Screen name="interesado/[id]/proponer" options={{ headerShown: false }} />
        <Stack.Screen name="interesado/[id]/visita" options={{ headerShown: false }} />
        <Stack.Screen name="interesado/[id]/contrato" options={{ headerShown: false }} />
        <Stack.Screen name="bloqueados" options={{ headerShown: false }} />
        <Stack.Screen
          name="contrato/[id]/creado"
          options={{ headerShown: false, gestureEnabled: false }}
        />
      </Stack>
    </PuertaPolitica>
  );
}
