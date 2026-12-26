// Corregir un dato: cada uno en una línea, con «Cambiar». La persona y el arriendo se guardan por rutas distintas: solo se
// envía lo que cambió, y de cada parte se dice por separado si quedó. Cambiar la cédula anula el código anterior y se
// confirma antes; un arriendo por encima del tope legal se confirma como al crear (D-23). El depósito, solo fuera de
// vivienda.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ErrorApi } from '../../../api/cliente';
import {
  type ContratoDetalle,
  corregirContrato,
  corregirInquilino,
  type RespuestaCorreccion,
} from '../../../api/contratos';
import { puedeCorregir } from '../../../contratos/acciones';
import {
  camposCambiadosContrato,
  camposCambiadosInquilino,
  type CuerpoCorregirContrato,
  erroresCorreccion,
  type ErroresCorreccion,
  erroresInquilino,
  valoresDeContrato,
  type ValoresCorreccion,
  type ValoresInquilino,
} from '../../../contratos/correccion';
import { numeroDe } from '../../../contratos/detallesError';
import { esPlantillaVivienda } from '../../../contratos/plantilla';
import { useEnvioReintentable } from '../../../contratos/useAccionContrato';
import { yaExistia } from '../../../existente/reglas';
import { primerNombre } from '../../../pagos/presentacion';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga, hoyBogota } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { CampoDinero } from '../../CampoDinero';
import { CampoTexto } from '../../CampoTexto';
import { AccionNoDisponible, confirmarAccion, MensajeAccion } from '../../contratos/AccionesContrato';
import { CodigoAcceso, EnviarCodigo } from '../../contratos/CodigoAcceso';
import { SelectorFecha } from '../../contratos/SelectorFecha';
import { ResultadoCorreccion } from '../../contratos/TerminacionYCorreccion';
import { Boton } from '../Boton';
import { Formulario } from '../Formulario';
import { AvisoV6 } from '../Listas';
import { HojaTope } from '../nuevo-contrato/Hojas';
import { Grupo } from '../Pantalla';
import { RespuestaPuesta } from '../RespuestaPuesta';
import { Seccion } from '../Textos';
import { ResultadoAccion } from './ResultadoAccion';

const vacio = (cambios: object) => Object.keys(cambios).length === 0;
const oNada = (texto: string) => texto.trim() || null;

const deLaPersona = (c: ContratoDetalle): ValoresInquilino => ({
  nombre: c.inquilino.nombre,
  telefono: c.inquilino.telefono ?? '',
  cedula: c.inquilino.cedula ?? '',
});

/** Las partes que se han mandado a guardar. */
interface Mandadas {
  persona: boolean;
  arriendo: boolean;
}

