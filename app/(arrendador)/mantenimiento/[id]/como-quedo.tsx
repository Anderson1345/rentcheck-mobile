import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import type { DetalleArrendador } from '@/api/mantenimiento';
import { Aviso } from '@/componentes/Aviso';
import { CampoDinero } from '@/componentes/CampoDinero';
import { SelectorComprobante } from '@/componentes/pagos/SelectorComprobante';
import { Enlace } from '@/componentes/v6/Acciones';
import {
  CampoQuienPaga,
  type ErroresQuienPaga,
  type QuienPagaElegido,
  revisarQuienPaga,
  valorDeParte,
} from '@/componentes/v6/arreglos/CampoQuienPaga';
import { ConArregloArrendador } from '@/componentes/v6/arreglos/CargaArreglo';
import { enDosLineas } from '@/componentes/v6/arreglos/FilaDeArreglo';
import { CamposQuienArregla } from '@/componentes/v6/arreglos/QuienLoArregla';
import { Boton } from '@/componentes/v6/Boton';
import { LineaResultado, ResultadoAccion } from '@/componentes/v6/contratos/ResultadoAccion';
import { Formulario, GrupoCampos } from '@/componentes/v6/Formulario';
import { VerMas } from '@/componentes/v6/VerMas';
import { useEnvio } from '@/consultas/useEnvio';
import { cobroVigente } from '@/mantenimiento/detalle';
import {
  avanceInicial,
  type ComoQuedo,
  guardarComoQuedo,
  loQueFalta,
} from '@/mantenimiento/guardarComoQuedo';
import { tituloDeArreglo } from '@/mantenimiento/presentacion';
import { conMayuscula, enumerar } from '@/pagos/presentacion';
import { BorradorIdempotente } from '@/utilidades/borradorIdempotente';
import type { Comprobante } from '@/utilidades/comprobante';

// Terminar un arreglo (`arreglo-costo`). Todo es opcional menos decir que quedó.
export default function ComoQuedoElArreglo() {
  return (
    <ConArregloArrendador titulo="¿Cómo quedó?">
      {({ arreglo, otra }) => <Formular arreglo={arreglo} otra={otra} />}
    </ConArregloArrendador>
  );
}

/** Lo que tiene algo o lo que se borró; lo que nunca tuvo nada no se manda. */
const conCambio = <C extends string, V>(campo: C, valor: V | null, antes: V | null | undefined) =>
  valor !== null || (antes ?? null) !== null
    ? ({ [campo]: valor } as Record<C, V | null>)
    : ({} as Partial<Record<C, V | null>>);

