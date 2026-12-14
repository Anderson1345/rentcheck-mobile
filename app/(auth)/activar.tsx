import { PantallaEntrar } from '@/componentes/v5/acceso/PantallaEntrar';

// Entrada a «Entrar»: pestaña «Con código de inquilino». Si la persona pasa a «Con correo», el rol es
// inquilino (viene de «Soy inquilino»), y puede cambiarlo con el enlace de esa pestaña.
export default function Activar() {
  return <PantallaEntrar pestana="codigo" rol="inquilino" />;
}
