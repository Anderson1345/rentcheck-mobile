import { ConPropio } from '@/componentes/v6/propio/ConPropio';
import { FormularioPropio } from '@/componentes/v6/propio/FormularioPropio';

export default function FormularioPropioRuta() {
  return (
    <ConPropio titulo="Corregir los datos">
      {({ arriendo }) => <FormularioPropio arriendo={arriendo} />}
    </ConPropio>
  );
}
