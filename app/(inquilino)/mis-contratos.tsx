import { useRouter } from 'expo-router';

import type { ContratoInquilinoResumen } from '@/api/inquilino';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { estaCerrado, vigenciaDelContrato } from '@/componentes/v6/inquilino/formato';
import { Fila } from '@/componentes/v6/Listas';
import { dibujoDeUnidad, type TipoUnidad } from '@/componentes/v6/lugares';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Seccion } from '@/componentes/v6/Textos';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { conMayuscula } from '@/pagos/presentacion';

const TITULO = 'Mis contratos';
const RESPALDO = '/mi-panel';

type Estado = ContratoInquilinoResumen['estado'];
/** Los que ya terminaron van al final (el servidor no manda los CANCELADO). */
const GRUPOS: { titulo: string; testID: string; incluye: (estado: Estado) => boolean }[] = [
  {
    titulo: 'Vigentes',
    testID: 'contratos-vigentes',
    incluye: (e) => e !== 'PROGRAMADO' && !estaCerrado(e),
  },
  { titulo: 'Por empezar', testID: 'contratos-programados', incluye: (e) => e === 'PROGRAMADO' },
  { titulo: 'Cerrados', testID: 'contratos-cerrados', incluye: estaCerrado },
];

// Selector de contrato (v6, pantalla 91): elegir uno lo deja a la vista en toda la app, y vuelve. Cada grupo conserva
// el orden del servidor; el que se está viendo lo dice.
export default function MisContratos() {
  const router = useRouter();
  const { lista, contratoId, seleccionar } = useContratoSeleccionado();
  const volver = useVolver(RESPALDO);
  const contratos = lista.data;

  function elegir(id: string) {
    seleccionar(id);
    volver();
  }

  return (
    <Pantalla
      cabecera={
        <CabeceraTitulo
          titulo={TITULO}
          bajada={contratos && contratos.length > 1 ? '¿Cuál quieres ver?' : undefined}
          onVolver={volver}
        />
      }
      pie={
        contratos ? (
          <Boton
            titulo="Agregar otro con código"
            icono="mas"
            onPress={() => router.push('/agregar-contrato')}
          />
        ) : undefined
      }
    >
      {contratos === undefined ? (
        lista.isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento que="tus contratos" error={lista.error} onReintentar={() => void lista.refetch()} />
        )
      ) : contratos.length === 0 ? (
        <EstadoVacio
          dibujo="llave"
          titulo="Aún no tienes contratos"
          detalle="Agrega tu contrato con el código que te dio tu arrendador."
        />
      ) : (
        GRUPOS.map(({ titulo, testID, incluye }) => {
          const delGrupo = contratos.filter((c) => incluye(c.estado));
          return delGrupo.length === 0 ? null : (
            <Grupo key={testID} testID={testID}>
              <Seccion>{titulo}</Seccion>
              {delGrupo.map((c) => (
                <FilaContrato
                  key={c.id}
                  contrato={c}
                  seleccionado={c.id === contratoId}
                  onPress={() => elegir(c.id)}
                />
              ))}
            </Grupo>
          );
        })
      )}
    </Pantalla>
  );
}

function FilaContrato({
  contrato: c,
  seleccionado,
  onPress,
}: {
  contrato: ContratoInquilinoResumen;
  seleccionado: boolean;
  onPress: () => void;
}) {
  const debe = c.estado_pago === 'en_mora';
  return (
    <Fila
      testID="fila-mi-contrato"
      dibujo={dibujoDeUnidad(c.unidad.tipo as TipoUnidad)}
      titulo={c.unidad.nombre}
      detalle={[
        `${c.inmueble.direccion}, ${c.inmueble.ciudad}`,
        conMayuscula(vigenciaDelContrato(c)),
        debe ? 'Tiene saldo vencido' : null,
        seleccionado ? 'Lo estás viendo' : null,
      ]
        .filter(Boolean)
        .join('\n')}
      tono={debe ? 'rojo' : seleccionado ? 'verde' : undefined}
      elegida={seleccionado}
      onPress={onPress}
    />
  );
}