export function CorregirDatos({ contrato }: { contrato: ContratoDetalle }) {
  const router = useRouter();
  const [hoy] = useState(() => hoyBogota());
  const [persona, setPersona] = useState(() => deLaPersona(contrato));
  const [arriendo, setArriendo] = useState(() => valoresDeContrato(contrato));
  const [erroresPersona, setErroresPersona] = useState<ReturnType<typeof erroresInquilino>>({});
  const [erroresArriendo, setErroresArriendo] = useState<ErroresCorreccion>({});
  const [sinCambios, setSinCambios] = useState(false);
  const [mandadas, setMandadas] = useState<Mandadas>({ persona: false, arriendo: false });
  /** Lo último que quedó de la persona: si el arriendo falla, no se vuelve a mandar. */
  const [personaGuardada, setPersonaGuardada] = useState<ValoresInquilino | null>(null);
  /** Igual del arriendo, por si el contrato que se tiene aún no se ha vuelto a leer. */
  const [arriendoGuardado, setArriendoGuardado] = useState<ValoresCorreccion | null>(null);
  const envioPersona = useEnvioReintentable<RespuestaCorreccion>(contrato.id);
  const envioArriendo = useEnvioReintentable<RespuestaCorreccion>(contrato.id);
  const [tope, setTope] = useState<{
    canonCentavos: number;
    topeCentavos: number | null;
    cambios: CuerpoCorregirContrato;
  } | null>(null);
  const existia = yaExistia(contrato);
  const vivienda = esPlantillaVivienda(contrato.tipo_plantilla);
  const original = personaGuardada ?? deLaPersona(contrato);

  const quedoPersona = mandadas.persona && envioPersona.fase === 'exito';
  const quedoArriendo = mandadas.arriendo && envioArriendo.fase === 'exito';
  const yaQuedo: Mandadas = { persona: quedoPersona, arriendo: quedoArriendo };
  const enviando = envioPersona.fase === 'enviando' || envioArriendo.fase === 'enviando';
  const listo =
    (mandadas.persona || mandadas.arriendo) &&
    (!mandadas.persona || quedoPersona) &&
    (!mandadas.arriendo || quedoArriendo);

  if (listo) {
    const nuevo = quedoPersona ? envioPersona.resultado?.codigo_acceso : undefined;
    const nombre = persona.nombre.trim();
    const partes = [
      quedoPersona ? { titulo: 'La persona', respuesta: envioPersona.resultado, trasDuda: envioPersona.trasDuda } : null,
      quedoArriendo ? { titulo: 'El arriendo', respuesta: envioArriendo.resultado, trasDuda: envioArriendo.trasDuda } : null,
    ].filter((p) => p !== null);
    return (
      <ResultadoAccion
        dibujo="contrato"
        titulo="Datos corregidos"
        acciones={
          nuevo ? (
            <>
              <EnviarCodigo acceso={nuevo} nombreInquilino={nombre} />
              <Boton titulo="Volver al contrato" variante="secundario" onPress={() => router.back()} />
            </>
          ) : undefined
        }
      >
        {partes.map(({ titulo, respuesta, trasDuda }) =>
          respuesta ? (
            <Grupo key={titulo}>
              {partes.length > 1 ? <Seccion>{titulo}</Seccion> : null}
              <ResultadoCorreccion
                contratoId={contrato.id}
                respuesta={respuesta}
                sinDocumento={existia}
                trasDuda={trasDuda}
              />
            </Grupo>
          ) : null,
        )}
        {nuevo ? (
          // Solo el código nuevo: el anterior ya no sirve y no se vuelve a mostrar.
          <CodigoAcceso acceso={nuevo} nombreInquilino={nombre} />
        ) : null}
      </ResultadoAccion>
    );
  }

  // Antes de enviar, la pantalla solo se ofrece cuando el contrato la ofrecería.
  if (!mandadas.persona && !mandadas.arriendo && !puedeCorregir(contrato)) {
    return <AccionNoDisponible />;
  }

  const ponerPersona = (parcial: Partial<ValoresInquilino>) =>
    setPersona((v) => ({ ...v, ...parcial }));
  const poner = (parcial: Partial<ValoresCorreccion>) => setArriendo((v) => ({ ...v, ...parcial }));

  function guardar() {
    setSinCambios(false);
    const dePersona = erroresInquilino(persona, { sinCedula: original.cedula === '' });
    const deArriendo = erroresCorreccion(contrato, arriendo, hoy);
    setErroresPersona(dePersona);
    setErroresArriendo(deArriendo);
    if (!vacio(dePersona) || !vacio(deArriendo)) return;
    const cambiosPersona = camposCambiadosInquilino(original, persona);
    const cambiosArriendo =
      arriendo === arriendoGuardado ? {} : camposCambiadosContrato(contrato, arriendo);
    if (vacio(cambiosPersona) && vacio(cambiosArriendo)) {
      // Si una parte ya quedó y lo de la otra se deshizo, no falta nada.
      if (yaQuedo.persona || yaQuedo.arriendo) setMandadas(yaQuedo);
      else setSinCambios(true);
      return;
    }
    const enviar = () => void enviarLoQueCambio(cambiosPersona, cambiosArriendo);
    if (cambiosPersona.cedula !== undefined) {
      confirmarAccion(
        original.cedula ? 'Cambiar la cédula' : 'Agregar la cédula',
        'El código de acceso anterior dejará de servir y se genera uno nuevo.',
        'Guardar',
        enviar,
      );
    } else {
      enviar();
    }
  }

  /** Una después de la otra; que falle la primera no impide guardar la segunda. */
  async function enviarLoQueCambio(
    cambiosPersona: ReturnType<typeof camposCambiadosInquilino>,
    cambiosArriendo: CuerpoCorregirContrato,
  ) {
    const conPersona = !vacio(cambiosPersona);
    const conArriendo = !vacio(cambiosArriendo);
    setMandadas({
      persona: conPersona || yaQuedo.persona,
      arriendo: conArriendo || yaQuedo.arriendo,
    });
    if (conPersona) {
      await envioPersona.enviar(async () => {
        const respuesta = await corregirInquilino(contrato.id, cambiosPersona);
        setPersonaGuardada(persona);
        return respuesta;
      });
    }
    if (conArriendo) await enviarArriendo(cambiosArriendo);
  }

  function enviarArriendo(cambios: CuerpoCorregirContrato) {
    return envioArriendo.enviar(
      async () => {
        const respuesta = await corregirContrato(contrato.id, cambios);
        setArriendoGuardado(arriendo);
        return respuesta;
      },
      (falla) => {
        if (!(falla instanceof ErrorApi) || falla.codigo !== 'CANON_SUPERA_TOPE_LEGAL')
          return false;
        setTope({
          canonCentavos: numeroDe(falla.detalles, 'canon_centavos') ?? cambios.canon_centavos ?? 0,
          topeCentavos: numeroDe(falla.detalles, 'tope_centavos'),
          cambios,
        });
        return true;
      },
    );
  }

  return (
    <Formulario
      titulo="Corregir un dato"
      bajada={`Contrato de ${primerNombre(contrato.inquilino.nombre)}, ${contrato.unidad.nombre}`}
      respaldo={{ pathname: '/contrato/[id]', params: { id: contrato.id } }}
      accion={{
        titulo: 'Guardar',
        detalle: existia ? undefined : 'Se hace una versión nueva',
        onPress: guardar,
      }}
      enviando={enviando}
      sobreElBoton={
        <>
          {sinCambios ? <Aviso tono="informacion" mensaje="No hiciste ningún cambio." /> : null}
          {quedoPersona ? (
            <Aviso tono="exito" mensaje="Los datos de la persona quedaron guardados." />
          ) : null}
          {quedoArriendo ? (
            <Aviso tono="exito" mensaje="Los datos del arriendo quedaron guardados." />
          ) : null}
          {[
            { envio: envioPersona, no: 'Los datos de la persona no quedaron.' },
            { envio: envioArriendo, no: 'Los datos del arriendo no quedaron.' },
          ].map(({ envio, no }) =>
            envio.error ? (
              <View key={no} style={{ gap: 6 }}>
                <Aviso tono="advertencia" mensaje={no} />
                <MensajeAccion
                  fase="inactivo"
                  error={envio.error}
                  onVerificar={() => undefined}
                  recargable={envio.recargable}
                  onRecargar={() => void envio.recargar()}
                />
              </View>
            ) : null,
          )}
        </>
      }
    >
      <AvisoV6
        dibujo="candado"
        titulo="Todavía puedes corregir"
        texto={`Cuando ${primerNombre(contrato.inquilino.nombre)} entre con su código, estos datos quedan fijos.`}
      />

      <View testID="corregir-persona">
        <Seccion style={{ marginBottom: 10 }}>La persona</Seccion>
        <RespuestaPuesta
          conListo
          pregunta="Nombre"
          respuesta={oNada(persona.nombre)}
          abierta={Boolean(erroresPersona.nombre)}
        >
          {() => (
            <CampoTexto
              etiqueta="Nombre"
              valor={persona.nombre}
              onCambio={(nombre) => ponerPersona({ nombre })}
              error={erroresPersona.nombre}
              keyboardType="default"
              autoCapitalize="words"
              returnKeyType="done"
            />
          )}
        </RespuestaPuesta>
        <RespuestaPuesta
          conListo
          pregunta="Cédula"
          respuesta={oNada(persona.cedula)}
          abierta={Boolean(erroresPersona.cedula)}
        >
          {() => (
            <CampoTexto
              etiqueta="Cédula"
              valor={persona.cedula}
              onCambio={(cedula) => ponerPersona({ cedula })}
              ayuda={
                original.cedula
                  ? 'Si la cambias, se crea un código nuevo y el anterior deja de servir.'
                  : 'Hace falta si después le haces un contrato. Al agregarla se crea un código nuevo y el anterior deja de servir.'
              }
              error={erroresPersona.cedula}
              keyboardType="default"
              autoCapitalize="characters"
              returnKeyType="done"
            />
          )}
        </RespuestaPuesta>
        <RespuestaPuesta
          conListo
          pregunta="Celular"
          respuesta={oNada(persona.telefono)}
          abierta={Boolean(erroresPersona.telefono)}
        >
          {() => (
            <CampoTexto
              etiqueta="Celular"
              valor={persona.telefono}
              onCambio={(telefono) => ponerPersona({ telefono })}
              error={erroresPersona.telefono}
              keyboardType="phone-pad"
              returnKeyType="done"
            />
          )}
        </RespuestaPuesta>
      </View>

      <View testID="corregir-arriendo">
        <Seccion style={{ marginBottom: 10 }}>El arriendo</Seccion>
        <RespuestaPuesta
          conListo
          pregunta="Cada mes"
          respuesta={
            arriendo.canonCentavos === null ? null : centavosAPesosTexto(arriendo.canonCentavos)
          }
          abierta={Boolean(erroresArriendo.canonCentavos)}
        >
          {() => (
            <CampoDinero
              etiqueta="Cada mes"
              valorCentavos={arriendo.canonCentavos}
              onCambio={(canonCentavos) => poner({ canonCentavos })}
              error={erroresArriendo.canonCentavos}
            />
          )}
        </RespuestaPuesta>
        <RespuestaPuesta
          pregunta="Empieza"
          respuesta={arriendo.fechaInicio ? formatearFechaLarga(arriendo.fechaInicio) : null}
          abierta={Boolean(erroresArriendo.fechaInicio)}
        >
          {(cerrar) => (
            <SelectorFecha
              etiqueta="Empieza"
              valor={arriendo.fechaInicio}
              hoy={hoy}
              error={erroresArriendo.fechaInicio}
              onCambio={(fechaInicio) => {
                poner({ fechaInicio });
                cerrar();
              }}
            />
          )}
        </RespuestaPuesta>
        <RespuestaPuesta
          pregunta="Termina"
          respuesta={arriendo.fechaFin ? formatearFechaLarga(arriendo.fechaFin) : null}
          abierta={Boolean(erroresArriendo.fechaFin)}
        >
          {(cerrar) => (
            <SelectorFecha
              etiqueta="Termina"
              valor={arriendo.fechaFin}
              hoy={hoy}
              error={erroresArriendo.fechaFin}
              onCambio={(fechaFin) => {
                poner({ fechaFin });
                cerrar();
              }}
            />
          )}
        </RespuestaPuesta>
        <RespuestaPuesta
          conListo
          pregunta="Paga"
          respuesta={arriendo.diaPago.trim() ? `El día ${arriendo.diaPago.trim()}` : null}
          abierta={Boolean(erroresArriendo.diaPago)}
        >
          {() => (
            <CampoTexto
              etiqueta="Día de pago (1 a 31)"
              valor={arriendo.diaPago}
              onCambio={(diaPago) => poner({ diaPago })}
              error={erroresArriendo.diaPago}
              keyboardType="number-pad"
              maxLength={2}
              returnKeyType="done"
            />
          )}
        </RespuestaPuesta>
        <RespuestaPuesta
          conListo
          pregunta="Cómo paga"
          respuesta={oNada(arriendo.formaPago)}
          abierta={Boolean(erroresArriendo.formaPago)}
        >
          {() => (
            <CampoTexto
              etiqueta="Cómo paga"
              valor={arriendo.formaPago}
              onCambio={(formaPago) => poner({ formaPago })}
              error={erroresArriendo.formaPago}
              keyboardType="default"
              autoCapitalize="sentences"
              returnKeyType="done"
            />
          )}
        </RespuestaPuesta>
        <RespuestaPuesta
          conListo
          pregunta="A dónde paga"
          respuesta={oNada(arriendo.datosRecaudo)}
          abierta={Boolean(erroresArriendo.datosRecaudo)}
        >
          {() => (
            <CampoTexto
              etiqueta="A dónde paga"
              valor={arriendo.datosRecaudo}
              onCambio={(datosRecaudo) => poner({ datosRecaudo })}
              error={erroresArriendo.datosRecaudo}
              keyboardType="default"
              autoCapitalize="sentences"
              returnKeyType="done"
            />
          )}
        </RespuestaPuesta>
        {vivienda ? null : (
          <RespuestaPuesta
            conListo
            pregunta="Depósito"
            respuesta={
              arriendo.depositoCentavos ? centavosAPesosTexto(arriendo.depositoCentavos) : 'No tiene'
            }
            abierta={Boolean(erroresArriendo.depositoCentavos)}
          >
            {() => (
              <CampoDinero
                etiqueta="Depósito"
                valorCentavos={arriendo.depositoCentavos}
                onCambio={(depositoCentavos) => poner({ depositoCentavos })}
                error={erroresArriendo.depositoCentavos}
              />
            )}
          </RespuestaPuesta>
        )}
      </View>

      <View testID="corregir-reglas">
        <Seccion style={{ marginBottom: 10 }}>Respaldo y reglas</Seccion>
        <RespuestaPuesta
          conListo
          pregunta="Codeudor, fiador o póliza"
          respuesta={oNada(arriendo.datosFiador) ?? 'No tiene'}
        >
          {() => (
            <CampoTexto
              etiqueta="Codeudor, fiador o póliza"
              valor={arriendo.datosFiador}
              onCambio={(datosFiador) => poner({ datosFiador })}
              keyboardType="default"
              autoCapitalize="sentences"
              returnKeyType="done"
            />
          )}
        </RespuestaPuesta>
        <RespuestaPuesta
          conListo
          pregunta="Otras reglas"
          respuesta={oNada(arriendo.condiciones) ?? 'Las normales'}
        >
          {() => (
            <CampoTexto
              etiqueta="Otras reglas"
              valor={arriendo.condiciones}
              onCambio={(condiciones) => poner({ condiciones })}
              keyboardType="default"
              autoCapitalize="sentences"
              multiline
            />
          )}
        </RespuestaPuesta>
      </View>

      {tope ? (
        <HojaTope
          titulo="¿Guardar con este arriendo?"
          confirmar="Guardar con este canon"
          canonCentavos={tope.canonCentavos}
          topeCentavos={tope.topeCentavos}
          onConfirmar={() => {
            setTope(null);
            void enviarArriendo({ ...tope.cambios, confirmar_supera_tope: true });
          }}
          onCambiar={() => setTope(null)}
          onCerrar={() => setTope(null)}
        />
      ) : null}
    </Formulario>
  );
}
