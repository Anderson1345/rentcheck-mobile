import { PantallaAsistenteV5 } from '@/componentes/v5/asistente/PantallaAsistenteV5';

// Asistente del arrendador (ASIS-A1, RD3-3): la misma pantalla v5 del inquilino, con el rol de arrendador.
// El archivo lleva el sufijo "-arrendador" porque dos grupos de rutas no pueden compartir la misma URL (el
// inquilino tiene /asistente). Se llega desde "Más" y solo si el servidor tiene la IA activa
// (capacidades.ia.activa).
export default function AsistenteArrendador() {
  return <PantallaAsistenteV5 rol="arrendador" />;
}
