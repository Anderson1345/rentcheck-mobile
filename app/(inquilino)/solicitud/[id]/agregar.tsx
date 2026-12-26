import { AgregarSeguimiento } from '@/componentes/v6/arreglos/AgregarSeguimiento';
import { ConArregloInquilino } from '@/componentes/v6/arreglos/CargaArreglo';
import { enDosLineas } from '@/componentes/v6/arreglos/FilaDeArreglo';
import { tituloDeArreglo } from '@/mantenimiento/presentacion';

export default function AgregarAMiArreglo() {
  return (
    <ConArregloInquilino>
      {({ arreglo, otra }) => (
        <AgregarSeguimiento
          rol="inquilino"
          solicitudId={arreglo.id}
          titulo={enDosLineas(tituloDeArreglo(arreglo))}
          otra={otra}
        />
      )}
    </ConArregloInquilino>
  );
}
