// Antes de enviar (v6, pantallas 163 y 165): la cuenta la hace el servidor y se manda con su huella. Si algo cambió
// entre tanto, no se envía nada: se vuelve a pedir y se mira otra vez.
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { esCodigo, mensajeDeErrorEnvio } from '../../../api/errores';
import { type AjusteReparto, confirmarReparto, type Reparto } from '../../../api/reparto';
import { useContratos } from '../../../consultas/contratos';
import { useReglas, useVistaPrevia } from '../../../consultas/reparto';
import { useErrorVigente } from '../../../consultas/envioVigente';
import { useEnvio } from '../../../consultas/useEnvio';
import { mesYAnio } from '../../../panel/presentacion';
import { ajusteDe, type BorradorReparto, borradorDe, textoMetodo } from '../../../servicios/reparto';
import { textoServicio } from '../../../servicios/textos';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { Aviso } from '../../Aviso';
import { CampoDinero } from '../../CampoDinero';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { EstadoVacio } from '../EstadoVacio';
import { AvisoV6 } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { Seccion } from '../Textos';
import { acompanan, type ReciboCompartido } from './ConRecibo';
import { CuentaDelServidor, EditorReparto, useReposado } from './ParaRepartir';
import { rutaCompartido, rutaRegla } from './rutas';

/** Lo que se cambia solo en este recibo. Las unidades salen de la regla y de lo que ya se repartió. */
export function useAjuste({ params, factura, reparto }: ReciboCompartido) {
  const consultaContratos = useContratos();
  const contratos = consultaContratos.data;
  // Solo hace falta para cambiar algo: hasta entonces no se pide.
  const [abierto, setAbierto] = useState(false);
  const reglas = useReglas(factura.inmueble_id ?? params.inmuebleId ?? '', abierto);
  const deRegla = Array.isArray(reglas.data)
    ? reglas.data.filter((r) => r.servicio === factura.servicio)
    : [];
  const regla = deRegla.find((r) => r.rige_hoy) ?? deRegla.at(0);
  const [borrador, setBorrador] = useState<BorradorReparto | null>(null);
  const [valor, setValor] = useState<number | null>(factura.valor_centavos);

  /** Parte de lo repartido; de la regla salen las unidades que ese mes no participaron. */
  function inicial(): BorradorReparto {
    const metodo = reparto?.metodo ?? regla?.metodo ?? null;
    const repartidas = (reparto?.partes ?? [])
      // Quien ya salió de este recibo sigue en la lista con peso cero: no vuelve a entrar solo.
      .filter((p) => p.peso > 0 || metodo === 'PORCENTAJE')
      .map((p) => ({
        unidad_id: p.contrato_id
          ? (contratos?.find((c) => c.id === p.contrato_id)?.unidad_id ??
            regla?.participantes.find((r) => r.unidad === p.unidad)?.unidad_id ??
            '')
          : null,
        unidad: p.unidad,
        peso: p.peso,
      }));
    const mismas = regla && regla.metodo === metodo ? regla.participantes : [];
    // Lo de quien arrienda puede traer sumadas las unidades libres: si la regla lo dice, vale lo de la regla.
    const deLaRegla = new Map(mismas.map((p) => [p.unidad_id, p] as const));
    const pesos = [
      ...repartidas
        .filter((p) => p.unidad_id !== '' && (p.unidad_id !== null || mismas.length === 0)),
      ...mismas.filter((p) => !repartidas.some((r) => r.unidad_id !== null && r.unidad_id === p.unidad_id)),
    ];
    const unidades = pesos.flatMap((p) =>
      p.unidad_id === null
        ? []
        : [{ id: p.unidad_id, nombre: p.unidad ?? deLaRegla.get(p.unidad_id)?.unidad ?? 'Unidad' }],
    );
    return borradorDe(metodo, unidades, contratos, pesos);
  }

  const puede = contratos !== undefined && (reparto !== null || regla !== undefined);
  if (abierto && borrador === null && !reglas.isLoading && puede) setBorrador(inicial());

  const escrito = borrador ? ajusteDe(borrador) : { ajuste: null, falta: null };
  const cambiaValor = valor !== null && valor !== factura.valor_centavos;
  const falta =
    escrito.falta ?? (valor === null || valor < 1 ? 'Escribe cuánto dice el recibo.' : null);
  const ajuste: AjusteReparto | null = falta
    ? null
    : { ...(escrito.ajuste ?? {}), ...(cambiaValor ? { valor_centavos: valor } : {}) };
  return {
    borrador,
    setBorrador,
    valor,
    setValor,
    abierto,
    abrir: () => setAbierto(true),
    /** Lo que falta para saber entre qué unidades se reparte, si no se pudo traer. */
    fallo:
      borrador === null
        ? ([reglas, consultaContratos].find((c) => c.isError && c.data === undefined) ?? null)
        : null,
    ajuste,
    falta,
  };
}

/** La vista previa de lo que hay escrito, y si con ella ya se puede enviar. */
export function usePreviaDe(facturaId: string, ajuste: AjusteReparto | null) {
  const escrito = ajuste === null ? null : JSON.stringify(ajuste);
  const reposado = useReposado(escrito);
  const [ultimo, setUltimo] = useState(reposado ?? '{}');
  // Con algo a medio escribir se sigue viendo la última cuenta buena.
  if (reposado !== null && reposado !== ultimo) setUltimo(reposado);
  const previa = useVistaPrevia(facturaId, JSON.parse(ultimo) as AjusteReparto);
  const alDia = escrito === ultimo && previa.isSuccess && !previa.isPlaceholderData && !previa.isFetching;
  return { previa, alDia };
}

