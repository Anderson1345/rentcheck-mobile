import { PantallaAsistenteV5 } from '@/componentes/v5/asistente/PantallaAsistenteV5';

// Asistente del inquilino (ASIS-A1). Se llega desde "Más" y solo si el servidor tiene la IA activa
// (capacidades.ia.activa).
export default function AsistenteInquilino() {
  return <PantallaAsistenteV5 rol="inquilino" />;
}
