// «Todo al día» (v6, pantallas 156 y 159): el arriendo y cada servicio de un mes, igual para las dos partes. El
// servidor dice cómo va cada cosa.
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { esCodigo } from '../../../api/errores';
import type { AlDia } from '../../../api/servicios';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { useAlDia } from '../../../consultas/servicios';
import { rutaCobrar } from '../../../inicio/cola';
import { mesYAnio, nombreDelMes } from '../../../panel/presentacion';
import {
  aspectoAlDia,
  esAlDia,
  mesVecino,
  puedeSubir,
  resumenDelMes,
  serviciosDelTablero,
  textoServicio,
  valorDelArriendo,
  valorDeServicio,
} from '../../../servicios/textos';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga, hoyBogota } from '../../../utilidades/fechas';
import { useVolver } from '../../navegacion/useVolver';
import { Pildora } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraCifra, CabeceraTitulo } from '../Cabeceras';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { EstadoVacio } from '../EstadoVacio';
import { AvisoV6, Fila } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { Tablero } from '../Tablero';
import { Apoyo, Seccion } from '../Textos';
import { type Arriendo, rutaArriendo } from './ConArriendo';

export function TodoAlDia({ arriendo }: { arriendo: Arriendo }) {
  const { rol, contratoId, lugar, otra } = arriendo;
  const router = useRouter();
  const params = useLocalSearchParams<{ mes?: string }>();
  const volver = useVolver(rol === 'arrendador' ? rutaArriendo(arriendo, null) : '/mi-panel');
  const [mes, setMes] = useState<string | null>(params.mes ?? null);
  const [refrescando, setRefrescando] = useState(false);

  // El último mes lo dice el servidor.
  const actual = useAlDia(rol, contratoId);
  const ultimo = esAlDia(actual.data) ? actual.data.mes : null;
  const elDeAhora = mes === null || mes === ultimo;
  const otro = useAlDia(rol, contratoId, mes, !elDeAhora);
  const consulta = elDeAhora ? actual : otro;
  useRefrescarAlEnfocar(consulta);
  const alDia = esAlDia(consulta.data) ? consulta.data : undefined;

  async function arrastrar() {
    setRefrescando(true);
    try {
      await consulta.refetch();
    } finally {
      setRefrescando(false);
    }
  }

  const irAServicios =
    arriendo.inmuebleId === null
      ? null
      : () =>
          router.push({
            pathname: '/inmueble/[id]/unidad/[unidadId]/servicios',
            params: { id: arriendo.inmuebleId, unidadId: arriendo.unidadId },
          } as unknown as Href);

  if (!alDia) {
    const fuera = esCodigo(consulta.error, 'MES_FUERA_DEL_CONTRATO');
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Todo al día" onVolver={volver} />}>
        {consulta.isPending ? (
          <Esqueleto filas={4} />
        ) : fuera && mes !== null ? (
          <EstadoVacio
            dibujo="calendario"
            titulo={`De ${mesYAnio(mes).toLowerCase()} no hay cuentas`}
            detalle="Ese mes no es de este arriendo o es de antes de llevarlo en RentCheck."
            accion={{ titulo: 'Volver a este mes', onPress: () => setMes(null) }}
          />
        ) : (
          <ErrorConReintento que="cómo van las cuentas" error={consulta.error} onReintentar={() => void consulta.refetch()} />
        )}
      </Pantalla>
    );
  }

  const nombreMes = nombreDelMes(alDia.mes);
  const resumen = resumenDelMes(alDia);
  const servicios = serviciosDelTablero(alDia);
  const anterior = mesVecino(alDia.mes, -1);
  const siguiente = mesVecino(alDia.mes, 1);
  // Solo cierra un mes que ya terminó: el que se mira o, en el mes en curso, el anterior.
  const cerrado = ultimo !== null && alDia.mes < ultimo ? alDia.mes : anterior;
  const delArriendo = aspectoAlDia(alDia.arriendo.estado, rol);

  return (
    <Pantalla
      testID="todo-al-dia"
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        <CabeceraCifra
          onVolver={volver}
          derecha={
            irAServicios ? (
              <Pildora
                testID="cambiar-servicios"
                titulo="Cambiar"
                icono="ajustes"
                accessibilityLabel="Cambiar quién paga cada cosa"
                onPress={irAServicios}
              />
            ) : undefined
          }
          frase={
            rol === 'arrendador'
              ? `${nombreMes.charAt(0).toUpperCase()}${nombreMes.slice(1)} de ${otra}`
              : `Tu ${nombreMes}`
          }
          cifra={resumen.cifra}
          explicacion={[lugar, resumen.cuales].filter(Boolean).join('. ')}
        />
      }
      pie={<LoQueSigue arriendo={arriendo} alDia={alDia} />}
    >
      <AvisoSinConexion hayDatos />
      <Tablero
        casillas={[
          {
            clave: 'ARRIENDO',
            dibujo: 'billetes',
            nombre: 'Arriendo',
            valor: valorDelArriendo(alDia.arriendo),
            estado: delArriendo.texto,
            tono: delArriendo.tono,
            onPress: () => router.push(rutaArriendo(arriendo, 'estado-cuenta')),
          },
          ...servicios.map((s) => {
            const { nombre, dibujo } = textoServicio(s.servicio);
            const aspecto = aspectoAlDia(s.estado, rol);
            return {
              clave: s.servicio,
              dibujo,
              nombre,
              valor: valorDeServicio(s),
              estado: aspecto.texto,
              tono: aspecto.tono,
              onPress: () =>
                router.push(
                  rutaArriendo(arriendo, 'servicio', { servicio: s.servicio, mes: alDia.mes }),
                ),
            };
          }),
        ]}
      />

      {alDia.servicios.length === 0 ? (
        irAServicios ? (
          <AvisoV6
            testID="invitar-servicios"
            dibujo="gota"
            titulo="¿Quién paga los servicios?"
            texto="Lo dices una vez y aquí se ve cada mes si el agua, la luz y lo demás están al día."
          >
            <Boton variante="secundario" titulo="Decirlo" onPress={irAServicios} />
          </AvisoV6>
        ) : (
          <Apoyo>{`${otra} todavía no ha dicho quién paga cada servicio.`}</Apoyo>
        )
      ) : null}

      <Grupo>
        <Seccion>Otros meses</Seccion>
        {ultimo !== null && alDia.mes < ultimo ? (
          <Fila
            testID="mes-siguiente"
            dibujo="calendario"
            titulo={mesYAnio(siguiente)}
            onPress={() => setMes(siguiente)}
          />
        ) : null}
        {anterior >= arriendo.primerMes ? (
          <Fila
            testID="mes-anterior"
            dibujo="calendario"
            titulo={mesYAnio(anterior)}
            onPress={() => setMes(anterior)}
          />
        ) : null}
        {rol === 'inquilino' && servicios.some((s) => s.modo === 'SE_REPARTE') ? (
          <Fila
            testID="mis-partes"
            dibujo="factura"
            titulo="Los recibos que se reparten"
            detalle="Tu parte de cada uno"
            onPress={() => router.push(rutaArriendo(arriendo, 'partes'))}
          />
        ) : null}
        {cerrado >= arriendo.primerMes ? (
          <Fila
            testID="cierre-mes"
            dibujo="calendario_ok"
            titulo={`Cómo cerró ${nombreDelMes(cerrado)}`}
            detalle="Todo junto, para estar de acuerdo"
            onPress={() => router.push(rutaArriendo(arriendo, 'cierre', { mes: cerrado }))}
          />
        ) : null}
        <Fila
          testID="pagos-y-recibos"
          dibujo="billetes"
          titulo="Pagos y recibos del arriendo"
          detalle="Mes a mes"
          onPress={() => router.push(rutaArriendo(arriendo, 'estado-cuenta'))}
        />
      </Grupo>
      <Apoyo>{`${otra} ve este mismo tablero.`}</Apoyo>
    </Pantalla>
  );
}

