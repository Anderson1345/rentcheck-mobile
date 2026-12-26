import { AgregarSeguimiento } from '@/componentes/v6/arreglos/AgregarSeguimiento';
import { ConArregloArrendador } from '@/componentes/v6/arreglos/CargaArreglo';
import { enDosLineas } from '@/componentes/v6/arreglos/FilaDeArreglo';
import { tituloDeArreglo } from '@/mantenimiento/presentacion';

export default function AgregarAlArreglo() {
  return (
    <ConArregloArrendador>
      {({ arreglo, otra }) => (
        <AgregarSeguimiento
          rol="arrendador"
          solicitudId={arreglo.id}
          titulo={enDosLineas(tituloDeArreglo(arreglo))}
          otra={otra}
        />
      )}
    </ConArregloArrendador>
  );
}
