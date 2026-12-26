import { useRouter } from 'expo-router';
import { useState } from 'react';

import { detalleDeError, esCodigo, mensajeDeErrorEnvio } from '@/api/errores';
import { type DetalleInquilino, pedirDescuento } from '@/api/mantenimiento';
import { Aviso } from '@/componentes/Aviso';
import { CampoDinero } from '@/componentes/CampoDinero';
import { CampoTexto } from '@/componentes/CampoTexto';
import { SelectorComprobante } from '@/componentes/pagos/SelectorComprobante';
import { MAXIMO_MOTIVO } from '@/componentes/v6/arreglos/CampoQuienPaga';
import { ConArregloInquilino } from '@/componentes/v6/arreglos/CargaArreglo';
import { rutaCobroDeArreglo } from '@/componentes/v6/arreglos/QuienPaga';
import { CuentaPorMeses } from '@/componentes/v6/CuentaPorMeses';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { Formulario, GrupoCampos } from '@/componentes/v6/Formulario';
import { AvisoV6 } from '@/componentes/v6/Listas';
import { Apoyo } from '@/componentes/v6/Textos';
import { useEstadoCuentaInquilino } from '@/consultas/inquilino';
import { useVistaPreviaDescuento } from '@/consultas/mantenimiento';
import { useEnvio } from '@/consultas/useEnvio';
import { textoBaseLegal } from '@/decidir/textos';
import { cuentaDeDescuentos } from '@/mantenimiento/descuentos';
import type { Comprobante } from '@/utilidades/comprobante';
import { useQuieto } from '@/utilidades/useQuieto';

// Quien vive ahí pagó el arreglo y pide que se lo descuenten (`i-descuento`). Cómo se reparte lo dice el servidor.
export default function PedirDescuento() {
  return (
    <ConArregloInquilino titulo="¿Cuánto pagaste?">
      {({ arreglo, otra }) => <Pedir arreglo={arreglo} otra={otra} />}
    </ConArregloInquilino>
  );
}

function Pedir({ arreglo, otra }: { arreglo: DetalleInquilino; otra: string }) {
  const router = useRouter();
  const envio = useEnvio('inquilino');
  const [valor, setValor] = useState<number | null>(null);
  const [factura, setFactura] = useState<Comprobante | null>(null);
  const [motivo, setMotivo] = useState('');
  const [errores, setErrores] = useState<{ valor?: string; factura?: string }>({});
  const contratoId = arreglo.contrato_id ?? '';
  const cuenta = useEstadoCuentaInquilino(contratoId, contratoId !== '').data;

  function enviar() {
    const nuevos = {
      ...(valor === null || valor < 1 ? { valor: 'Escribe cuánto pagaste.' } : {}),
      ...(factura ? {} : { factura: 'Pon la foto o el PDF de la factura.' }),
    };
    setErrores(nuevos);
    if (valor === null || !factura || Object.keys(nuevos).length > 0) return;
    void envio.enviar(() => pedirDescuento(arreglo.id, valor, motivo, factura), {
      alExito: () => router.back(),
      atender: (falla) => {
        // Ya había una (o esta misma, si la respuesta anterior se perdió): se abre esa.
        const cobroId = detalleDeError(falla, 'cobro_arreglo_id');
        if (!cobroId || !esCodigo(falla, 'YA_HAY_UN_COBRO')) return false;
        router.replace(rutaCobroDeArreglo('inquilino', arreglo.id, cobroId));
        return true;
      },
    });
  }

  return (
    <Formulario
      titulo="¿Cuánto pagaste?"
      bajada={`Le pides a ${otra} que te lo descuente del arriendo`}
      respaldo="/solicitudes"
      accion={{
        titulo: `Pedírselo a ${otra}`,
        detalle: 'Sigues pagando completo hasta que acepte',
        tituloCargando: 'Enviando…',
        onPress: enviar,
      }}
      enviando={envio.enviando}
      error={envio.error}
    >
      <CampoDinero
        grande
        etiqueta="Lo que dice la factura"
        valorCentavos={valor}
        onCambio={(v) => {
          setValor(v);
          setErrores((e) => ({ ...e, valor: undefined }));
        }}
        error={errores.valor}
      />
      <GrupoCampos titulo="La factura">
        <SelectorComprobante
          que="factura"
          valor={factura}
          error={errores.factura}
          onCambio={(f) => {
            setFactura(f);
            setErrores((e) => ({ ...e, factura: undefined }));
          }}
        />
      </GrupoCampos>
      <AsiSeDescontaria id={arreglo.id} valor={valor} cuenta={cuenta} />
      <CampoTexto
        etiqueta="¿Quieres decir algo? (opcional)"
        valor={motivo}
        onCambio={setMotivo}
        multiline
        maxLength={MAXIMO_MOTIVO}
      />
    </Formulario>
  );
}

function AsiSeDescontaria({
  id,
  valor,
  cuenta,
}: {
  id: string;
  valor: number | null;
  cuenta: Parameters<typeof cuentaDeDescuentos>[1];
}) {
  const quieto = useQuieto(valor);
  const vista = useVistaPreviaDescuento(id, quieto);
  if (valor === null || valor < 1) return null;
  // Mientras se escribe otro valor, lo anterior no se muestra como si fuera de este.
  const alDia = quieto === valor && !vista.isPlaceholderData ? vista.data : undefined;
  const { renglones, conArriendoDeHoy } = cuentaDeDescuentos(alDia?.descuentos ?? [], cuenta, {
    rol: 'inquilino',
    aceptado: false,
  });
  const norma = (alDia?.base_legal ?? []).map(textoBaseLegal).filter((t) => t !== null);
  return (
    <GrupoCampos titulo="Así se descontaría">
      {alDia ? (
        <>
          <CuentaPorMeses renglones={renglones} />
          {conArriendoDeHoy ? <Apoyo>Con el arriendo de hoy.</Apoyo> : null}
          {norma.length > 0 ? (
            <AvisoV6
              dibujo="contrato"
              titulo="Máximo el 30 % del arriendo cada mes"
              texto={`${norma.join('; ')}.`}
            />
          ) : null}
        </>
      ) : quieto === valor && vista.isError ? (
        <Aviso mensaje={mensajeDeErrorEnvio(vista.error, true)} />
      ) : (
        <Esqueleto filas={2} />
      )}
    </GrupoCampos>
  );
}
