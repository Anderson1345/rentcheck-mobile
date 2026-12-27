// Responder un reclamo (v6, pantalla 165): corregir el reparto, viendo antes cómo queda para todos, o dejarlo igual y
// explicar por qué.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { esCodigo, mensajeDeErrorEnvio } from '../../../api/errores';
import { aceptarReclamo, type Parte, type Reclamo, rechazarReclamo } from '../../../api/reparto';
import { useEnvio } from '../../../consultas/useEnvio';
import { mesYAnio } from '../../../panel/presentacion';
import { MAXIMO_RECLAMO, textoReclamo } from '../../../servicios/reparto';
import { textoServicio } from '../../../servicios/textos';
import { Aviso } from '../../Aviso';
import { CampoDinero } from '../../CampoDinero';
import { CampoTexto } from '../../CampoTexto';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { BarraOpciones } from '../Opciones';
import { Grupo, Pantalla } from '../Pantalla';
import { Apoyo, Seccion } from '../Textos';
import { acompanan, type ReciboCompartido } from './ConRecibo';
import { LoQueConto } from './LoQueConto';
import { CuentaDelServidor, EditorReparto, nombreDeParte } from './ParaRepartir';
import { ParteNoEsta } from './ParteDeAlguien';
import { useAjuste, usePreviaDe } from './Repartir';
import { rutaCompartido } from './rutas';

export function ResponderReclamo({
  recibo,
  onVolver,
}: {
  recibo: ReciboCompartido;
  onVolver: () => void;
}) {
  const { reclamoId } = useLocalSearchParams<{ reclamoId: string }>();
  const parte = recibo.reparto?.partes.find((p) => p.reclamos.some((r) => r.id === reclamoId));
  const reclamo = parte?.reclamos.find((r) => r.id === reclamoId);
  return parte && reclamo && reclamo.resuelto_en === null ? (
    <Formulario recibo={recibo} parte={parte} reclamo={reclamo} onVolver={onVolver} />
  ) : (
    <ParteNoEsta onVolver={onVolver} yaRespondido={reclamo !== undefined} />
  );
}

function Formulario({
  recibo,
  parte,
  reclamo,
  onVolver,
}: {
  recibo: ReciboCompartido;
  parte: Parte;
  reclamo: Reclamo;
  onVolver: () => void;
}) {
  const { params, factura, contratos, refrescar } = recibo;
  const router = useRouter();
  const envio = useEnvio('arrendador');
  const [respuesta, setRespuesta] = useState<'corregir' | 'igual' | null>(null);
  const [explicacion, setExplicacion] = useState('');
  const edicion = useAjuste(recibo);
  const { previa, alDia } = usePreviaDe(factura.id, edicion.ajuste);
  const datos = previa.data;
  const nombre = nombreDeParte(parte, contratos);
  const verRecibo = () => router.replace(rutaCompartido(factura.id, null, acompanan(params)));

  function corregir() {
    if (edicion.ajuste === null) {
      envio.setError(edicion.falta);
      return;
    }
    if (!datos || !alDia) return;
    if (!datos.cambia) {
      envio.setError('Queda igual que antes. Cambia algo, o déjalo así y explica por qué.');
      return;
    }
    const { ajuste } = edicion;
    void envio.enviar(() => aceptarReclamo(reclamo.id, datos.huella, ajuste), {
      alExito: verRecibo,
      atender: (falla) => {
        if (!esCodigo(falla, 'REPARTO_CAMBIO')) return false;
        void previa.refetch();
        envio.setError(mensajeDeErrorEnvio(falla));
        return true;
      },
    });
  }
  function dejarIgual() {
    if (explicacion.trim() === '') {
      envio.setError(`Cuéntale a ${nombre} por qué queda igual.`);
      return;
    }
    void envio.enviar(() => rechazarReclamo(reclamo.id, explicacion), { alExito: verRecibo });
  }

  return (
    <Pantalla
      testID="responder-reclamo"
      cabecera={
        <CabeceraTitulo
          titulo={`${nombre}: ${textoReclamo(reclamo.motivo).replace(/^./, (l) => l.toLowerCase())}`}
          bajada={`Sobre el recibo ${textoServicio(factura.servicio).de}, ${mesYAnio(factura.mes).toLowerCase()}`}
          onVolver={onVolver}
        />
      }
      pie={
        respuesta === null ? undefined : (
          <>
            {envio.error ? <Aviso mensaje={envio.error} /> : null}
            {respuesta === 'corregir' ? (
              <Boton
                testID="corregir-reparto"
                titulo="Corregir y repartir otra vez"
                detalle="Quienes reparten el recibo ven el cambio"
                cargando={envio.enviando}
                tituloCargando="Enviando…"
                deshabilitado={!alDia && edicion.ajuste !== null}
                onPress={corregir}
              />
            ) : (
              <Boton
                testID="dejarlo-igual"
                titulo="Dejarlo así"
                detalle={`${nombre} ve tu explicación`}
                cargando={envio.enviando}
                tituloCargando="Enviando…"
                onPress={dejarIgual}
              />
            )}
          </>
        )
      }
    >
      <AvisoSinConexion hayDatos />
      <LoQueConto
        reclamo={reclamo}
        titulo={`Lo que dijo ${nombre}`}
        quienResponde="tú"
        renovar={async () =>
            (await refrescar()).reparto?.partes
              .flatMap((x) => x.reclamos)
              .find((x) => x.id === reclamo.id) ?? null}
      />
      <Grupo>
        <Seccion>¿Qué haces?</Seccion>
        <BarraOpciones
          testID="respuesta"
          rol="radio"
          accessibilityLabel="Qué haces con el reclamo"
          opciones={[
            { clave: 'corregir', etiqueta: 'Corregirlo' },
            { clave: 'igual', etiqueta: 'Dejarlo así' },
          ]}
          activa={respuesta}
          onCambiar={(r) => {
            setRespuesta(r);
            envio.setError(null);
            if (r === 'corregir') edicion.abrir();
          }}
        />
      </Grupo>
      {respuesta === 'corregir' ? (
        <>
          {edicion.borrador ? (
            <Grupo>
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
          ) : (
            <Esqueleto filas={3} />
          )}
          {datos ? (
            <Grupo>
              <Seccion>Si lo cambias, queda así</Seccion>
              <CuentaDelServidor
                previa={datos}
                servicio={factura.servicio}
                mes={factura.mes}
                contratos={contratos}
              />
            </Grupo>
          ) : previa.isError ? (
            <ErrorConReintento que="cómo queda la cuenta" error={previa.error} onReintentar={() => void previa.refetch()} />
          ) : (
            <Esqueleto filas={3} />
          )}
          <Apoyo>Es solo para este recibo. La regla de los demás meses se cambia aparte.</Apoyo>
        </>
      ) : null}
      {respuesta === 'igual' ? (
        <CampoTexto
          etiqueta="¿Por qué queda igual?"
          valor={explicacion}
          onCambio={(t) => {
            setExplicacion(t);
            envio.setError(null);
          }}
          ayuda={`Se lo mostramos a ${nombre}, con la fecha de hoy.`}
          keyboardType="default"
          autoCapitalize="sentences"
          maxLength={MAXIMO_RECLAMO}
          multiline
        />
      ) : null}
    </Pantalla>
  );
}
