import type { ReactNode } from 'react';

import { CampanaAlertas } from '@/componentes/v6/alertas/CampanaAlertas';
import { useAvisoVinculacionPendiente } from '@/componentes/inquilino/PortalInquilino';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { CabeceraMomento } from '@/componentes/v6/Cabeceras';
import { SinContrato, useArrastrarInquilino } from '@/componentes/v6/inquilino/Compartido';
import { InicioContrato } from '@/componentes/v6/inquilino/InicioContrato';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { InicioPropio } from '@/componentes/v6/propio/InicioPropio';
import { PestanaPropia } from '@/componentes/v6/propio/Pestana';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { primerNombre } from '@/pagos/presentacion';
import { useSesion } from '@/sesion/SesionProvider';

// Inicio del inquilino (v6, pantalla 68): cómo va su mes y qué hacer (ver InicioContrato).
export default function MiPanel() {
  const { usuario } = useSesion();
  const { lista, contrato } = useContratoSeleccionado();
  const { refrescando, onRefrescar } = useArrastrarInquilino();
  const vinculacion = useAvisoVinculacionPendiente();
  useRefrescarAlEnfocar(lista);

  const nombre = primerNombre(usuario?.nombre ?? '');
  const saludo = nombre ? `Hola, ${nombre}` : 'Hola';
  if (contrato !== null) {
    return (
      <InicioContrato
        key={contrato.id}
        contrato={contrato}
        saludo={saludo}
        arriba={vinculacion}
        refrescando={refrescando}
        onRefrescar={onRefrescar}
      />
    );
  }
  const marco = (contenido: ReactNode) => (
    <Pantalla
      enPestana
      refrescando={refrescando}
      onRefrescar={onRefrescar}
      cabecera={
        <CabeceraMomento
          tema="ambar"
          raiz={saludo}
          derecha={<CampanaAlertas rol="inquilino" />}
        />
      }
    >
      <AvisoSinConexion hayDatos={false} />
      {vinculacion}
      {contenido}
    </Pantalla>
  );
  return (
    <PestanaPropia marco={marco} sin={marco(<SinContrato />)}>
      {(arriendo, varios) => (
        <InicioPropio
          arriendo={arriendo}
          saludo={saludo}
          varios={varios}
          arriba={vinculacion}
          refrescando={refrescando}
          onRefrescar={onRefrescar}
        />
      )}
    </PestanaPropia>
  );
}
