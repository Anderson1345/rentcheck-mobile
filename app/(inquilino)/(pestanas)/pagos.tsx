import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { CabeceraMomento } from '@/componentes/v6/Cabeceras';
import { SinContrato, useArrastrarInquilino } from '@/componentes/v6/inquilino/Compartido';
import { MisPagosContrato } from '@/componentes/v6/inquilino/MisPagosContrato';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';

// Mis pagos del inquilino (v6, pantalla 74): los meses del contrato elegido (ver MisPagosContrato).
export default function PagosInquilino() {
  const { lista, contrato } = useContratoSeleccionado();
  const { refrescando, onRefrescar } = useArrastrarInquilino();
  useRefrescarAlEnfocar(lista);

  if (contrato !== null) {
    return (
      <MisPagosContrato
        key={contrato.id}
        contrato={contrato}
        refrescando={refrescando}
        onRefrescar={onRefrescar}
      />
    );
  }
  return (
    <Pantalla
      enPestana
      refrescando={refrescando}
      onRefrescar={onRefrescar}
      cabecera={<CabeceraMomento tema="cielo" raiz="Mis pagos" />}
    >
      <AvisoSinConexion hayDatos={false} />
      <SinContrato />
    </Pantalla>
  );
}
