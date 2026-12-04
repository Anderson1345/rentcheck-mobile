import { PantallaAsistente } from '@/componentes/v2/inquilino/PantallaAsistente';

// Asistente del inquilino (ASIS-A1). Se llega desde "Más" y solo si el servidor tiene la IA activa
// (capacidades.ia.activa).
export default function AsistenteInquilino() {
  return <PantallaAsistente rol="inquilino" />;
}