function Formular({ arreglo, otra }: { arreglo: DetalleArrendador; otra: string }) {
  const router = useRouter();
  const envio = useEnvio('arrendador');
  const [claves] = useState(() => ({
    foto: new BorradorIdempotente(),
    factura: new BorradorIdempotente(),
  }));
  const [avance] = useState(avanceInicial);
  const [foto, setFoto] = useState<Comprobante | null>(null);
  const [factura, setFactura] = useState<Comprobante | null>(null);
  const [costo, setCosto] = useState<number | null>(arreglo.costo_centavos ?? null);
  const [quien, setQuien] = useState({
    nombre: arreglo.lo_arreglo_nombre ?? '',
    telefono: arreglo.lo_arreglo_telefono ?? '',
  });
  const [paga, setPaga] = useState<QuienPagaElegido>({ parte: 'YO', otroValor: null, motivo: '' });
  const [errores, setErrores] = useState<ErroresQuienPaga>({});
  const [falta, setFalta] = useState<string[] | null>(null);
  const [guardado, setGuardado] = useState<ComoQuedo | null>(null);

  // Lo que se propone sale de lo que costó. Con una propuesta viva no se hace otra.
  const conQuienPaga = costo !== null && costo > 0 && !cobroVigente(arreglo);

  if (guardado) {
    return (
      <ResultadoAccion
        dibujo="medalla"
        titulo="Quedó arreglado"
        acciones={<Boton titulo="Volver al arreglo" onPress={() => router.back()} />}
      >
        <LineaResultado>{`${conMayuscula(otra)} recibe el aviso y puede decir si quedó bien.`}</LineaResultado>
        {guardado.cobro ? (
          <LineaResultado>
            También le llega tu propuesta. No es deuda hasta que la acepte.
          </LineaResultado>
        ) : null}
      </ResultadoAccion>
    );
  }

  function guardar() {
    const conCobro = conQuienPaga && paga.parte !== 'YO';
    const nuevos = conCobro ? revisarQuienPaga(paga, costo) : {};
    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0) return;
    const valor = conCobro ? valorDeParte(paga, costo) : null;
    const comoQuedo: ComoQuedo = {
      datos: {
        ...conCambio('costo_centavos', costo, arreglo.costo_centavos),
        ...conCambio('lo_arreglo_nombre', quien.nombre.trim() || null, arreglo.lo_arreglo_nombre),
        ...conCambio(
          'lo_arreglo_telefono',
          quien.telefono.trim() || null,
          arreglo.lo_arreglo_telefono,
        ),
      },
      foto,
      factura,
      cobro: valor ? { valor, motivo: paga.motivo } : null,
    };
    void envio.enviar(() => guardarComoQuedo(arreglo.id, comoQuedo, avance, claves), {
      alExito: () => setGuardado(comoQuedo),
      atender: () => {
        if (avance.hechos.has('TERMINAR')) setFalta(loQueFalta(comoQuedo, avance.hechos));
        return false;
      },
    });
  }

  const terminado = falta !== null;
  return (
    <Formulario
      titulo="¿Cómo quedó?"
      bajada={`${enDosLineas(tituloDeArreglo(arreglo))}, ${otra}`}
      respaldo="/mantenimiento"
      accion={{ titulo: terminado ? 'Guardar lo que falta' : 'Guardar', onPress: guardar }}
      enviando={envio.enviando}
      error={envio.error}
      sobreElBoton={
        terminado && falta.length > 0 ? (
          <Aviso
            tono="advertencia"
            mensaje={`El arreglo ya quedó como terminado. Falta guardar ${enumerar(falta)}.`}
          />
        ) : null
      }
      bajoElBoton={
        terminado ? <Enlace titulo="Dejarlo así" onPress={() => router.back()} /> : undefined
      }
    >
      <GrupoCampos titulo="Una foto de cómo quedó (opcional)">
        <SelectorComprobante soloFoto que="arreglo" valor={foto} onCambio={setFoto} />
      </GrupoCampos>
      <CampoDinero etiqueta="¿Cuánto costó? (opcional)" valorCentavos={costo} onCambio={setCosto} />
      {conQuienPaga ? (
        <CampoQuienPaga
          otra={otra}
          costo={costo}
          valor={paga}
          onCambio={(p) => {
            setPaga(p);
            setErrores({});
          }}
          errores={errores}
        />
      ) : null}
      {factura ? (
        <Factura factura={factura} onCambio={setFactura} />
      ) : (
        <VerMas testID="ver-factura" titulo="Poner la factura">
          <Factura factura={factura} onCambio={setFactura} />
        </VerMas>
      )}
      <View>
        <CamposQuienArregla
          titulo="¿Quién lo arregló? (opcional)"
          valor={quien}
          onCambio={setQuien}
        />
      </View>
    </Formulario>
  );
}

function Factura({
  factura,
  onCambio,
}: {
  factura: Comprobante | null;
  onCambio: (factura: Comprobante | null) => void;
}) {
  return (
    <GrupoCampos titulo="La factura (opcional)">
      <SelectorComprobante que="factura" valor={factura} onCambio={onCambio} />
    </GrupoCampos>
  );
}
