import { PantallaAsistente } from '@/componentes/asistente/PantallaAsistente';

// Asistente del arrendador (ASIS-A1). El archivo lleva el sufijo "-arrendador" porque dos grupos de
// rutas no pueden compartir la misma URL (el inquilino tiene /asistente). Se llega desde "Más" y solo
// si el servidor tiene la IA activa (capacidades.ia.activa).
export default function AsistenteArrendador() {
  return <PantallaAsistente rol="arrendador" />;
}
