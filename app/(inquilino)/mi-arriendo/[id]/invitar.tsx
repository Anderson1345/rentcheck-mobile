import { ConPropio } from '@/componentes/v6/propio/ConPropio';
import { Invitar } from '@/componentes/v6/propio/Invitar';

export default function InvitarRuta() {
  return (
    <ConPropio titulo="Invitar">{({ arriendo }) => <Invitar arriendo={arriendo} />}</ConPropio>
  );
}
