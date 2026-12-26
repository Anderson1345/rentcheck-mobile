import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ErrorApi } from '@/api/cliente';
import type { ContratoDetalle } from '@/api/contratos';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace } from '@/componentes/v6/Acciones';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { CabeceraLugar, CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Contacto } from '@/componentes/v6/Contacto';
import { AvisosDelContrato } from '@/componentes/v6/contratos/AvisosDelContrato';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { dibujoDeUnidad } from '@/componentes/v6/lugares';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { Puertas } from '@/componentes/v6/Puertas';
import { Cuerpo } from '@/componentes/v6/Textos';
import { Tira } from '@/componentes/v6/Tira';
import { useContrato, useEstadoCuenta } from '@/consultas/contratos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { claveFotoUnidad } from '@/consultas/inmuebles';
import { puedeCorregir } from '@/contratos/acciones';
import { codigoExpirado, esCerrado } from '@/contratos/lectura';
import { mesYAnio, vaHasta } from '@/contratos/presentacion';
import { yaExistia } from '@/existente/reglas';
import { rutaCobrar } from '@/inicio/cola';
import { claveCachePortada } from '@/inmuebles/claveImagen';
import { resumenPeriodosUnidad } from '@/inmuebles/periodosUnidad';
import { primerNombre, textoDebe } from '@/pagos/presentacion';

/** Cómo terminó, en el título de un contrato que ya no cambia. */
const TITULO_CERRADO: Partial<Record<ContratoDetalle['estado'], string>> = {
  VENCIDO: 'Contrato terminado',
  TERMINADO_ANTICIPADAMENTE: 'Contrato terminado antes',
  CANCELADO: 'Contrato cancelado',
};

// Un contrato: leerlo, cambiarlo, sus fotos y sus papeles. El arriendo, el día de pago y las fechas se leen en «Leer o
// enviar»; los pagos y la historia están en la unidad, menos los de uno terminado, que solo se abren desde aquí.
export default function DetalleContrato() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const volver = useVolver('/contratos-arrendador');
  const consulta = useContrato(id);
  const { data: contrato, isPending, error, refetch } = consulta;
  const cerrado = contrato !== undefined && esCerrado(contrato);
  const cuenta = useEstadoCuenta(id, cerrado);
  const [refrescando, setRefrescando] = useState(false);
  useRefrescarAlEnfocar(consulta);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([refetch(), cerrado ? cuenta.refetch() : null]);
    } finally {
      setRefrescando(false);
    }
  }

  if (contrato === undefined) {
    const noExiste = error instanceof ErrorApi && error.status === 404;
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Contrato" onVolver={volver} />}>
        {isPending ? (
          <Esqueleto filas={4} />
        ) : noExiste ? (
          <EstadoVacio
            dibujo="contrato"
            titulo="Contrato no encontrado"
            detalle="Este contrato no existe o no tienes acceso a él."
          />
        ) : (
          <ErrorConReintento que="el contrato" error={error} onReintentar={() => void refetch()} />
        )}
      </Pantalla>
    );
  }

  const nombre = contrato.inquilino.nombre;
  const unidad = contrato.unidad;
  const foto = unidad.foto_principal_url ?? null;
  const periodos = cuenta.data?.periodos;
  return (
    <Pantalla
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        cerrado ? (
          <CabeceraTitulo
            titulo={TITULO_CERRADO[contrato.estado] ?? 'Contrato terminado'}
            bajada={`${nombre}, ${unidad.nombre}`}
            onVolver={volver}
          />
        ) : (
          <CabeceraLugar
            chica
            tema="ambarSuave"
            titulo={`Contrato de ${primerNombre(nombre)}`}
            bajada={
              contrato.estado === 'PROGRAMADO'
                ? `Desde ${mesYAnio(contrato.fecha_inicio)}`
                : `Hasta ${mesYAnio(vaHasta(contrato))}`
            }
            uri={foto}
            claveCache={claveCachePortada(claveFotoUnidad(unidad.id), foto)}
            dibujo={dibujoDeUnidad(unidad.tipo)}
            renovar={async () => (await refetch()).data?.unidad.foto_principal_url ?? null}
            onVolver={volver}
          />
        )
      }
    >
      <AvisoSinConexion hayDatos />
      <AvisosDelContrato contrato={contrato} />
      {cerrado ? (
        <Cuerpo>
          {contrato.estado === 'CANCELADO'
            ? 'Se canceló antes de empezar. Está guardado y ya no se puede cambiar.'
            : 'Está guardado y ya no se puede cambiar. Sus recibos y documentos siguen aquí.'}
        </Cuerpo>
      ) : null}
      <LoQueTiene
        contrato={contrato}
        cerrado={cerrado}
        mesesQueDebe={periodos ? resumenPeriodosUnidad(periodos).vencidos.length : 0}
      />
    </Pantalla>
  );
}

