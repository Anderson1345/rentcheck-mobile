// La política de datos al crear una cuenta: leerla y aceptarla. Con un servidor que todavía no la tiene no aparece.
import { useState } from 'react';

import type { PoliticaAlRegistrarse } from '../../../api/auth';
import { usePoliticaVigente } from '../../../consultas/politica';
import { abrirVerificacion } from '../../recibos/Recibos';
import { Enlace } from '../Acciones';
import { Casilla } from '../Opciones';
import { Grupo } from '../Pantalla';
import { AvisoIngreso } from './AvisoIngreso';

const FALTA = 'Para crear tu cuenta hace falta que aceptes la política de datos.';

export function usePoliticaAlCrear() {
  const consulta = usePoliticaVigente();
  const [marcada, setMarcada] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const url = typeof consulta.data?.url === 'string' ? consulta.data.url : null;
  const version = typeof consulta.data?.version === 'string' ? consulta.data.version : null;

  return {
    consulta,
    /** Lo que se manda al crear la cuenta. Con un servidor que no la tiene, nada. */
    paraEnviar: (version === null
      ? {}
      : { acepta_politica: true, politica_version: version }) as PoliticaAlRegistrarse,
    version,
    url,
    marcada,
    error,
    setError,
    marcar(valor: boolean) {
      setMarcada(valor);
      setError(null);
    },
    /** La política cambió mientras la leía: se pide la nueva y se vuelve a preguntar. */
    leerDeNuevo() {
      setMarcada(false);
      void consulta.refetch();
    },
    /** false si está a la vista y falta aceptarla. */
    revisar(): boolean {
      const lista = version === null || marcada;
      setError(lista ? null : FALTA);
      return lista;
    },
  };
}

export function AceptarPolitica({
  politica,
  deshabilitado,
}: {
  politica: ReturnType<typeof usePoliticaAlCrear>;
  deshabilitado: boolean;
}) {
  const { url } = politica;
  if (politica.version === null) return null;
  return (
    <Grupo testID="aceptar-politica">
      <Casilla
        testID="casilla-politica"
        titulo="Acepto la política de datos"
        detalle="Qué guardamos, para qué y por cuánto tiempo"
        valor={politica.marcada}
        deshabilitado={deshabilitado}
        onCambiar={politica.marcar}
      />
      {url ? (
        <Enlace
          alInicio
          titulo="Leer la política"
          onPress={() => void abrirVerificacion(url).then(politica.setError)}
        />
      ) : null}
      {politica.error ? <AvisoIngreso mensaje={politica.error} /> : null}
    </Grupo>
  );
}
