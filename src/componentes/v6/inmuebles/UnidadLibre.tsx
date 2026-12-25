import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { ContratoResumen } from '../../../api/contratos';
import type { UnidadInmueble } from '../../../api/inmuebles';
import { unidadPorCompletar } from '../../../inmuebles/etiquetas';
import { tipografiaV6, v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { useBorradorContrato } from '../../v6/nuevo-contrato/useBorradorContrato';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { Dibujo } from '../Dibujo';
import type { NombreDibujo } from '../dibujos';
import { FilasFicha } from '../ficha/FilasFicha';
import { AvisoV6, Fila } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { Apoyo, Cuerpo, Monto, Seccion } from '../Textos';
import { useEspacioJusto } from '../useEspacioJusto';
import { CabeceraUnidad, type PropsUnidad } from './CabeceraUnidad';
import { ElInmueble, FilaArreglos } from './FilasUnidad';

interface Props extends PropsUnidad {
  /** Según el Panel; null si no lo dice. */
  libreDesde: string | null;
  /** Los contratos ya terminados de esta unidad, del más reciente al más antiguo. */
  anteriores: readonly ContratoResumen[];
}

/** Una unidad libre (v6, pantalla 26): cuánto pides, cómo es, quién vivió antes y arrendarla. */
export function UnidadLibre({ libreDesde, anteriores, ...props }: Props) {
  const router = useRouter();
  const { unidad, inmuebleId } = props;
  const { borrador } = useBorradorContrato();
  const paso = borrador?.datos.unidadId === unidad.id ? borrador.paso + 1 : undefined;
  const conPrecio = unidad.canon_base_centavos > 0;

  return (
    <Pantalla
      cabecera={
        <CabeceraUnidad
          {...props}
          tema="cielo"
          frase={libreDesde ? `Libre desde el ${formatearFechaLarga(libreDesde)}` : 'Está libre'}
        />
      }
      pie={
        <Boton
          titulo={paso ? 'Seguir con el contrato' : 'Arrendar'}
          detalle={paso ? `Vas en el paso ${paso}` : 'Empieza el contrato'}
          onPress={() =>
            router.push({
              pathname: '/contrato/nuevo',
              params: {
                inmuebleId,
                unidadId: unidad.id,
                ...(paso ? { continuar: '1' } : {}),
              },
            })
          }
        />
      }
    >
      <Fila
        testID="ya-vive-alguien"
        dibujo="llave"
        titulo="Ya vive alguien ahí"
        detalle="Regístralo sin hacer otro contrato"
        onPress={() =>
          router.push({
            pathname: '/contrato/existente',
            params: { unidadId: unidad.id },
          } as unknown as Href)
        }
      />
      <Grupo testID="precio-unidad">
        {conPrecio ? (
          <View>
            <Cuerpo color={v6.colores.apoyo}>Lo arriendas en</Cuerpo>
            <Monto>{centavosAPesosTexto(unidad.canon_base_centavos)}</Monto>
          </View>
        ) : (
          <Seccion>Aún no tiene precio</Seccion>
        )}
        <Boton
          variante="secundario"
          titulo="Sugerir precio"
          detalle="Cuánto puedes pedir por ella"
          onPress={() =>
            router.push({
              pathname: '/inmueble/[id]/unidad/[unidadId]/precio',
              params: { id: inmuebleId, unidadId: unidad.id },
            } as unknown as Href)
          }
        />
      </Grupo>

      <ComoEs unidad={unidad} />
      <FilasFicha inmuebleId={inmuebleId} unidadId={unidad.id} />
      {unidadPorCompletar(unidad) ? (
        <AvisoV6 tono="ambar" dibujo="regla" titulo="Faltan datos de esta unidad">
          <Enlace alInicio titulo="Completarlos" onPress={props.onEditar} />
        </AvisoV6>
      ) : null}
      {unidad.uso_permitido === 'RESIDENCIAL' ? (
        <AvisoV6
          dibujo="huella"
          titulo={
            unidad.acepta_mascotas === null
              ? 'Mascotas: sin responder'
              : unidad.acepta_mascotas
                ? 'Acepta mascotas'
                : 'No acepta mascotas'
          }
          texto={
            unidad.ocupantes_maximos
              ? `Máximo ${unidad.ocupantes_maximos} ${unidad.ocupantes_maximos === 1 ? 'persona' : 'personas'}.`
              : undefined
          }
        />
      ) : null}

      <QuienVivioAntes contratos={anteriores} />
      <FilaArreglos unidadId={unidad.id} />
      {props.unica ? <ElInmueble inmuebleId={inmuebleId} direccion={props.direccion} /> : null}
    </Pantalla>
  );
}

/** Área, habitaciones y baños. Un dato que falta no se inventa: no se ve. */
function ComoEs({ unidad }: { unidad: UnidadInmueble }) {
  const justo = useEspacioJusto();
  const datos = (
    [
      ['regla', unidad.metros_cuadrados == null ? null : `${Number(unidad.metros_cuadrados)} m²`, 'Área'],
      ['cama', unidad.numero_habitaciones, 'Habitaciones'],
      ['tina', unidad.numero_banos, 'Baños'],
    ] satisfies [NombreDibujo, string | number | null | undefined, string][]
  ).filter(([, valor]) => valor !== null && valor !== undefined);
  if (datos.length === 0) return null;
  return (
    <View testID="como-es" style={estilos.datos}>
      {datos.map(([dibujo, valor, nombre]) => (
        <View
          key={nombre}
          accessible
          accessibilityLabel={`${nombre}: ${valor}`}
          style={[estilos.dato, justo && estilos.dosPorFila]}
        >
          <Dibujo nombre={dibujo} tamano={72} />
          <Text style={estilos.valor}>{String(valor).replace('.', ',')}</Text>
          <Apoyo style={estilos.centrado}>{nombre}</Apoyo>
        </View>
      ))}
    </View>
  );
}

const A_LA_VISTA = 3;

export function QuienVivioAntes({ contratos }: { contratos: readonly ContratoResumen[] }) {
  const router = useRouter();
  const [todos, setTodos] = useState(false);
  if (contratos.length === 0) return null;
  const visibles = todos ? contratos : contratos.slice(0, A_LA_VISTA);
  const faltan = contratos.length - visibles.length;
  return (
    <Grupo testID="quien-vivio-antes">
      <Seccion>Quién la tuvo antes</Seccion>
      {visibles.map((contrato) => (
        <Fila
          key={contrato.id}
          dibujo="carpeta"
          titulo={contrato.inquilino.nombre}
          detalle={
            contrato.estado === 'CANCELADO'
              ? 'El contrato se canceló'
              : contrato.estado_pago === 'EN_MORA'
                ? 'Quedó debiendo'
                : `Desde el ${formatearFechaLarga(contrato.fecha_inicio)}`
          }
          tono={
            contrato.estado !== 'CANCELADO' && contrato.estado_pago === 'EN_MORA' ? 'rojo' : 'apoyo'
          }
          onPress={() => router.push({ pathname: '/contrato/[id]', params: { id: contrato.id } })}
        />
      ))}
      {faltan > 0 ? (
        <Enlace
          alInicio
          titulo={faltan === 1 ? 'Ver el otro' : `Ver los otros ${faltan}`}
          onPress={() => setTodos(true)}
        />
      ) : null}
    </Grupo>
  );
}

/** Sin nadie todavía, pero con un contrato que ya tiene fecha. */
export function UnidadPorEmpezar({
  contrato,
  anteriores,
  ...props
}: PropsUnidad & { contrato: ContratoResumen; anteriores: readonly ContratoResumen[] }) {
  const router = useRouter();
  return (
    <Pantalla
      cabecera={
        <CabeceraUnidad
          {...props}
          tema="azulSuave"
          frase={`Empieza el ${formatearFechaLarga(contrato.fecha_inicio)}`}
        />
      }
    >
      <Grupo>
        <Seccion>{`Llega ${contrato.inquilino.nombre}`}</Seccion>
        <Fila
          testID="contrato-unidad"
          dibujo="contrato"
          titulo="Contrato y documentos"
          detalle={`Hasta el ${formatearFechaLarga(contrato.fecha_fin)}`}
          onPress={() => router.push({ pathname: '/contrato/[id]', params: { id: contrato.id } })}
        />
        <FilaArreglos unidadId={props.unidad.id} />
      </Grupo>
      <FilasFicha inmuebleId={props.inmuebleId} unidadId={props.unidad.id} />
      <QuienVivioAntes contratos={anteriores} />
      {props.unica ? <ElInmueble inmuebleId={props.inmuebleId} direccion={props.direccion} /> : null}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  datos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dato: { flex: 1, alignItems: 'center' },
  dosPorFila: { flexBasis: '45%' },
  valor: { ...tipografiaV6.fila, color: v6.colores.tinta },
  centrado: { textAlign: 'center' },
});
