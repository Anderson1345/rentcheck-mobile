// ¿Sigue o no? (v6, pantalla 109): lo que hay que saber de un contrato que está por terminar y las opciones, que son
// las pantallas de siempre. Sin puntaje ni recomendación: decide quien arrienda.
import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';

import type { ContratoDetalle } from '../../../api/contratos';
import type { ContratoPorDecidir } from '../../../api/decidir';
import { usePorDecidir } from '../../../consultas/decidir';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { accionesDisponibles } from '../../../contratos/acciones';
import {
  datosDePago,
  hastaCuando,
  textoAumento,
  textoBaseLegal,
  ventanasDePago,
} from '../../../decidir/textos';
import { primerNombre } from '../../../pagos/presentacion';
import { plural } from '../../../panel/presentacion';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraLugar, CabeceraTitulo } from '../Cabeceras';
import { FranjaDeVentanas } from '../Escena';
import { Esqueleto } from '../Esqueleto';
import { EstadoVacio } from '../EstadoVacio';
import { HojaInferior } from '../HojaInferior';
import { AvisoV6, Dato, Fila } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../Textos';
import { ErrorPorDecidir } from './PorDecidir';
import { RUTA_POR_DECIDIR } from './rutas';

export function Decidir({ contrato }: { contrato: ContratoDetalle }) {
  const router = useRouter();
  const volver = useVolver(RUTA_POR_DECIDIR);
  const consulta = usePorDecidir();
  useRefrescarAlEnfocar(consulta);
  const lista = Array.isArray(consulta.data) ? consulta.data : undefined;
  const datos = lista?.find((c) => c.contrato_id === contrato.id);
  const nombre = primerNombre(contrato.inquilino.nombre);

  if (!datos) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo={`Contrato de ${nombre}`} onVolver={volver} />}>
        {lista ? (
          <EstadoVacio
            dibujo="calendario_ok"
            titulo="Este contrato no está por decidir"
            detalle="Ya se decidió o todavía falta para que termine."
            accion={{
              titulo: 'Ver el contrato',
              onPress: () =>
                router.push({ pathname: '/contrato/[id]', params: { id: contrato.id } }),
            }}
          />
        ) : consulta.isPending ? (
          <Esqueleto filas={5} />
        ) : (
          <ErrorPorDecidir consulta={consulta} />
        )}
      </Pantalla>
    );
  }
  return <Opciones contrato={contrato} datos={datos} nombre={nombre} onVolver={volver} />;
}

function Opciones({
  contrato,
  datos: d,
  nombre,
  onVolver,
}: {
  contrato: ContratoDetalle;
  datos: ContratoPorDecidir;
  nombre: string;
  onVolver: () => void;
}) {
  const router = useRouter();
  const [noSigue, setNoSigue] = useState(false);
  const permite = accionesDisponibles(contrato);
  const aumento = textoAumento(d);
  const abrir = (pantalla: string) =>
    router.push({
      pathname: `/contrato/[id]/${pantalla}`,
      params: { id: contrato.id },
    } as unknown as Href);
  const { arreglos_abiertos: arreglos, desacuerdos_abiertos: desacuerdos } = d;

  return (
    <Pantalla
      testID="decidir"
      cabecera={
        <CabeceraLugar
          chica
          tema="ambarSuave"
          uri={d.foto_url ?? null}
          titulo={`¿${nombre} sigue?`}
          bajada={`${d.unidad}. Su contrato termina el ${formatearFechaLarga(d.fecha_fin)}`}
          dibujo="calendario"
          onVolver={onVolver}
        />
      }
    >
      <AvisoSinConexion hayDatos />
      <AvisoV6
        testID="hasta-cuando"
        dibujo="reloj"
        titulo={d.fecha_limite === null ? 'Mira lo que dice el contrato' : hastaCuando(d)}
        texto={d.nota}
        tono={d.limite_vencido ? 'ambar' : undefined}
      />

      <Grupo testID="como-ha-pagado">
        <Seccion>Así ha pagado</Seccion>
        <FranjaDeVentanas ventanas={ventanasDePago(d)} />
        {datosDePago(d.pagos).map((x) => (
          <Dato key={x.nombre} nombre={x.nombre} valor={x.valor} />
        ))}
        <Enlace alInicio titulo="Ver mes a mes" onPress={() => abrir('estado-cuenta')} />
        <Enlace alInicio titulo="Ver toda la historia" onPress={() => abrir('historia')} />
      </Grupo>

      <Grupo testID="lo-pendiente">
        <Seccion>Lo que queda pendiente</Seccion>
        {arreglos === 0 && desacuerdos === 0 ? (
          <Cuerpo>No hay arreglos ni desacuerdos abiertos.</Cuerpo>
        ) : null}
        {arreglos > 0 ? (
          <Fila
            testID="arreglos-abiertos"
            dibujo="herramientas"
            titulo={`${arreglos} ${plural(arreglos, 'arreglo', 'arreglos')} sin resolver`}
            onPress={() => router.push('/mantenimiento')}
          />
        ) : null}
        {desacuerdos > 0 ? (
          <Fila
            testID="desacuerdos-abiertos"
            dibujo="balanza"
            titulo={`${desacuerdos} ${plural(desacuerdos, 'desacuerdo abierto', 'desacuerdos abiertos')}`}
            detalle="Hay dos versiones y falta aclararlo"
            onPress={() => abrir('estado-cuenta')}
          />
        ) : null}
      </Grupo>

      <Grupo testID="que-hacer">
        <Seccion>¿Qué quieres hacer?</Seccion>
        <Fila
          testID="sigue-igual"
          dibujo="calendario_ok"
          titulo="Que siga igual"
          detalle="Se renueva solo. Si quieres, alárgalo desde ya"
          onPress={permite.prorroga ? () => abrir('prorroga') : undefined}
        />
        <Fila
          testID="sigue-con-aumento"
          dibujo="grafica"
          titulo="Que siga, con aumento"
          detalle={aumento.detalle}
          onPress={permite.incremento && aumento.sePuede ? () => abrir('incremento') : undefined}
        />
        <Fila
          testID="no-renovar"
          dibujo="calendario_x"
          titulo="No renovar"
          detalle="Mira antes lo que pide la ley"
          onPress={() => setNoSigue(true)}
        />
      </Grupo>

      <HojaInferior
        testID="antes-de-avisar"
        visible={noSigue}
        onCerrar={() => setNoSigue(false)}
        accessibilityLabel="Antes de avisar"
      >
        <Grupo>
          <Seccion>Antes de avisar</Seccion>
          <Cuerpo>{d.nota}</Cuerpo>
          {d.base_legal.map((id) => {
            const texto = textoBaseLegal(id);
            return texto ? <Apoyo key={id}>{texto}</Apoyo> : null;
          })}
          {permite.darAviso ? (
            <Boton
              testID="ir-al-aviso"
              titulo="Seguir con el aviso"
              detalle="Todavía no se envía nada"
              onPress={() => {
                setNoSigue(false);
                abrir('aviso');
              }}
            />
          ) : (
            <Cuerpo>Por ahora el aviso no se puede dar desde aquí.</Cuerpo>
          )}
        </Grupo>
      </HojaInferior>
    </Pantalla>
  );
}
