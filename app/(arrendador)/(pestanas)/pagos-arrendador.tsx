import { useQueryClient } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';

import { Enlace } from '@/componentes/v6/Acciones';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraMomento, CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Fachada } from '@/componentes/v6/Escena';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { pisosDePagos, ventanasDePisos } from '@/componentes/v6/pagos/pisos';
import { PorAtender } from '@/componentes/v6/pagos/PorAtender';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Puertas } from '@/componentes/v6/Puertas';
import { Apoyo } from '@/componentes/v6/Textos';
import { useContratos } from '@/consultas/contratos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { usePagos } from '@/consultas/pagos';
import { usePanelArrendador } from '@/consultas/panel';
import { textoTope } from '@/inicio/cobrar';
import { plural } from '@/panel/presentacion';

/** Con más personas que esto, las demás quedan detrás de «Ver a todos». Quien debe siempre se ve. */
const PERSONAS_A_LA_VISTA = 12;

// Pagos: el edificio con una ventana por persona. Primero quien debe, después lo que está por revisar y al final quien
// está al día. Los conteos son del Panel; el total que deben está en «Lo que has recibido». Nada se pide por persona.
export default function PagosArrendador() {
  const router = useRouter();
  const cliente = useQueryClient();
  const consulta = usePanelArrendador();
  const porRevisar = usePagos('PENDIENTE');
  const contratos = useContratos();
  const [refrescando, setRefrescando] = useState(false);
  const [todos, setTodos] = useState(false);
  const { data: panel } = consulta;
  useRefrescarAlEnfocar(consulta);

  async function arrastrar() {
    setRefrescando(true);
    try {
      // Pagos y contratos cuelgan de la misma clave.
      await Promise.all([
        cliente.invalidateQueries({ queryKey: ['contratos'] }),
        consulta.refetch(),
      ]);
    } finally {
      setRefrescando(false);
    }
  }

  const { atentos, alDia } = pisosDePagos(contratos.data ?? [], panel, porRevisar.data);
  const personas = [...atentos, ...alDia];
  const visibles = todos ? personas : personas.filter((p, i) => p.debe || i < PERSONAS_A_LA_VISTA);
  const listas = contratos.data !== undefined;
  const debe = panel?.mora.contratos ?? 0;
  const revisar = porRevisar.data?.length ?? 0;
  const tope = panel ? textoTope(panel.mora.contratos, panel.morosos.length) : null;
  const marco = {
    enPestana: true,
    refrescando,
    onRefrescar: () => void arrastrar(),
  };

  const cuerpo = (
    <>
      <AvisoSinConexion hayDatos={porRevisar.data !== undefined || panel !== undefined} />
      {listas ? null : contratos.isPending ? (
        <Esqueleto filas={4} />
      ) : (
        <ErrorConReintento
          que="tus contratos"
          error={contratos.error}
          onReintentar={() => void contratos.refetch()}
        />
      )}
      {porRevisar.data === undefined && !porRevisar.isPending ? (
        <ErrorConReintento
          que="los pagos por revisar"
          error={porRevisar.error}
          onReintentar={() => void porRevisar.refetch()}
        />
      ) : null}
      {tope || visibles.length < personas.length ? (
        <Grupo>
          {tope ? <Apoyo>{tope}</Apoyo> : null}
          {visibles.length < personas.length ? (
            <Enlace
              testID="ver-a-todos"
              titulo={`Ver a todos (${personas.length})`}
              onPress={() => setTodos(true)}
            />
          ) : null}
        </Grupo>
      ) : null}
      {listas && personas.length === 0 ? (
        <EstadoVacio
          dibujo="contrato"
          titulo="No hay contratos activos"
          detalle="Cuando tengas uno, verás aquí cómo va el pago de cada persona."
        />
      ) : (
        <Boton
          testID="anotar-un-pago"
          icono="mas"
          titulo="Anotar un pago"
          onPress={() => router.push('/me-pago' as Href)}
        />
      )}
      <PorAtender pendientes={panel?.pendientes} />
      <Puertas
        puertas={[
          {
            clave: 'recibido',
            titulo: 'Lo que has recibido',
            dibujo: 'grafica',
            onPress: () => router.push('/ingresos'),
          },
        ]}
      />
    </>
  );

  if (!listas || personas.length === 0) {
    return (
      <Pantalla {...marco} cabecera={<CabeceraTitulo titulo="Pagos" />}>
        {cuerpo}
      </Pantalla>
    );
  }
  return (
    <Pantalla
      {...marco}
      cabecera={
        <CabeceraMomento
          tema="cielo"
          recta
          raiz="Pagos"
          titulo={
            panel
              ? debe > 0
                ? `${debe} ${plural(debe, 'persona te debe', 'personas te deben')}`
                : 'Nadie te debe'
              : 'Cómo va cada persona'
          }
          bajada={
            revisar > 0
              ? `${debe > 0 ? 'Y tienes' : 'Tienes'} ${revisar} ${plural(revisar, 'pago', 'pagos')} por revisar`
              : undefined
          }
        >
          <Fachada
            prefijo="persona"
            ventanas={ventanasDePisos(visibles)}
            onElegir={(id) =>
              router.push({ pathname: '/contrato/[id]/estado-cuenta', params: { id } })
            }
          />
        </CabeceraMomento>
      }
    >
      {cuerpo}
    </Pantalla>
  );
}