export function Repartir({ recibo, onVolver }: { recibo: ReciboCompartido; onVolver: () => void }) {
  const { params, factura, reparto, contratos } = recibo;
  const router = useRouter();
  const envio = useEnvio('arrendador');
  const error = useErrorVigente(envio, reparto?.version ?? null);
  const edicion = useAjuste(recibo);
  const { previa, alDia } = usePreviaDe(factura.id, edicion.ajuste);
  const datos = previa.data;
  const { de } = textoServicio(factura.servicio);
  const cuantos = datos?.partes.filter((p) => p.contrato_id !== null).length ?? 0;
  const sinRegla = esCodigo(previa.error, 'SIN_REGLA');
  const inmuebleId = factura.inmueble_id ?? params.inmuebleId;
  const verRecibo = () => router.replace(rutaCompartido(factura.id, null, acompanan(params)));

  function enviar() {
    if (edicion.ajuste === null) {
      envio.setError(edicion.falta);
      return;
    }
    if (!datos || !alDia) return;
    const { ajuste } = edicion;
    void envio.enviar<Reparto>(() => confirmarReparto(factura.id, datos.huella, ajuste), {
      alExito: verRecibo,
      atender: (falla) => {
        if (!esCodigo(falla, 'REPARTO_CAMBIO')) return false;
        void previa.refetch();
        envio.setError(mensajeDeErrorEnvio(falla));
        return true;
      },
    });
  }

  if (factura.anulada_en) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="El recibo" onVolver={onVolver} />}>
        <EstadoVacio
          dibujo="recibosolo"
          titulo="Este recibo está anulado"
          detalle="Ya no se reparte."
          accion={{ titulo: 'Volver', onPress: onVolver }}
        />
      </Pantalla>
    );
  }
  return (
    <Pantalla
      testID="repartir-recibo"
      cabecera={
        <CabeceraTitulo
          titulo="¿Está bien la cuenta?"
          bajada={`El recibo ${de}, ${mesYAnio(factura.mes).toLowerCase()}`}
          onVolver={onVolver}
        />
      }
      pie={
        <>
          {error ? <Aviso mensaje={error} /> : null}
          {datos && !datos.cambia && alDia ? (
            <Boton
              testID="ya-repartido"
              titulo="Ya está repartido así"
              detalle="Volver al recibo"
              onPress={verRecibo}
            />
          ) : datos ? (
            <Boton
              testID="enviar-reparto"
              titulo={reparto ? 'Enviar el cambio' : cuantos > 1 ? `Enviar a los ${cuantos}` : 'Enviar'}
              detalle="Cada quien ve su parte y el recibo"
              cargando={envio.enviando}
              tituloCargando="Enviando…"
              deshabilitado={!alDia && edicion.ajuste !== null}
              onPress={enviar}
            />
          ) : null}
        </>
      }
    >
      <AvisoSinConexion hayDatos={datos !== undefined} />
      {factura.deuda_anterior_centavos > 0 ? (
        <AvisoV6
          testID="deuda-de-antes"
          tono="ambar"
          dibujo="alerta"
          titulo={`El recibo trae ${centavosAPesosTexto(factura.deuda_anterior_centavos)} de antes`}
          texto="Es una deuda vieja. No la repartimos: puede que no sea de quienes viven ahora."
        />
      ) : null}

      {datos ? (
        <Grupo>
          <Seccion>{`Queda así, ${textoMetodo(datos.metodo)}`}</Seccion>
          <CuentaDelServidor
            previa={datos}
            servicio={factura.servicio}
            mes={factura.mes}
            contratos={contratos}
          />
        </Grupo>
      ) : previa.isPending ? (
        <Esqueleto filas={4} />
      ) : null}
      {previa.isError ? (
        <>
          <ErrorConReintento que="cómo queda la cuenta" error={previa.error} onReintentar={() => void previa.refetch()} />
          {sinRegla && inmuebleId ? (
            <Boton
              testID="decir-regla"
              variante="secundario"
              titulo="Decir cómo se reparte"
              onPress={() => router.push(rutaRegla(inmuebleId, factura.servicio))}
            />
          ) : null}
        </>
      ) : null}

      {edicion.borrador ? (
        <Grupo testID="solo-este">
          <Seccion>Solo para este recibo</Seccion>
          <CampoDinero
            etiqueta="Valor del recibo"
            valorCentavos={edicion.valor}
            onCambio={(v) => {
              edicion.setValor(v);
              envio.setError(null);
            }}
            ayuda="Sin la deuda de antes."
          />
          <EditorReparto
            borrador={edicion.borrador}
            deshabilitado={envio.enviando}
            onCambio={(b) => {
              edicion.setBorrador(b);
              envio.setError(null);
            }}
          />
        </Grupo>
      ) : edicion.fallo ? (
        <ErrorConReintento
          que="cómo se reparte"
          error={edicion.fallo.error}
          onReintentar={() => void edicion.fallo?.refetch()}
        />
      ) : edicion.abierto ? (
        <Esqueleto filas={3} />
      ) : contratos !== undefined && (reparto !== null || datos || (previa.isError && !sinRegla)) ? (
        <Enlace titulo="Cambiar algo solo en este recibo" onPress={edicion.abrir} />
      ) : null}
    </Pantalla>
  );
}
