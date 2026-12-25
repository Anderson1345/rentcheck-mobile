import { useQueryClient } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';

import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraCifra, CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Fila } from '@/componentes/v6/Listas';
import { MesAMes } from '@/componentes/v6/pagos/MesAMes';
import { NoCoinciden } from '@/componentes/v6/pagos/NoCoinciden';
import { PartesPorAtender } from '@/componentes/v6/reparto/PartesPorAtender';
import { ServiciosPorConfirmar } from '@/componentes/v6/servicios/PorConfirmar';
import { PorRevisar } from '@/componentes/v6/pagos/PorRevisar';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Seccion } from '@/componentes/v6/Textos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { usePagos } from '@/consultas/pagos';
import { usePanelArrendador } from '@/consultas/panel';
import { plural } from '@/panel/presentacion';
import { centavosAPesosTexto } from '@/utilidades/dinero';

// Pagos del arrendador (v6, pantalla 14), sin pestañas internas: cuánto le deben, lo que le toca revisar, cómo va
// cada persona mes a mes y, al final, lo recibido y lo que no aprobó. El total y los conteos son del Panel.
export default function PagosArrendador() {
  const router = useRouter();
  const cliente = useQueryClient();
  const consulta = usePanelArrendador();
  const porRevisar = usePagos('PENDIENTE');
  const [refrescando, setRefrescando] = useState(false);
  const { data: panel } = consulta;
  useRefrescarAlEnfocar(consulta);

  async function arrastrar() {
    setRefrescando(true);
    try {
      // Pagos, contratos y estados de cuenta cuelgan de la misma clave.
      await Promise.all([
        cliente.invalidateQueries({ queryKey: ['contratos'] }),
        consulta.refetch(),
      ]);
    } finally {
      setRefrescando(false);
    }
  }

  const debe = panel?.mora.contratos ?? 0;
  return (
    <Pantalla
      enPestana
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        panel && debe > 0 ? (
          <CabeceraCifra
            raiz="Pagos"
            frase="Te deben"
            cifra={centavosAPesosTexto(panel.mora.total_centavos)}
            explicacion={`En ${debe} ${plural(debe, 'arriendo atrasado', 'arriendos atrasados')}`}
          />
        ) : panel && panel.ocupacion.ocupadas > 0 ? (
          <CabeceraTitulo raiz="Pagos" titulo="Nadie te debe" />
        ) : (
          <CabeceraTitulo titulo="Pagos" />
        )
      }
    >
      <AvisoSinConexion hayDatos={porRevisar.data !== undefined || panel !== undefined} />
      <PorRevisar consulta={porRevisar} />
      <NoCoinciden desacuerdos={panel?.pendientes.desacuerdos_abiertos} />
      <ServiciosPorConfirmar servicios={panel?.pendientes.servicios_por_confirmar} />
      <PartesPorAtender pendientes={panel?.pendientes} />
      {panel && panel.ocupacion.ocupadas > 0 ? (
        <Boton
          testID="ya-me-pagaron"
          variante="secundario"
          titulo="Ya me pagaron"
          detalle="Anotas el pago y sale el recibo"
          onPress={() => router.push('/me-pago' as Href)}
        />
      ) : null}
      <MesAMes panel={panel} porRevisar={porRevisar.data} />
      <Grupo>
        <Seccion>Más</Seccion>
        <Fila
          dibujo="grafica"
          titulo="Lo que has recibido"
          detalle={
            panel ? `${centavosAPesosTexto(panel.anio.total_actual_centavos)} este año` : undefined
          }
          onPress={() => router.push('/ingresos')}
        />
        <Fila
          dibujo="calendario_x"
          titulo="Pagos que no aprobaste"
          detalle="Se guardan por si hay una duda"
          onPress={() => router.push('/pagos-no-aprobados' as Href)}
        />
        <Fila
          testID="ver-enlaces"
          dibujo="enlace"
          titulo="Enlaces que enviaste"
          detalle="Recibos para ver sin cuenta"
          onPress={() => router.push('/enlaces' as unknown as Href)}
        />
      </Grupo>
    </Pantalla>
  );
}
