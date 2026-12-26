import { useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';

import { ErrorApi } from '@/api/cliente';
import type { ContratoResumen } from '@/api/contratos';
import { NoEncontradoContrato } from '@/componentes/contratos/AccionesContrato';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Caras } from '@/componentes/v6/Caras';
import { caraDeContrato } from '@/componentes/v6/contratos/caraDeContrato';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { AnotarPago } from '@/componentes/v6/pagos/AnotarPago';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { useContrato, useContratos, useEstadoCuenta } from '@/consultas/contratos';
import { useInmueblesEnMemoria } from '@/consultas/inmuebles';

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
  return <Quien onVolver={volver} onElegir={setElegido} />;
}

/** Con quién puede haber un pago por anotar: lo que ya terminó también, por si quedó debiendo. */
const ADMITE_PAGOS: Record<ContratoResumen['estado'], boolean> = {
  ACTIVO: true,
  PROXIMO_A_VENCER: true,
  VENCIDO: true,
  TERMINADO_ANTICIPADAMENTE: true,
  PROGRAMADO: false,
  CANCELADO: false,
};

function Quien({ onVolver, onElegir }: { onVolver: () => void; onElegir: (id: string) => void }) {
  const contratos = useContratos();
  // Las fotos, solo si ya se tienen: escoger una persona no las espera.
  const casas = useInmueblesEnMemoria() ?? [];
  const lista = (contratos.data ?? []).filter((c) => ADMITE_PAGOS[c.estado]);
  const vigente = (c: ContratoResumen) => c.estado === 'ACTIVO' || c.estado === 'PROXIMO_A_VENCER';
  const activos = lista.filter(vigente);
  const terminados = lista.filter((c) => !vigente(c));
  const caras = [...activos, ...terminados].map((c) => {
    const cara = caraDeContrato(c, casas);
    return {
      ...cara,
      ...(vigente(c)
        ? {}
        : { dato: 'Ya terminó', accessibilityLabel: `${cara.accessibilityLabel}, ya terminó` }),
      onPress: () => onElegir(c.id),
    };
  });
  return (
    <Pantalla
      cabecera={
        <CabeceraTitulo titulo="¿Quién te pagó?" bajada="Anotar un pago" onVolver={onVolver} />
      }
    >
      {contratos.data === undefined ? (
        contratos.isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento
            que="tus contratos"
            error={contratos.error}
            onReintentar={() => void contratos.refetch()}
          />
        )
      ) : lista.length === 0 ? (
        <EstadoVacio
          dibujo="contrato"
          titulo="No hay arriendos"
          detalle="Cuando tengas uno, aquí anotas lo que te paguen."
        />
      ) : (
        <Caras testID="quien-pago" caras={caras} />
      )}
    </Pantalla>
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
