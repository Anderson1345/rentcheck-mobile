import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Text } from 'react-native';

import { type ContratoVinculado, vincularContrato } from '@/api/auth';
import { mensajeDeErrorActivacion } from '@/api/errores';
import { Aviso } from '@/componentes/Aviso';
import { ESTADOS_CONTRATO } from '@/componentes/estados';
import { CampoAcceso } from '@/componentes/v5/acceso/CampoAcceso';
import { usePegarCodigo } from '@/componentes/v5/acceso/usePegarCodigo';
import { Boton } from '@/componentes/v5/Boton';
import { Ceja } from '@/componentes/v5/Ceja';
import { Cifra } from '@/componentes/v5/Cifra';
import { FormularioV5, GrupoCampos } from '@/componentes/v5/formulario/FormularioV5';
import { estilosInquilino } from '@/componentes/v5/inquilino/estilos';
import { PantallaV5 } from '@/componentes/v5/PantallaV5';
import { Papel } from '@/componentes/v5/Papel';
import { Titular } from '@/componentes/v5/Titular';
import { useRefrescarContratosInquilino } from '@/consultas/inquilino';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { formatearCodigoEscrito, validarCodigo } from '@/sesion/codigo';
import { formatearFechaCorta } from '@/utilidades/fechas';

const MENSAJE_FORMATO = 'Revisa el código: tiene el formato RC-XXXX-XXXX.';
const RESPALDO = '/mis-contratos';

// Agregar un contrato con el código del arrendador (v5: el código primero, con «Pegar código»). La ruta es
// idempotente para la misma cuenta, así que tras un fallo sin respuesta se puede reintentar directo.
export default function AgregarContrato() {
  const router = useRouter();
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
    const estado = ESTADOS_CONTRATO[agregado.estado as keyof typeof ESTADOS_CONTRATO];
    return (
      <PantallaV5
        titulo="Contrato agregado"
        respaldo={RESPALDO}
        pie={<Boton titulo="Ver mi panel" variante="ambar" onPress={() => router.dismissAll()} />}
      >
        <Papel>
          {estado ? <Ceja>{estado.etiqueta}</Ceja> : null}
          <Titular nivel="seccion">{agregado.unidad.nombre}</Titular>
          <Text style={estilosInquilino.parrafo}>{agregado.inmueble.direccion}</Text>
          <Text style={estilosInquilino.nota}>{agregado.inmueble.ciudad}</Text>
          <Cifra tamano={13}>
            {`${formatearFechaCorta(agregado.fecha_inicio)} – ${formatearFechaCorta(agregado.fecha_fin)}`}
          </Cifra>
        </Papel>
        {agregado.estado === 'PROGRAMADO' ? (
          <Aviso tono="informacion" mensaje="Verás los datos de pago cuando el contrato empiece." />
        ) : null}
      </PantallaV5>
    );
  }

  return (
    <FormularioV5
      titulo="Agregar un contrato"
      respaldo={RESPALDO}
      accion={{
        titulo: 'Agregar contrato',
        tituloCargando: 'Agregando…',
        onPress: () => void agregar(),
      }}
      enviando={enviando}
      error={errorServidor}
    >
      <GrupoCampos>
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
          titulo="Pegar código"
          icono="copiar"
          variante="linea"
          deshabilitado={enviando}
          onPress={() => void pegar()}
        />
      </GrupoCampos>
    </FormularioV5>
  );
}
