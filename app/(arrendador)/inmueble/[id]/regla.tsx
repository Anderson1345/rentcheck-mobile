import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import type { ContratoResumen } from '@/api/contratos';
import { crearRegla, type ReglaReparto } from '@/api/reparto';
import type { ServiciosDeUnidad, TipoServicio } from '@/api/servicios';
import { Aviso } from '@/componentes/Aviso';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { Fila } from '@/componentes/v6/Listas';
import { BarraOpciones } from '@/componentes/v6/Opciones';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { CuentaDelServidor, EditorReparto, useReposado } from '@/componentes/v6/reparto/ParaRepartir';
import { RespuestaPuesta } from '@/componentes/v6/RespuestaPuesta';
import { Apoyo, Seccion } from '@/componentes/v6/Textos';
import { VerMas } from '@/componentes/v6/VerMas';
import { useContratos } from '@/consultas/contratos';
import { useInmueble } from '@/consultas/inmuebles';
import { useReglas, useVistaPrevia } from '@/consultas/reparto';
import { useFacturasDeInmueble, useServiciosDeUnidades } from '@/consultas/servicios';
import { useEnvio } from '@/consultas/useEnvio';
import { mesYAnio, nombreDelMes } from '@/panel/presentacion';
import { ajusteDe, borradorDe, modoEnMes, textoMetodo } from '@/servicios/reparto';
import { mesVecino, textoModo, textoServicio } from '@/servicios/textos';
import { hoyBogota } from '@/utilidades/fechas';

/** ¿Cómo se reparte el agua? (v6, pantalla 162). Los recibos ya repartidos no cambian. */
export default function Regla() {
  const { id, servicio } = useLocalSearchParams<{ id: string; servicio: TipoServicio }>();
  const volver = useVolver({
    pathname: '/inmueble/[id]/compartido',
    params: { id, servicio },
  } as unknown as Href);
  const inmueble = useInmueble(id);
  const contratos = useContratos();
  const reglas = useReglas(id);
  const unidades = inmueble.data?.unidades ?? [];
  const servicios = useServiciosDeUnidades(
    id,
    unidades.map((u) => u.id),
  );
  const consultas = [inmueble, contratos, reglas, ...servicios];
  const fallo = consultas.find((c) => c.data === undefined && c.isError);

  if (inmueble.data && contratos.data && reglas.data && servicios.every((s) => s.data)) {
    return (
      <Formulario
        inmuebleId={id}
        servicio={servicio}
        unidades={unidades.map((u, i) => ({
          id: u.id,
          nombre: u.nombre,
          servicios: servicios[i].data,
        }))}
        contratos={contratos.data}
        reglas={reglas.data.filter((r) => r.servicio === servicio)}
        onVolver={volver}
      />
    );
  }
  return (
    <Pantalla
      cabecera={
        <CabeceraTitulo
          titulo={`¿Cómo se reparte ${textoServicio(servicio).con}?`}
          onVolver={volver}
        />
      }
    >
      {fallo ? (
        <ErrorConReintento
          que="cómo se reparte"
          error={fallo.error}
          onReintentar={() =>
            void Promise.all(consultas.filter((c) => c.isError).map((c) => c.refetch()))
          }
        />
      ) : (
        <Esqueleto filas={4} />
      )}
    </Pantalla>
  );
}

interface UnidadConServicios {
  id: string;
  nombre: string;
  servicios: ServiciosDeUnidad | undefined;
}

