import { PantallaAsistente } from '@/componentes/v6/asistente/PantallaAsistente';

// Asistente del inquilino (ASIS-A1). Se llega desde "Más" y solo si el servidor tiene la IA activa
// (capacidades.ia.activa).
export default function AsistenteInquilino() {
  return <PantallaAsistente rol="inquilino" />;
}
