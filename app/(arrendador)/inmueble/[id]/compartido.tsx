import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import type { FacturaServicio, TipoServicio } from '@/api/servicios';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraMomento } from '@/componentes/v6/Cabeceras';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { Fila, type TonoV6 } from '@/componentes/v6/Listas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { rutaCompartido, rutaRegla } from '@/componentes/v6/reparto/rutas';
import { Apoyo, Seccion } from '@/componentes/v6/Textos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useReglas } from '@/consultas/reparto';
import { useFacturasDeInmueble } from '@/consultas/servicios';
import { mesYAnio } from '@/panel/presentacion';
import { textoMetodo } from '@/servicios/reparto';
import { mesVecino, servicioConMayuscula, textoServicio } from '@/servicios/textos';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { hoyBogota } from '@/utilidades/fechas';

const ESTADO: Record<FacturaServicio['estado'], { texto: string; tono: TonoV6 }> = {
  PAGADO: { texto: 'Ya se le pagó a la empresa', tono: 'verde' },
  POR_CONFIRMAR: { texto: 'Falta confirmar que se pagó', tono: 'azul' },
  FALTA: { texto: 'Falta pagarle a la empresa', tono: 'rojo' },
};

/** Un servicio que se reparte: su regla y los recibos de un mes. */
export default function ServicioCompartido() {
  const params = useLocalSearchParams<{ id: string; servicio: TipoServicio; mes?: string }>();
  const { id, servicio } = params;
  const router = useRouter();
  const volver = useVolver({
    pathname: '/inmueble/[id]/compartidos',
    params: { id },
  } as unknown as Href);
  const [mesActual] = useState(() => hoyBogota().slice(0, 7));
  const [mes, setMes] = useState(params.mes ?? mesActual);
  const [refrescando, setRefrescando] = useState(false);
  const reglas = useReglas(id);
  const facturas = useFacturasDeInmueble(id, mes);
  useRefrescarAlEnfocar(reglas);
  useRefrescarAlEnfocar(facturas);

  const { de, dibujo } = textoServicio(servicio);
  const suyas = Array.isArray(reglas.data)
    ? reglas.data.filter((r) => r.servicio === servicio)
    : undefined;
  const regla = suyas?.find((r) => r.rige_hoy) ?? suyas?.at(0);
  const recibos = Array.isArray(facturas.data)
    ? facturas.data.filter((f) => f.compartida && f.servicio === servicio)
    : undefined;
  const irARegla = () => router.push(rutaRegla(id, servicio));
  const repartir = () =>
    router.push({
      pathname: '/inmueble/[id]/repartir',
      params: { id, servicio, mes },
    } as unknown as Href);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([reglas.refetch(), facturas.refetch()]);
    } finally {
      setRefrescando(false);
    }
  }

  return (
    <Pantalla
      testID="servicio-compartido"
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        <CabeceraMomento
          tema="cielo"
          dibujo={dibujo}
          titulo={`${servicioConMayuscula(servicio)} se reparte`}
          bajada={mesYAnio(mes)}
          onVolver={volver}
        />
      }
      pie={
        suyas === undefined || recibos === undefined ? undefined : regla ? (
          <Boton
            testID="repartir-recibo"
            titulo={recibos.some((f) => !f.anulada_en) ? 'Repartir otro recibo' : 'Repartir un recibo'}
            icono="camara"
            onPress={repartir}
          />
        ) : (
          <Boton
            testID="decir-regla"
            titulo="Decir cómo se reparte"
            detalle="Se dice una vez y vale todos los meses"
            onPress={irARegla}
          />
        )
      }
    >
      <AvisoSinConexion hayDatos={recibos !== undefined} />
      {suyas === undefined || recibos === undefined ? (
        reglas.isError || facturas.isError ? (
          <ErrorConReintento
            que="los recibos que se reparten"
            error={reglas.error ?? facturas.error}
            onReintentar={() => void Promise.all([reglas.refetch(), facturas.refetch()])}
          />
        ) : (
          <Esqueleto filas={3} />
        )
      ) : (
        <>
          <Grupo>
            <Seccion>{`Los recibos ${de}`}</Seccion>
            {recibos.length === 0 ? (
              <Apoyo>{`En ${mesYAnio(mes).toLowerCase()} no hay recibos.`}</Apoyo>
            ) : (
              recibos.map((f) => {
                const estado = f.anulada_en
                  ? { texto: 'Anulado', tono: 'apoyo' as const }
                  : (ESTADO[f.estado] ?? { texto: 'Por verificar', tono: 'apoyo' as const });
                return (
                  <Fila
                    key={f.id}
                    testID={`recibo-${f.id}`}
                    dibujo="factura"
                    titulo={centavosAPesosTexto(f.valor_centavos)}
                    detalle={estado.texto}
                    tono={estado.tono}
                    onPress={() => router.push(rutaCompartido(f.id, null, { inmuebleId: id, mes: f.mes }))}
                  />
                );
              })
            )}
          </Grupo>
          <Grupo>
            <Seccion>Más</Seccion>
            {regla ? (
              <Fila
                testID="ver-regla"
                dibujo="regla"
                titulo="Cómo se reparte"
                detalle={`${textoMetodo(regla.metodo).replace(/^./, (l) => l.toUpperCase())}${regla.rige_hoy ? '' : `, desde ${mesYAnio(regla.desde).toLowerCase()}`}`}
                onPress={irARegla}
              />
            ) : null}
            {mes < mesActual ? (
              <Fila
                testID="mes-siguiente"
                dibujo="calendario"
                titulo={mesYAnio(mesVecino(mes, 1))}
                onPress={() => setMes(mesVecino(mes, 1))}
              />
            ) : null}
            <Fila
              testID="mes-anterior"
              dibujo="calendario"
              titulo={mesYAnio(mesVecino(mes, -1))}
              onPress={() => setMes(mesVecino(mes, -1))}
            />
          </Grupo>
        </>
      )}
    </Pantalla>
  );
}