function Formulario({
  inmuebleId,
  servicio,
  unidades,
  contratos,
  reglas,
  onVolver,
}: {
  inmuebleId: string;
  servicio: TipoServicio;
  unidades: readonly UnidadConServicios[];
  contratos: readonly ContratoResumen[];
  reglas: readonly ReglaReparto[];
  onVolver: () => void;
}) {
  const router = useRouter();
  const envio = useEnvio('arrendador');
  const [mesActual] = useState(() => hoyBogota().slice(0, 7));
  const actual = reglas.find((r) => r.rige_hoy);
  const viene = reglas.find((r) => !r.rige_hoy);
  // La primera vale desde ya; un cambio, desde el mes que viene.
  const [desde, setDesde] = useState<'este' | 'siguiente'>(actual ? 'siguiente' : 'este');
  const [borrador, setBorrador] = useState(() =>
    borradorDe(
      (actual ?? viene)?.metodo ?? null,
      unidades,
      contratos,
      (actual ?? viene)?.participantes ?? [],
    ),
  );
  const mes = desde === 'este' ? mesActual : mesVecino(mesActual, 1);
  const { con, de } = textoServicio(servicio);

  // Solo entran las que dijeron «se reparte» para ese mes: lo contrario lo rechaza el servidor.
  const reparten = new Set(
    unidades.filter((u) => modoEnMes(u.servicios, servicio, mes) === 'SE_REPARTE').map((u) => u.id),
  );
  const visible = {
    ...borrador,
    // Una unidad que se sumó después de la última regla entra también.
    filas: borrador.filas
      .filter((f) => f.unidadId === null || reparten.has(f.unidadId))
      .map((f) => (f.unidadId === null ? f : { ...f, entra: true })),
  };
  const otras = unidades.filter((u) => !reparten.has(u.id));
  const listo = ajusteDe(visible);

  function guardar() {
    if (listo.ajuste === null) {
      envio.setError(listo.falta);
      return;
    }
    const { ajuste } = listo;
    void envio.enviar(
      () => crearRegla(inmuebleId, { servicio, ...ajuste, desde: mes }),
      { alExito: onVolver },
    );
  }

  return (
    <Pantalla
      testID="regla-reparto"
      cabecera={
        <CabeceraTitulo
          titulo={`¿Cómo se reparte ${con}?`}
          bajada={
            reparten.size > 1
              ? `Los ${reparten.size} ven esta regla y sus cuentas`
              : 'Quienes viven ahí ven esta regla y su cuenta'
          }
          onVolver={onVolver}
        />
      }
      pie={
        reparten.size === 0 ? undefined : (
          <>
            {envio.error ? <Aviso mensaje={envio.error} /> : null}
            <Boton
              testID="guardar-regla"
              titulo="Guardar la regla"
              detalle="Les avisamos a quienes viven ahí"
              cargando={envio.enviando}
              tituloCargando="Guardando…"
              onPress={guardar}
            />
          </>
        )
      }
    >
      {reparten.size === 0 ? (
        <EstadoVacio
          dibujo={textoServicio(servicio).dibujo}
          titulo={`Ninguna unidad reparte ${con}`}
          detalle="Primero di en cada unidad que se reparte. Tócala aquí abajo."
        />
      ) : (
        <EditorReparto
          borrador={visible}
          deshabilitado={envio.enviando}
          onCambio={(b) => {
            // Lo de las unidades que ese mes no reparten se conserva por si se cambia de mes.
            setBorrador({
              metodo: b.metodo,
              filas: borrador.filas.map((f) => b.filas.find((n) => n.unidadId === f.unidadId) ?? f),
            });
            envio.setError(null);
          }}
        />
      )}

      {listo.ajuste ? (
        <VerMas
          testID="ver-ultimo-recibo"
          titulo="Ver cómo quedaría el último recibo"
          tituloAbierto="Ocultar el último recibo"
        >
          <UltimoRecibo
            inmuebleId={inmuebleId}
            servicio={servicio}
            mesActual={mesActual}
            ajuste={listo.ajuste}
            contratos={contratos}
          />
        </VerMas>
      ) : null}

      <Grupo>
        <RespuestaPuesta
          testID="puesta-desde"
          pregunta="Vale desde"
          respuesta={mesYAnio(mes)}
        >
          {(cerrar) => (
            <BarraOpciones
              testID="desde"
              rol="radio"
              accessibilityLabel="Desde qué mes"
              opciones={[
                { clave: 'este', etiqueta: `Desde ${nombreDelMes(mesActual)}` },
                { clave: 'siguiente', etiqueta: `Desde ${nombreDelMes(mesVecino(mesActual, 1))}` },
              ]}
              activa={desde}
              onCambiar={(d) => {
                setDesde(d);
                envio.setError(null);
                cerrar();
              }}
            />
          )}
        </RespuestaPuesta>
        <Apoyo>
          {viene
            ? `Ya dijiste que desde ${mesYAnio(viene.desde).toLowerCase()} se reparte ${textoMetodo(viene.metodo)}.`
            : 'Los recibos ya repartidos no cambian.'}
        </Apoyo>
      </Grupo>

      {otras.length > 0 ? (
        <Grupo testID="no-entran">
          <Seccion>No entran</Seccion>
          {otras.map((u) => {
            const modo = modoEnMes(u.servicios, servicio, mes);
            return (
              <Fila
                key={u.id}
                testID={`no-entra-${u.id}`}
                dibujo="puerta"
                titulo={u.nombre}
                detalle={
                  modo ? `${textoModo(modo)}. Tócala si debe entrar` : `Falta decir quién paga el recibo ${de}`
                }
                onPress={() =>
                  router.push({
                    pathname: '/inmueble/[id]/unidad/[unidadId]/quien-paga',
                    params: { id: inmuebleId, unidadId: u.id, servicio },
                  } as unknown as Href)
                }
              />
            );
          })}
        </Grupo>
      ) : null}
    </Pantalla>
  );
}

/** «Así quedaría el último recibo»: la cuenta del servidor sobre un recibo de verdad. Sin recibo no se inventa. */
function UltimoRecibo({
  inmuebleId,
  servicio,
  mesActual,
  ajuste,
  contratos,
}: {
  inmuebleId: string;
  servicio: TipoServicio;
  mesActual: string;
  ajuste: NonNullable<ReturnType<typeof ajusteDe>['ajuste']>;
  contratos: readonly ContratoResumen[];
}) {
  const este = useFacturasDeInmueble(inmuebleId, mesActual);
  const anterior = useFacturasDeInmueble(inmuebleId, mesVecino(mesActual, -1));
  const ultimo = [este.data, anterior.data]
    .flatMap((lista) => (Array.isArray(lista) ? [...lista].reverse() : []))
    .find((f) => f.compartida && f.servicio === servicio && !f.anulada_en);
  // Por su contenido: cada toque arma un objeto nuevo.
  const clave = useReposado(JSON.stringify(ajuste));
  const previa = useVistaPrevia(ultimo?.id ?? '', JSON.parse(clave) as typeof ajuste, !!ultimo);
  if (!ultimo) {
    return este.isPending || anterior.isPending ? null : (
      <Apoyo>Cuando subas un recibo, aquí ves cuánto le toca a cada quien.</Apoyo>
    );
  }
  if (!previa.data) return null;
  return (
    <Grupo>
      <Seccion>Así quedaría el último recibo</Seccion>
      <CuentaDelServidor
        previa={{
          ...previa.data,
          // Es un ejemplo: lo ya repartido no cambia.
          partes: previa.data.partes.map((p) => ({
            ...p,
            valor_anterior_centavos: null,
            entregado_centavos: 0,
          })),
        }}
        servicio={servicio}
        mes={ultimo.mes}
        contratos={contratos}
      />
    </Grupo>
  );
}
