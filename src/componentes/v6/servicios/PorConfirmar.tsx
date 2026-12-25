// Lo que quien vive ahí dice que pagó de los servicios y falta confirmar, del Panel.
import { useRouter } from 'expo-router';

import type { PanelArrendador } from '../../../api/panel';
import { nombreDelMes } from '../../../panel/presentacion';
import { servicioConMayuscula, textoServicio } from '../../../servicios/textos';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { Fila } from '../Listas';
import { Grupo } from '../Pantalla';
import { Apoyo, Seccion } from '../Textos';
import { rutaArriendo } from './ConArriendo';

export function ServiciosPorConfirmar({
  servicios,
}: {
  servicios: PanelArrendador['pendientes']['servicios_por_confirmar'];
}) {
  const router = useRouter();
  if (!servicios || servicios.cantidad === 0) return null;
  const faltan = servicios.cantidad - servicios.elementos.length;
  return (
    <Grupo testID="servicios-por-confirmar">
      <Seccion>Servicios por confirmar</Seccion>
      {servicios.elementos.map((s) => (
        <Fila
          key={s.factura_id}
          testID={`confirmar-servicio-${s.factura_id}`}
          dibujo={textoServicio(s.servicio).dibujo}
          titulo={`${s.unidad}: ${textoServicio(s.servicio).con} de ${nombreDelMes(s.mes)}`}
          detalle={`Dicen que ya pagaron ${centavosAPesosTexto(s.valor_centavos)}`}
          tono="azul"
          accessibilityLabel={`${servicioConMayuscula(s.servicio)} de ${s.unidad}, por confirmar`}
          onPress={() =>
            router.push(
              rutaArriendo({ rol: 'arrendador', contratoId: s.contrato_id }, 'servicio', {
                servicio: s.servicio,
                mes: s.mes,
              }),
            )
          }
        />
      ))}
      {faltan > 0 ? <Apoyo>{`Y ${faltan} más.`}</Apoyo> : null}
    </Grupo>
  );
}
