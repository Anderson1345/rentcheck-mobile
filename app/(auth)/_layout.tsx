import { Stack } from 'expo-router';

import { useOpcionesStack } from '@/componentes/navegacion/opcionesStack';

// Todas las pantallas de acceso dibujan su propia cabecera de tinta.
export default function LayoutAuth() {
  const opciones = useOpcionesStack();
  return <Stack screenOptions={opciones} />;
}
