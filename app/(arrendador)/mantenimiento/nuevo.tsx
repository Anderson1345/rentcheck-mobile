import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import type { ContratoDetalle } from '@/api/contratos';
import { anotarArreglo, type UrgenciaSolicitud } from '@/api/mantenimiento';
import { CampoDinero } from '@/componentes/CampoDinero';
import { CampoTexto } from '@/componentes/CampoTexto';
import { CargaContrato } from '@/componentes/contratos/AccionesContrato';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { urgenciaArreglo } from '@/componentes/v6/arreglos/textos';
import { EscogerArriendo } from '@/componentes/v6/contratos/EscogerArriendo';
import { Formulario, GrupoCampos } from '@/componentes/v6/Formulario';
import { BarraOpciones } from '@/componentes/v6/Opciones';
import { CampoCuando, type Cuando, fechaDeCuando } from '@/componentes/v6/pagos/CamposDePago';
import { RespuestaPuesta } from '@/componentes/v6/RespuestaPuesta';
import { useEnvio } from '@/consultas/useEnvio';
import { MAXIMO_DESCRIPCION, validarDescripcion } from '@/mantenimiento/reglas';
import { diaDePeriodo } from '@/pagos/reglas';
import { primerNombre } from '@/pagos/presentacion';
import { BorradorIdempotente } from '@/utilidades/borradorIdempotente';
import { hoyBogota } from '@/utilidades/fechas';

// Anotar un arreglo que pidieron de palabra o que hizo quien arrienda, también ya terminado (`arreglo-anotar`).
export default function AnotarUnArreglo() {
  const { contratoId } = useLocalSearchParams<{ contratoId?: string }>();
  const volver = useVolver('/mantenimiento');
  const [elegido, setElegido] = useState<string | null>(null);
  const contrato = contratoId ?? elegido;
  if (!contrato) {
    return (
      <EscogerArriendo
        testID="quien-arreglo"
        titulo="¿Dónde fue?"
        bajada="Anotar un arreglo"
        vacio="Cuando tengas uno, aquí anotas sus arreglos."
        onVolver={volver}
        onElegir={setElegido}
      />
    );
  }
  return (
    <CargaContrato key={contrato} id={contrato} titulo="Anota un arreglo" respaldo="/mantenimiento">
      {(detalle) => <Anotar contrato={detalle} />}
    </CargaContrato>
  );
}

const URGENCIAS = (['BAJO', 'MEDIO', 'ALTO'] as const).map((clave) => ({
  clave,
  etiqueta: urgenciaArreglo[clave],
}));

