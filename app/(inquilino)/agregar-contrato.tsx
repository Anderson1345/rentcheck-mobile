import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';

import { type ContratoVinculado, vincularContrato } from '@/api/auth';
import { mensajeDeErrorActivacion } from '@/api/errores';
import { Aviso } from '@/componentes/Aviso';
import { CampoAcceso } from '@/componentes/v5/acceso/CampoAcceso';
import { usePegarCodigo } from '@/componentes/v5/acceso/usePegarCodigo';
import { useVolver } from '@/componentes/v5/PantallaV5';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraMomento } from '@/componentes/v6/Cabeceras';
import { LineaResultado, ResultadoAccion } from '@/componentes/v6/contratos/ResultadoAccion';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { useRefrescarContratosInquilino } from '@/consultas/inquilino';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { formatearCodigoEscrito, validarCodigo } from '@/sesion/codigo';
import { formatearFechaLarga } from '@/utilidades/fechas';

const MENSAJE_FORMATO = 'Revisa el código: tiene el formato RC-XXXX-XXXX.';
const RESPALDO = '/mis-contratos';

// Agregar un contrato con el código del arrendador (v6, pantalla 92: el código primero, con «Pegar el código»). La ruta es
// idempotente para la misma cuenta, así que tras un fallo sin respuesta se puede reintentar directo.
export default function AgregarContrato() {
  const router = useRouter();
  const volver = useVolver(RESPALDO);
  const { seleccionar } = useContratoSeleccionado();
  const refrescarLista = useRefrescarContratosInquilino();
  const [valor, setValor] = useState('');
  const [errorCampo, setErrorCampo] = useState<string | undefined>();
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [agregado, setAgregado] = useState<ContratoVinculado | null>(null);
  // Un solo envío a la vez, aunque el botón reciba dos toques antes de repintarse.
  const enCurso = useRef(false);
  const { pegar, anotarCambio } = usePegarCodigo({ alPegar: escribir, alFallar: setErrorCampo });

  function escribir(texto: string) {
    anotarCambio();
    setValor(formatearCodigoEscrito(texto));
    setErrorCampo(undefined);
  }

  async function agregar() {
    if (enCurso.current) return;
    const resultado = validarCodigo(valor);
    // Un código mal formado no se envía: cada fallo en el servidor cuenta para el bloqueo.
    if (!resultado.valido) {
      setErrorCampo(MENSAJE_FORMATO);
      return;
    }
    enCurso.current = true;
    anotarCambio();
    setErrorCampo(undefined);
    setErrorServidor(null);
    setEnviando(true);
    try {
      const contrato = await vincularContrato(resultado.codigo);
      seleccionar(contrato.id);
      void refrescarLista();
      setAgregado(contrato);
    } catch (error) {
      setErrorServidor(mensajeDeErrorActivacion(error));
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  }

  if (agregado) {
    const { unidad, inmueble, fecha_inicio, fecha_fin, estado } = agregado;
    return (
      <ResultadoAccion
        dibujo="llave"
        titulo="Contrato agregado"
        acciones={<Boton titulo="Ver mi inicio" onPress={() => router.dismissAll()} />}
      >
        <LineaResultado>{`${unidad.nombre}, ${inmueble.direccion}, ${inmueble.ciudad}.`}</LineaResultado>
        <LineaResultado>
          {`Del ${formatearFechaLarga(fecha_inicio)} al ${formatearFechaLarga(fecha_fin)}.`}
        </LineaResultado>
        {estado === 'PROGRAMADO' ? (
          <LineaResultado>Verás los datos de pago cuando el contrato empiece.</LineaResultado>
        ) : null}
      </ResultadoAccion>
    );
  }

  return (
    <Pantalla
      cabecera={
        <CabeceraMomento
          tema="menta"
          titulo="Agrega otro contrato"
          bajada="Con el código que te dieron"
          dibujo="llave"
          onVolver={volver}
        />
      }
      pie={
        <>
          {errorServidor ? <Aviso mensaje={errorServidor} /> : null}
          <Boton
            titulo="Agregar"
            tituloCargando="Agregando…"
            cargando={enviando}
            onPress={() => void agregar()}
          />
        </>
      }
    >
      <Grupo>
        <CampoAcceso
          etiqueta="Código de acceso"
          variante="codigo"
          placeholder="RC-0000-0000"
          valor={valor}
          onCambio={escribir}
          error={errorCampo}
          ayuda="Es el código que te dio tu arrendador."
          autoCapitalize="characters"
          autoComplete="off"
          returnKeyType="go"
          editable={!enviando}
          onSubmitEditing={() => void agregar()}
        />
        <Boton
          titulo="Pegar el código"
          icono="copiar"
          variante="secundario"
          deshabilitado={enviando}
          onPress={() => void pegar()}
        />
      </Grupo>
    </Pantalla>
  );
}
