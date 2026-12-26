import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import {
  configurarServicios,
  type ModoServicio,
  type ServiciosDeUnidad,
  type TipoServicio,
} from '@/api/servicios';
import { Aviso } from '@/componentes/Aviso';
import { CampoTexto } from '@/componentes/CampoTexto';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraMomento } from '@/componentes/v6/Cabeceras';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { GrupoCampos } from '@/componentes/v6/Formulario';
import { Fila } from '@/componentes/v6/Listas';
import { BarraOpciones, OpcionConCirculo } from '@/componentes/v6/Opciones';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { rutaServicioCompartido } from '@/componentes/v6/reparto/rutas';
import { Apoyo } from '@/componentes/v6/Textos';
import { useServicios } from '@/consultas/servicios';
import { useEnvio } from '@/consultas/useEnvio';
import { mesYAnio, nombreDelMes } from '@/panel/presentacion';
import { mesVecino, modosDe, textoModo, textoServicio } from '@/servicios/textos';
import { hoyBogota } from '@/utilidades/fechas';

/** ¿Quién paga la luz? (v6, pantalla 158). Los meses que ya pasaron no cambian. */
export default function QuienPaga() {
  const { id, unidadId, servicio } = useLocalSearchParams<{
    id: string;
    unidadId: string;
    servicio: TipoServicio;
  }>();
  const volver = useVolver({
    pathname: '/inmueble/[id]/unidad/[unidadId]/servicios',
    params: { id, unidadId },
  } as unknown as Href);
  const consulta = useServicios(id, unidadId);
  const suyo = consulta.data?.servicios.find((s) => s.servicio === servicio);
  if (suyo) {
    return <Formulario inmuebleId={id} unidadId={unidadId} inicial={suyo} onVolver={volver} />;
  }
  const { con, dibujo } = textoServicio(servicio);
  return (
    <Pantalla
      cabecera={
        <CabeceraMomento
          tema="cielo"
          dibujo={dibujo}
          titulo={`¿Quién paga ${con}?`}
          onVolver={volver}
        />
      }
    >
      {consulta.isPending ? (
        <Esqueleto filas={3} />
      ) : (
        <ErrorConReintento que="quién paga cada cosa" error={consulta.error} onReintentar={() => void consulta.refetch()} />
      )}
    </Pantalla>
  );
}

function Formulario({
  inmuebleId,
  unidadId,
  inicial,
  onVolver,
}: {
  inmuebleId: string;
  unidadId: string;
  inicial: ServiciosDeUnidad['servicios'][number];
  onVolver: () => void;
}) {
  // Lo que se está escogiendo no cambia si la consulta se vuelve a pedir.
  const [{ servicio, actual, proximos }] = useState(inicial);
  const router = useRouter();
  const envio = useEnvio('arrendador');
  const [mesActual] = useState(() => hoyBogota().slice(0, 7));
  const [modo, setModo] = useState<ModoServicio | null>(actual?.modo ?? null);
  const [cuenta, setCuenta] = useState(actual?.numero_cuenta ?? '');
  const [desde, setDesde] = useState<'este' | 'siguiente'>('este');
  const { con, dibujo } = textoServicio(servicio);
  const mes = desde === 'este' ? mesActual : mesVecino(mesActual, 1);
  const viene = proximos.at(0);

  function guardar() {
    if (modo === null) {
      envio.setError('Escoge una.');
      return;
    }
    const numero = cuenta.trim();
    void envio.enviar(
      () =>
        configurarServicios(
          inmuebleId,
          unidadId,
          // Sin el número, el servidor entiende que ya no hay.
          [{ servicio, modo, ...(numero && modo !== 'NO_HAY' ? { numero_cuenta: numero } : {}) }],
          mes,
        ),
      { alExito: onVolver },
    );
  }

  return (
    <Pantalla
      testID="quien-paga"
      cabecera={
        <CabeceraMomento
          tema="cielo"
          dibujo={dibujo}
          titulo={`¿Quién paga ${con}?`}
          onVolver={onVolver}
        />
      }
      pie={
        <>
          {envio.error ? <Aviso mensaje={envio.error} /> : null}
          <Boton
            testID="guardar-servicio"
            titulo="Guardar"
            icono="visto"
            cargando={envio.enviando}
            tituloCargando="Guardando…"
            onPress={guardar}
          />
        </>
      }
    >
      <View accessibilityRole="radiogroup">
        {modosDe(servicio).map((m) => (
          <OpcionConCirculo
            key={m.modo}
            testID={`modo-${m.modo}`}
            titulo={m.titulo}
            detalle={
              servicio === 'ADMINISTRACION' && m.modo === 'QUIEN_VIVE_AHI'
                ? 'Le paga al edificio y sube el recibo'
                : m.detalle
            }
            elegida={m.modo === modo}
            onElegir={() => {
              setModo(m.modo);
              envio.setError(null);
            }}
          />
        ))}
      </View>
      {modo !== null && modo !== 'NO_HAY' ? (
        <CampoTexto
          etiqueta="Número de cuenta del recibo (opcional)"
          valor={cuenta}
          onCambio={(t) => {
            setCuenta(t);
            envio.setError(null);
          }}
          ayuda="Está arriba, en la factura. Sirve para que el mismo recibo no entre dos veces."
          keyboardType="default"
          autoCapitalize="characters"
          maxLength={40}
        />
      ) : null}
      {actual?.modo === 'SE_REPARTE' ? (
        <Fila
          testID="como-se-reparte"
          dibujo="regla"
          titulo="Cómo se reparte"
          detalle="La regla y los recibos, en el inmueble"
          onPress={() => router.push(rutaServicioCompartido(inmuebleId, servicio))}
        />
      ) : modo === 'SE_REPARTE' ? (
        <Apoyo>Después de guardar, di cómo se reparte en el inmueble, en «Recibos que se reparten».</Apoyo>
      ) : null}
      <GrupoCampos
        titulo="¿Desde qué mes?"
        explicacion={
          viene
            ? `Ya dijiste que desde ${mesYAnio(viene.desde).toLowerCase()}: ${textoModo(viene.modo).toLowerCase()}.`
            : 'Los meses que ya pasaron quedan como estaban.'
        }
      >
        <BarraOpciones
          testID="desde"
          rol="radio"
          accessibilityLabel="Desde qué mes"
          opciones={[
            { clave: 'este', etiqueta: `Desde ${nombreDelMes(mesActual)}` },
            { clave: 'siguiente', etiqueta: `Desde ${nombreDelMes(mesVecino(mesActual, 1))}` },
          ]}
          activa={desde}
          onCambiar={setDesde}
        />
      </GrupoCampos>
    </Pantalla>
  );
}
