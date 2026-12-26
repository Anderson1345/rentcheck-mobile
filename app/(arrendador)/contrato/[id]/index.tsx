import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ErrorApi } from '@/api/cliente';
import type { ContratoDetalle, EstadoCuenta } from '@/api/contratos';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { CabeceraLugar, CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Contacto } from '@/componentes/v6/Contacto';
import { AvisosDelContrato } from '@/componentes/v6/contratos/AvisosDelContrato';
import { CambiarOTerminar } from '@/componentes/v6/contratos/CambiarOTerminar';
import { Plazo } from '@/componentes/v6/contratos/Plazo';
import { Fila, Pasos } from '@/componentes/v6/Listas';
import { dibujoDeUnidad } from '@/componentes/v6/lugares';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Cuerpo, Monto, Seccion } from '@/componentes/v6/Textos';
import { FilaSaldo } from '@/componentes/v6/existente/SaldoDeAntes';
import { useContrato, useEstadoCuenta } from '@/consultas/contratos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { claveFotoUnidad } from '@/consultas/inmuebles';
import { codigoExpirado, esCerrado } from '@/contratos/lectura';
import { admitePazYSalvo } from '@/contratos/pazYSalvo';
import { puedeCorregir } from '@/contratos/acciones';
import { textoAcuerdo, yaExistia } from '@/existente/reglas';
import { rutaCobrar } from '@/inicio/cola';
import { claveCachePortada } from '@/inmuebles/claveImagen';
import { resumenPeriodosUnidad } from '@/inmuebles/periodosUnidad';
import { esPlantillaVivienda } from '@/contratos/plantilla';
import { mesDelPeriodo, primerNombre, textoDebe } from '@/pagos/presentacion';
import { v6 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaLarga, hoyBogota } from '@/utilidades/fechas';

/** Cómo terminó, en el título de un contrato que ya no cambia. */
const TITULO_CERRADO: Partial<Record<ContratoDetalle['estado'], string>> = {
  VENCIDO: 'Contrato terminado',
  TERMINADO_ANTICIPADAMENTE: 'Contrato terminado antes',
  CANCELADO: 'Contrato cancelado',
};

// Un contrato (v6, pantallas 38, 52 y 53): cuánto paga, cuánto falta, sus documentos y lo que se puede cambiar.
// Todos sus datos (partes, garantías, condiciones y subidas) se leen en «Leer o enviar el contrato».
export default function DetalleContrato() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const volver = useVolver('/contratos-arrendador');
  const consulta = useContrato(id);
  const { data: contrato, isPending, error, refetch } = consulta;
  const cuenta = useEstadoCuenta(id);
  const [refrescando, setRefrescando] = useState(false);
  useRefrescarAlEnfocar(consulta);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([refetch(), cuenta.refetch()]);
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
  const cerrado = esCerrado(contrato);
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
            tema="ambarSuave"
            titulo={`Contrato de ${primerNombre(nombre)}`}
            bajada={
              contrato.estado === 'PROGRAMADO'
                ? `${unidad.nombre}. Aún no ha empezado`
                : unidad.nombre
            }
            uri={foto}
            claveCache={claveCachePortada(claveFotoUnidad(unidad.id), foto)}
            dibujo={dibujoDeUnidad(unidad.tipo)}
            descripcion={`Foto de ${unidad.nombre}`}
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
      ) : (
        <ComoVa contrato={contrato} />
      )}
      <Filas
        contrato={contrato}
        cerrado={cerrado}
        cuenta={periodos ? resumenPeriodosUnidad(periodos) : undefined}
        saldo={cuenta.data?.saldo_anterior}
      />
    </Pantalla>
  );
}

/** Cuánto paga y cuánto falta; si no ha empezado, desde y hasta cuándo. */
function ComoVa({ contrato: c }: { contrato: ContratoDetalle }) {
  const programado = c.estado === 'PROGRAMADO';
  return (
    <>
      <View testID="cifras-contrato">
        <Cuerpo color={v6.colores.apoyo}>
          {programado ? 'Pagará al mes' : `${primerNombre(c.inquilino.nombre)} paga al mes`}
        </Cuerpo>
        <Monto>{centavosAPesosTexto(c.canon_centavos)}</Monto>
        {c.dia_pago !== undefined ? (
          <Cuerpo color={v6.colores.apoyo}>{`A más tardar el ${c.dia_pago}`}</Cuerpo>
        ) : null}
      </View>
      {programado ? (
        <Pasos
          pasos={[
            {
              dibujo: 'calendario',
              cuando: 'Empieza',
              que: `El ${formatearFechaLarga(c.fecha_inicio)}`,
            },
            { dibujo: 'bandera', cuando: 'Termina', que: `El ${formatearFechaLarga(c.fecha_fin)}` },
          ]}
        />
      ) : (
        <Plazo inicio={c.fecha_inicio} fin={c.fecha_fin} hoy={hoyBogota()} />
      )}
    </>
  );
}

