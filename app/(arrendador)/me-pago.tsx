import { useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';

import { ErrorApi } from '@/api/cliente';
import { NoEncontradoContrato } from '@/componentes/contratos/AccionesContrato';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { EscogerArriendo } from '@/componentes/v6/contratos/EscogerArriendo';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { AnotarPago } from '@/componentes/v6/pagos/AnotarPago';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { useContrato, useEstadoCuenta } from '@/consultas/contratos';

const TITULO = 'Anotar un pago';

// Anotar un pago que ya llegó, por cualquier medio (v6, pantalla 138). Con `?contratoId=` va directo a esa persona; sin
// él, primero se escoge quién. `?periodo=` propone ese mes; si no, el más viejo sin pagar.
export default function MePago() {
  const { contratoId, periodo, cobroId, cuotaId } = useLocalSearchParams<{
    contratoId?: string;
    periodo?: string;
    cobroId?: string;
    cuotaId?: string;
  }>();
  const volver = useVolver('/pagos-arrendador');
  const [elegido, setElegido] = useState<string | null>(null);
  const contrato = contratoId ?? elegido;
  if (contrato) {
    return (
      <Anotar
        key={contrato}
        contratoId={contrato}
        {...(contratoId ? { periodo, cobroId, cuotaId } : {})}
        onVolver={contratoId ? volver : () => setElegido(null)}
      />
    );
  }
  return (
    <EscogerArriendo
      testID="quien-pago"
      titulo="¿Quién te pagó?"
      bajada="Anotar un pago"
      vacio="Cuando tengas uno, aquí anotas lo que te paguen."
      onVolver={volver}
      onElegir={setElegido}
    />
  );
}

function Anotar({
  contratoId,
  onVolver,
  ...desde
}: {
  contratoId: string;
  periodo?: string;
  cobroId?: string;
  cuotaId?: string;
  onVolver: () => void;
}) {
  const router = useRouter();
  const contrato = useContrato(contratoId);
  const cuenta = useEstadoCuenta(contratoId);
  const marco = (contenido: ReactNode) => (
    <Pantalla cabecera={<CabeceraTitulo titulo={TITULO} onVolver={onVolver} />}>
      {contenido}
    </Pantalla>
  );
  const falla = contrato.error ?? cuenta.error;
  if (falla instanceof ErrorApi && falla.status === 404) return marco(<NoEncontradoContrato />);
  if (contrato.data === undefined || cuenta.data === undefined) {
    return marco(
      falla ? (
        <ErrorConReintento
          que="lo que debe"
          error={falla}
          onReintentar={() => void Promise.all([contrato.refetch(), cuenta.refetch()])}
        />
      ) : (
        <Esqueleto filas={4} />
      ),
    );
  }
  return (
    <AnotarPago
      contrato={contrato.data}
      cuenta={cuenta.data}
      {...desde}
      onVolver={onVolver}
      onVerPagos={() =>
        router.push({ pathname: '/contrato/[id]/estado-cuenta', params: { id: contratoId } })
      }
    />
  );
}