function LoQueTiene({
  contrato: c,
  cerrado,
  mesesQueDebe,
}: {
  contrato: ContratoDetalle;
  cerrado: boolean;
  /** Solo se sabe de uno terminado: el de hoy lo dice la unidad. */
  mesesQueDebe: number;
}) {
  const router = useRouter();
  const nombre = primerNombre(c.inquilino.nombre);
  const existia = yaExistia(c);
  const abrir = (pantalla: string) =>
    router.push({
      pathname: `/contrato/[id]/${pantalla}`,
      params: { id: c.id },
    } as unknown as Href);
  const debe = mesesQueDebe > 0;
  const sinEntrar = !cerrado && !c.vinculado;
  const vencido = sinEntrar && c.codigo_acceso ? codigoExpirado(c.codigo_acceso.expira_en) : false;
  const sinCedula = existia && !c.inquilino.cedula && puedeCorregir(c);
  return (
    <>
      {sinEntrar || sinCedula ? (
        <View style={{ gap: 8 }}>
          {sinEntrar ? (
            <Tira
              testID="sin-entrar"
              dibujo="llave"
              titulo={vencido ? 'Hazle otro código' : 'Envíale su código'}
              dato={vencido ? `El de ${nombre} se venció` : `${nombre} todavía no ha entrado`}
              tono="azul"
              onPress={() => abrir('acceso')}
            />
          ) : null}
          {sinCedula ? (
            <Tira
              testID="agregar-cedula"
              dibujo="cedula"
              titulo="Falta su cédula"
              dato="La pide un contrato nuevo"
              tono="azul"
              onPress={() => abrir('corregir')}
            />
          ) : null}
        </View>
      ) : null}
      {debe ? (
        <Contacto
          nombre={c.inquilino.nombre}
          telefono={c.inquilino.telefono}
          onEscribir={() => router.push(rutaCobrar(c.id))}
        />
      ) : null}
      <Puertas
        puertas={[
          {
            clave: 'leer',
            titulo: existia ? 'Los datos' : 'Leer o enviar',
            dibujo: 'contrato',
            onPress: () => abrir('documentos'),
          },
          cerrado
            ? {
                clave: 'pagos',
                titulo: 'Pagos y recibos',
                dibujo: 'billetes',
                ...(debe ? { dato: textoDebe(mesesQueDebe), tono: 'rojo' as const } : {}),
                onPress: () => abrir('estado-cuenta'),
              }
            : {
                clave: 'cambiar',
                titulo: 'Cambiar o terminar',
                dibujo: 'calendario',
                onPress: () => abrir('cambiar'),
              },
          {
            clave: 'fotos',
            titulo: 'Fotos de entrega',
            dibujo: 'camara',
            onPress: () => abrir('inventario'),
          },
          {
            clave: 'papeles',
            titulo: 'Papeles',
            dibujo: 'carpeta',
            onPress: () => abrir('papeles'),
          },
        ]}
      />
      {cerrado ? (
        <Enlace
          testID="historia-del-arriendo"
          titulo="Historia del arriendo"
          onPress={() => abrir('historia')}
        />
      ) : null}
    </>
  );
}
