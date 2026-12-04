import { PantallaAlertas } from '@/componentes/v2/inquilino/PantallaAlertas';

// Alertas del inquilino (la del arrendador es /alertas-arrendador: dos grupos no comparten URL).
export default function AlertasInquilino() {
  return <PantallaAlertas rol="inquilino" />;
}