function Filas({
  contrato: c,
  cerrado,
  cuenta,
  saldo,
}: {
  contrato: ContratoDetalle;
  cerrado: boolean;
  /** El resumen del estado de cuenta; sin él no se dice nada de los pagos. */
  cuenta: ReturnType<typeof resumenPeriodosUnidad> | undefined;
  saldo: EstadoCuenta['saldo_anterior'];
}) {
  const router = useRouter();
  const nombre = primerNombre(c.inquilino.nombre);
  const existia = yaExistia(c);
  const abrir = (pantalla: string) =>
    router.push({
      pathname: `/contrato/[id]/${pantalla}`,
      params: { id: c.id },
    } as unknown as Href);
  const meses = cuenta?.vencidos.length ?? 0;
  const debe = meses > 0;
  const proximo = cuenta?.proximo;
  const alDia = cuenta !== undefined && !debe && proximo?.estado !== 'EN_REVISION';
  const vencido =
    !c.vinculado && c.codigo_acceso ? codigoExpirado(c.codigo_acceso.expira_en) : false;
  return (
    <>
      {!cerrado || debe ? (
        <Contacto
          nombre={c.inquilino.nombre}
          telefono={c.inquilino.telefono}
          onEscribir={debe ? () => router.push(rutaCobrar(c.id)) : undefined}
        />
      ) : null}
      <Grupo testID="documentos-contrato">
        {cerrado ? null : <Seccion>Documentos</Seccion>}
        <Fila
          dibujo="contrato"
          titulo={existia ? 'Registrado, sin contrato de RentCheck' : 'Leer o enviar el contrato'}
          detalle={
            existia
              ? c.acuerdo === 'ESCRITO'
                ? 'Acuerdo escrito. Ver los datos o subirlo'
                : `Acuerdo ${(textoAcuerdo(c.acuerdo) ?? 'que ya tenían').toLowerCase()}. Ver los datos`
              : 'Con todos los datos'
          }
          onPress={() => abrir('documentos')}
        />
        {existia && !c.inquilino.cedula && puedeCorregir(c) ? (
          <Fila
            testID="agregar-cedula"
            dibujo="cedula"
            titulo="Agregar la cédula"
            detalle="Hace falta si después le haces un contrato"
            onPress={() => abrir('corregir-inquilino')}
          />
        ) : null}
        <Fila
          dibujo="billetes"
          titulo="Pagos y recibos"
          detalle={
            debe
              ? textoDebe(meses)
              : proximo?.estado === 'EN_REVISION'
                ? 'Hay un pago por revisar'
                : proximo && !cerrado
                  ? `El próximo es el ${formatearFechaLarga(proximo.fechaLimite)}`
                  : 'Mes a mes'
          }
          tono={debe ? 'rojo' : proximo?.estado === 'EN_REVISION' ? 'azul' : undefined}
          onPress={() => abrir('estado-cuenta')}
        />
        <FilaSaldo saldo={saldo} onPress={() => abrir('saldo')} />
        {existia && saldo === null && !c.vinculado && c.cuentas_desde && !cerrado ? (
          <Fila
            testID="cuentas-desde"
            dibujo="carpeta"
            titulo="¿Te debía algo de antes?"
            detalle={`Las cuentas van desde ${mesDelPeriodo(c.cuentas_desde)}`}
            onPress={() => abrir('saldo')}
          />
        ) : null}
        <Fila
          dibujo="camara"
          titulo="Fotos de entrega"
          detalle="Cómo se entregó y cómo se devuelve"
          onPress={() => abrir('inventario')}
        />
        {admitePazYSalvo(c.estado) ? (
          <Fila
            dibujo="medalla"
            titulo="Paz y salvo"
            detalle={alDia ? 'Ya lo puedes crear' : 'Cuando esté al día'}
            onPress={() => abrir('paz-y-salvo')}
          />
        ) : null}
        {esPlantillaVivienda(c.tipo_plantilla) ? (
          <Fila
            testID="hoja-empresa"
            dibujo="factura"
            titulo="Hoja para la empresa de servicios"
            detalle="Los datos del arriendo, para su trámite"
            onPress={() => abrir('hoja-empresa')}
          />
        ) : null}
        <Fila
          testID="historia-del-arriendo"
          dibujo="cuaderno"
          titulo="Historia del arriendo"
          detalle="Lo que ha pasado, con su fecha"
          onPress={() => abrir('historia')}
        />
      </Grupo>
      {!cerrado || !c.vinculado ? (
        <Grupo testID="administrar-contrato">
          <Seccion>Administrar</Seccion>
          <Fila
            dibujo="llave"
            titulo="Código para entrar"
            detalle={
              c.vinculado
                ? `${nombre} ya lo usó`
                : vencido
                  ? 'Se venció. Crea uno nuevo'
                  : `${nombre} aún no lo ha usado`
            }
            tono={c.vinculado ? undefined : 'azul'}
            onPress={() => abrir('acceso')}
          />
          <CambiarOTerminar contrato={c} />
        </Grupo>
      ) : null}
    </>
  );
}
