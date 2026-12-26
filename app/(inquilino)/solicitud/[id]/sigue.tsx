import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';

import { pudoLlegar } from '@/api/cliente';
import { esCodigo } from '@/api/errores';
import { responderArreglo } from '@/api/mantenimiento';
import { CampoTexto } from '@/componentes/CampoTexto';
import { SelectorComprobante } from '@/componentes/pagos/SelectorComprobante';
import { MAXIMO_NOTA } from '@/componentes/v6/arreglos/AgregarSeguimiento';
import { ConArregloInquilino } from '@/componentes/v6/arreglos/CargaArreglo';
import { enDosLineas } from '@/componentes/v6/arreglos/FilaDeArreglo';
import { Formulario, GrupoCampos } from '@/componentes/v6/Formulario';
import { Apoyo } from '@/componentes/v6/Textos';
import { useEnvio } from '@/consultas/useEnvio';
import { tituloDeArreglo } from '@/mantenimiento/presentacion';
import type { Comprobante } from '@/utilidades/comprobante';

// Dijeron que quedó y no es así: qué sigue pasando, con texto o con una foto. Vuelve a quedar en camino.
export default function SigueDanado() {
  return (
    <ConArregloInquilino titulo="¿Qué sigue dañado?">
      {({ arreglo, otra }) => (
        <Contar id={arreglo.id} titulo={enDosLineas(tituloDeArreglo(arreglo))} otra={otra} />
      )}
    </ConArregloInquilino>
  );
}

function Contar({ id, titulo, otra }: { id: string; titulo: string; otra: string }) {
  const router = useRouter();
  const envio = useEnvio('inquilino');
  const sinRespuesta = useRef(false);
  const [texto, setTexto] = useState('');
  const [foto, setFoto] = useState<Comprobante | null>(null);
  const [error, setError] = useState<string | undefined>();

  function enviar() {
    if (!texto.trim() && !foto) {
      setError('Cuenta qué pasa o pon una foto.');
      return;
    }
    void envio.enviar(() => responderArreglo(id, 'SIGUE_DANADO', texto, foto), {
      alExito: () => router.back(),
      atender: (falla) => {
        if (pudoLlegar(falla)) sinRespuesta.current = true;
        // Ya no está listo porque sí le llegó: la respuesta de antes fue la que se perdió.
        else if (sinRespuesta.current && esCodigo(falla, 'ARREGLO_NO_RESUELTO')) {
          router.back();
          return true;
        }
        return false;
      },
    });
  }

  return (
    <Formulario
      titulo="¿Qué sigue dañado?"
      bajada={titulo}
      respaldo="/solicitudes"
      accion={{ titulo: `Decírselo a ${otra}`, tituloCargando: 'Enviando…', onPress: enviar }}
      enviando={envio.enviando}
      error={envio.error}
    >
      <CampoTexto
        etiqueta="Cuenta qué pasa"
        valor={texto}
        onCambio={(t) => {
          setTexto(t);
          setError(undefined);
        }}
        error={error}
        multiline
        maxLength={MAXIMO_NOTA}
      />
      <GrupoCampos titulo="Una foto (opcional)">
        <SelectorComprobante
          soloFoto
          que="arreglo"
          valor={foto}
          onCambio={(f) => {
            setFoto(f);
            setError(undefined);
          }}
        />
      </GrupoCampos>
      <Apoyo>El arreglo vuelve a quedar por hacer, con toda su historia.</Apoyo>
    </Formulario>
  );
}
