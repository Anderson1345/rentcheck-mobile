// En revisión se puede contar la versión una sola vez. Solo la lee quien revisa y no se puede cambiar.
import { useState } from 'react';

import { explicarAnuncio } from '../../../api/anuncios';
import { esCodigo } from '../../../api/errores';
import { useEnvio } from '../../../consultas/useEnvio';
import { Aviso } from '../../Aviso';
import { CampoTexto } from '../../CampoTexto';
import { Boton } from '../Boton';
import { HojaInferior } from '../HojaInferior';
import { Grupo } from '../Pantalla';
import { Cuerpo, Seccion } from '../Textos';

const LARGO = 600;

export function ExplicarRevision({ anuncioId, onCerrar }: { anuncioId: string; onCerrar: () => void }) {
  const envio = useEnvio('arrendador');
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | undefined>();

  function enviar() {
    const limpio = texto.trim();
    if (!limpio) return setError('Escribe qué pasó.');
    return void envio.enviar(() => explicarAnuncio(anuncioId, limpio), {
      alExito: onCerrar,
      atender: (falla) => {
        // Ya había llegado (se perdió la respuesta) o ya no hay nada que explicar: el anuncio dice cómo quedó.
        const resuelto = esCodigo(falla, 'EXPLICACION_YA_ENVIADA', 'ANUNCIO_SIN_REVISION', 'ANUNCIO_CERRADO');
        if (resuelto) onCerrar();
        return resuelto;
      },
    });
  }

  return (
    <HojaInferior
      visible
      onCerrar={() => {
        if (!envio.enviando) onCerrar();
      }}
      accessibilityLabel="Cuenta tu versión"
      testID="hoja-version"
    >
      <Grupo>
        <Seccion>Cuenta tu versión</Seccion>
        <Cuerpo>Solo la lee quien revisa. Se envía una vez y no se puede cambiar.</Cuerpo>
        <CampoTexto
          etiqueta="Tu versión"
          valor={texto}
          onCambio={(t) => {
            setTexto(t);
            setError(undefined);
          }}
          error={error}
          multiline
          maxLength={LARGO}
          autoCapitalize="sentences"
        />
        {envio.error ? <Aviso mensaje={envio.error} /> : null}
        <Boton
          testID="enviar-version"
          titulo="Enviar"
          tituloCargando="Enviando…"
          cargando={envio.enviando}
          onPress={enviar}
        />
      </Grupo>
    </HojaInferior>
  );
}
