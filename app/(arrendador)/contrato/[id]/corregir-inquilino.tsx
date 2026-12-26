import { Redirect, useLocalSearchParams } from 'expo-router';

/** La persona y el arriendo se corrigen en la misma pantalla: un enlace de antes llega a ella. */
export default function CorregirInquilino() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Redirect href={{ pathname: '/contrato/[id]/corregir', params: { id } }} />;
}