function Anotar({ contrato }: { contrato: ContratoDetalle }) {
  const router = useRouter();
  const envio = useEnvio('arrendador');
  const [borrador] = useState(() => new BorradorIdempotente());
  const [hoy] = useState(() => hoyBogota());
  const nombre = primerNombre(contrato.inquilino.nombre);
  // En un contrato que ya terminó solo se anota lo que ya quedó.
  const abierto = contrato.estado === 'ACTIVO';

  const [descripcion, setDescripcion] = useState('');
  const [pidio, setPidio] = useState<'INQUILINO' | 'ARRENDADOR'>('INQUILINO');
  const [listo, setListo] = useState(!abierto);
  const [cuando, setCuando] = useState<Cuando>('HOY');
  const [otroDia, setOtroDia] = useState(hoy);
  const [urgencia, setUrgencia] = useState<UrgenciaSolicitud>('MEDIO');
  const [costo, setCosto] = useState<number | null>(null);
  const [error, setError] = useState<string | undefined>();

  const minimo = diaDePeriodo(contrato.fecha_inicio);
  const fecha = fechaDeCuando(cuando, hoy, otroDia);
  const conPedida = !listo && pidio === 'INQUILINO';

  function guardar() {
    const texto = validarDescripcion(descripcion);
    if ('error' in texto) {
      setError(texto.error);
      return;
    }
    const cuerpo = {
      descripcion: texto.valor,
      pedida_por: pidio,
      ...(listo ? { resuelta_el: fecha } : { urgencia }),
      ...(conPedida && fecha !== hoy ? { pedida_el: fecha } : {}),
      ...(costo !== null ? { costo_centavos: costo } : {}),
    };
    // La clave es del contenido: repetir tras un fallo no anota dos.
    const clave = borrador.claveParaEnvio([contrato.id, JSON.stringify(cuerpo)], null);
    void envio.enviar(() => anotarArreglo(contrato.id, cuerpo, clave), {
      alExito: ({ id }) =>
        router.replace({ pathname: '/mantenimiento/[id]', params: { id } } as unknown as Href),
    });
  }

  return (
    <Formulario
      titulo="Anota un arreglo"
      bajada={`${nombre}, ${contrato.unidad?.nombre}`}
      respaldo="/mantenimiento"
      accion={{ titulo: 'Guardar', onPress: guardar }}
      enviando={envio.enviando}
      error={envio.error}
    >
      <CampoTexto
        etiqueta="¿Qué se dañó?"
        valor={descripcion}
        onCambio={(t) => {
          setDescripcion(t);
          setError(undefined);
        }}
        error={error}
        multiline
        maxLength={MAXIMO_DESCRIPCION}
      />
      <GrupoCampos>
        <RespuestaPuesta
          testID="respuesta-pidio"
          pregunta="Lo pidió"
          respuesta={pidio === 'INQUILINO' ? nombre : 'Nadie, es idea mía'}
        >
          {(cerrar) => (
            <BarraOpciones
              testID="pidio"
              rol="radio"
              accessibilityLabel="Quién lo pidió"
              opciones={[
                { clave: 'INQUILINO', etiqueta: nombre },
                { clave: 'ARRENDADOR', etiqueta: 'Es idea mía' },
              ]}
              activa={pidio}
              onCambiar={(p) => {
                setPidio(p);
                cerrar();
              }}
            />
          )}
        </RespuestaPuesta>
        {abierto ? (
          <RespuestaPuesta
            testID="respuesta-como-va"
            pregunta="Cómo va"
            respuesta={listo ? 'Ya quedó' : 'Falta arreglarlo'}
          >
            {(cerrar) => (
              <BarraOpciones
                testID="como-va"
                rol="radio"
                accessibilityLabel="Cómo va"
                opciones={[
                  { clave: 'FALTA', etiqueta: 'Falta arreglarlo' },
                  { clave: 'LISTO', etiqueta: 'Ya quedó' },
                ]}
                activa={listo ? 'LISTO' : 'FALTA'}
                onCambiar={(v) => {
                  setListo(v === 'LISTO');
                  cerrar();
                }}
              />
            )}
          </RespuestaPuesta>
        ) : null}
        {listo || conPedida ? (
          <CampoCuando
            key={listo ? 'listo' : 'pedida'}
            pregunta={listo ? 'Quedó' : 'Lo pidió el día'}
            cuando={cuando}
            onCuando={setCuando}
            otroDia={otroDia}
            onOtroDia={setOtroDia}
            hoy={hoy}
            minimo={minimo}
          />
        ) : null}
        {listo ? null : (
          <RespuestaPuesta
            testID="respuesta-urgencia"
            pregunta="Qué tan urgente es"
            respuesta={urgenciaArreglo[urgencia]}
          >
            {(cerrar) => (
              <BarraOpciones
                testID="urgencia"
                rol="radio"
                accessibilityLabel="Qué tan urgente es"
                opciones={URGENCIAS}
                activa={urgencia}
                onCambiar={(u) => {
                  setUrgencia(u);
                  cerrar();
                }}
              />
            )}
          </RespuestaPuesta>
        )}
      </GrupoCampos>
      <CampoDinero
        etiqueta="¿Cuánto costó? (opcional)"
        valorCentavos={costo}
        onCambio={setCosto}
        ayuda={
          contrato.vinculado ? `${nombre} recibe el aviso. El costo no lo ve.` : 'Solo lo ves tú.'
        }
      />
    </Formulario>
  );
}
