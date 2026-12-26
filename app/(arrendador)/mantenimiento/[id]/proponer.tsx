import { useRouter } from 'expo-router';
import { useState } from 'react';

import { detalleDeError, esCodigo } from '@/api/errores';
import { type DetalleArrendador, proponerCobro } from '@/api/mantenimiento';
import {
  CampoQuienPaga,
  type ErroresQuienPaga,
  type QuienPagaElegido,
  revisarQuienPaga,
  valorDeParte,
} from '@/componentes/v6/arreglos/CampoQuienPaga';
import { ConArregloArrendador } from '@/componentes/v6/arreglos/CargaArreglo';
import { rutaCobroDeArreglo } from '@/componentes/v6/arreglos/QuienPaga';
import { Formulario } from '@/componentes/v6/Formulario';
import { useEnvio } from '@/consultas/useEnvio';
import { centavosAPesosTexto } from '@/utilidades/dinero';

// Proponerle a quien vive ahí pagar una parte de lo que costó. No es deuda hasta que acepte.
export default function ProponerPagarUnaParte() {
  return (
    <ConArregloArrendador titulo="Proponer quién paga">
      {({ arreglo, otra }) => <Proponer arreglo={arreglo} otra={otra} />}
    </ConArregloArrendador>
  );
}

function Proponer({ arreglo, otra }: { arreglo: DetalleArrendador; otra: string }) {
  const router = useRouter();
  const envio = useEnvio('arrendador');
  const costo = arreglo.costo_centavos ?? 0;
  const [paga, setPaga] = useState<QuienPagaElegido>({
    parte: 'MITAD',
    otroValor: null,
    motivo: '',
  });
  const [errores, setErrores] = useState<ErroresQuienPaga>({});

  function enviar() {
    const nuevos = revisarQuienPaga(paga, costo);
    setErrores(nuevos);
    const valor = valorDeParte(paga, costo);
    if (Object.keys(nuevos).length > 0 || valor === null) return;
    // Sin respuesta no se repite a ciegas: solo cabe una y el servidor lo diría.
    void envio.enviar(() => proponerCobro(arreglo.id, valor, paga.motivo), {
      alExito: () => router.back(),
      atender: (falla) => {
        // Ya había una (o esta misma, si la respuesta anterior se perdió): se abre esa.
        const cobroId = detalleDeError(falla, 'cobro_arreglo_id');
        if (!cobroId || !esCodigo(falla, 'YA_HAY_UN_COBRO')) return false;
        router.replace(rutaCobroDeArreglo('arrendador', arreglo.id, cobroId));
        return true;
      },
    });
  }

  return (
    <Formulario
      titulo="¿Quién lo paga?"
      bajada={`El arreglo costó ${centavosAPesosTexto(costo)}`}
      respaldo="/mantenimiento"
      accion={{ titulo: `Proponérselo a ${otra}`, tituloCargando: 'Enviando…', onPress: enviar }}
      enviando={envio.enviando}
      error={envio.error}
    >
      <CampoQuienPaga
        sinYo
        otra={otra}
        costo={costo}
        valor={paga}
        onCambio={(p) => {
          setPaga(p);
          setErrores({});
        }}
        errores={errores}
      />
    </Formulario>
  );
}