/** Una sola cosa por hacer: cobrar o pagar lo vencido y, si no, el recibo que le toca a quien mira. */
function LoQueSigue({ arriendo, alDia }: { arriendo: Arriendo; alDia: AlDia }) {
  const router = useRouter();
  const { rol, contratoId } = arriendo;
  const { arriendo: canon, mes } = alDia;
  const debe = canon.estado === 'FALTA';
  if (rol === 'arrendador') {
    const porConfirmar = serviciosDelTablero(alDia).find(
      (s) => s.modo === 'QUIEN_VIVE_AHI' && s.estado === 'POR_CONFIRMAR',
    );
    if (debe && canon.vence !== null && canon.vence.slice(0, 10) < hoyBogota()) {
      return (
        <Boton
          testID="cobrar-arriendo"
          titulo="Cobrar el arriendo"
          detalle={`Se pagaba el ${formatearFechaLarga(canon.vence)}`}
          onPress={() => router.push(rutaCobrar(contratoId))}
        />
      );
    }
    return porConfirmar ? (
      <Boton
        testID="revisar-servicio"
        titulo={`Confirmar ${textoServicio(porConfirmar.servicio).con}`}
        detalle={`${arriendo.otra} dice que ya pagó`}
        onPress={() =>
          router.push(rutaArriendo(arriendo, 'servicio', { servicio: porConfirmar.servicio, mes }))
        }
      />
    ) : null;
  }
  const falta = serviciosDelTablero(alDia).find(
    (s) => puedeSubir(rol, s.modo) && (s.estado === 'FALTA' || s.estado === 'SIN_RECIBO'),
  );
  if (debe) {
    return (
      <Boton
        testID="pagar-arriendo"
        titulo={`Pagar ${nombreDelMes(mes)}`}
        detalle={canon.valor_centavos === null ? undefined : centavosAPesosTexto(canon.valor_centavos)}
        onPress={() =>
          router.push({
            pathname: '/como-pagar',
            params: { contratoId, periodo: `${mes}-01` },
          } as unknown as Href)
        }
      />
    );
  }
  const miParte = serviciosDelTablero(alDia).find(
    (s) => s.modo === 'SE_REPARTE' && s.estado === 'FALTA',
  );
  if (!falta && miParte) {
    return (
      <Boton
        testID="ver-mi-parte"
        titulo={`Ver mi parte ${textoServicio(miParte.servicio).de}`}
        detalle={
          miParte.valor_centavos === null ? undefined : centavosAPesosTexto(miParte.valor_centavos)
        }
        onPress={() =>
          router.push(rutaArriendo(arriendo, 'servicio', { servicio: miParte.servicio, mes }))
        }
      />
    );
  }
  if (!falta) return null;
  const { de } = textoServicio(falta.servicio);
  return falta.estado === 'SIN_RECIBO' ? (
    <Boton
      testID="subir-recibo"
      titulo={`Subir el recibo ${de}`}
      icono="camara"
      onPress={() =>
        router.push(rutaArriendo(arriendo, 'subir-recibo', { servicio: falta.servicio, mes }))
      }
    />
  ) : (
    <Boton
      testID="ver-servicio"
      titulo={`Ver el recibo ${de}`}
      detalle="Falta decir que ya se pagó"
      onPress={() =>
        router.push(rutaArriendo(arriendo, 'servicio', { servicio: falta.servicio, mes }))
      }
    />
  );
}
