import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import type { TipoServicio } from '@/api/servicios';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { GrupoCampos } from '@/componentes/v6/Formulario';
import { BarraOpciones } from '@/componentes/v6/Opciones';
import { rutaCompartido, rutaServicioCompartido } from '@/componentes/v6/reparto/rutas';
import { SubirRecibo } from '@/componentes/v6/servicios/SubirRecibo';
import { nombreDelMes } from '@/panel/presentacion';
import { mesVecino } from '@/servicios/textos';
import { hoyBogota } from '@/utilidades/fechas';

/** El recibo que llega uno solo para varios: primero se guarda y después se reparte. */
export default function RepartirRecibo() {
  const params = useLocalSearchParams<{ id: string; servicio: TipoServicio; mes?: string }>();
  const { id, servicio } = params;
  const router = useRouter();
  const [mesActual] = useState(() => hoyBogota().slice(0, 7));
  const [mes, setMes] = useState(params.mes ?? mesActual);
  const volver = useVolver(rutaServicioCompartido(id, servicio, mes));
  const meses = [...new Set([params.mes ?? mesActual, mesActual, mesVecino(mesActual, -1)])]
    .sort()
    .slice(-3);
  return (
    <SubirRecibo
      destino={{ rol: 'arrendador', inmuebleId: id }}
      servicio={servicio}
      mes={mes}
      otra={null}
      tituloGuardar="Guardar y repartir"
      onVolver={volver}
      onVerRepetido={(facturaId) =>
        router.replace(
          facturaId
            ? rutaCompartido(facturaId, null, { inmuebleId: id })
            : rutaServicioCompartido(id, servicio, mes),
        )
      }
      onListo={(f) => router.replace(rutaCompartido(f.id, 'repartir', { inmuebleId: id, servicio, mes }))}
      arriba={
        <GrupoCampos titulo="¿De qué mes es?">
          <BarraOpciones
            testID="mes-recibo"
            rol="radio"
            accessibilityLabel="De qué mes es el recibo"
            opciones={meses.map((m) => ({ clave: m, etiqueta: nombreDelMes(m) }))}
            activa={mes}
            onCambiar={setMes}
          />
        </GrupoCampos>
      }
    />
  );
}
