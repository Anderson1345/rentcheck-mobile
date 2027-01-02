import { type Href, Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ContratoLleno } from '@/api/conversaciones';
import { Enlace } from '@/componentes/v6/Acciones';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraMomento, CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { ConCharla } from '@/componentes/v6/conversacion/ConCharla';
import { Inicial } from '@/componentes/v6/conversacion/Inicial';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { HojaInferior } from '@/componentes/v6/HojaInferior';
import { Fila } from '@/componentes/v6/Listas';
import { Lugar } from '@/componentes/v6/Lugar';
import { dibujoDeUnidad } from '@/componentes/v6/lugares';
import { NoSePuedeLlenar } from '@/componentes/v6/nuevo-contrato/ConContratoLleno';
import { Folio } from '@/componentes/v6/nuevo-contrato/Folio';
import { ListaDeFaltantes } from '@/componentes/v6/nuevo-contrato/ListaDeFaltantes';
import { PASO_NUEVO } from '@/componentes/v6/nuevo-contrato/pasos';
import { primerNombre } from '@/componentes/v6/nuevo-contrato/textos';
import { useBorradorContrato } from '@/componentes/v6/nuevo-contrato/useBorradorContrato';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Cuerpo, Seccion } from '@/componentes/v6/Textos';
import { contratoQueYaSalio, useContratoLleno } from '@/consultas/contratoPortal';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useInmuebles } from '@/consultas/inmuebles';
import { usePerfil } from '@/consultas/perfil';
import { origenDe } from '@/contratos/borrador';
import { borradorDeConversacion, loQueFalta } from '@/contratos/borradorConversacion';
import { fechaFinPorMeses } from '@/contratos/fechasContrato';
import type { CharlaGuardada } from '@/conversacion/charla';
import { enFrase } from '@/conversacion/textos';
import { hoyBogota } from '@/utilidades/fechas';

/** «Arrendarle a Marta»: el contrato con lo que ya se sabe y lo que falta. «Completar» abre el asistente de siempre. */
export default function ContratoCasiLleno() {
  return (
    <ConCharla rol="arrendador" titulo="El contrato">
      {(charla, volver) => <Carga charla={charla} volver={volver} />}
    </ConCharla>
  );
}

function Carga({ charla: { cabeza }, volver }: { charla: CharlaGuardada<'arrendador'>; volver: () => void }) {
  const lleno = useContratoLleno(cabeza.id);
  useRefrescarAlEnfocar(lleno);
  const yaSalio = contratoQueYaSalio(lleno.error) ?? cabeza.contrato?.id;
  if (yaSalio) return <Redirect href={{ pathname: '/contrato/[id]', params: { id: yaSalio } }} />;
  if (lleno.data && !lleno.isError) return <CasiLleno cabeza={cabeza} lleno={lleno.data} volver={volver} />;
  return (
    <Pantalla cabecera={<CabeceraTitulo titulo="El contrato" onVolver={volver} />}>
      {lleno.isPending ? (
        <Esqueleto filas={4} />
      ) : (
        <NoSePuedeLlenar falla={lleno.error} reintentar={() => void lleno.refetch()} />
      )}
    </Pantalla>
  );
}

function CasiLleno({
  cabeza,
  lleno,
  volver,
}: {
  cabeza: CharlaGuardada<'arrendador'>['cabeza'];
  lleno: ContratoLleno;
  volver: () => void;
}) {
  const router = useRouter();
  const perfil = usePerfil();
  const inmuebles = useInmuebles();
  const { borrador } = useBorradorContrato();
  const [otro, setOtro] = useState(false);
  const nombre = enFrase(cabeza.quien_busca.nombre, 'arrendador');
  const { datos, deConversacion } = borradorDeConversacion(lleno, {
    mudanza: cabeza.quien_busca.mudanza_desde,
    hoy: hoyBogota(),
  });
  // Las fechas que va a proponer el formulario: un año desde que se quiere mudar.
  const fechaInicio = datos.fechaInicio || hoyBogota();
  const valores = { ...datos, fechaInicio, fechaFin: fechaFinPorMeses(fechaInicio, datos.duracionMeses ?? 12) };
  const inmueble = inmuebles.data?.find((i) => i.unidades.some((u) => u.id === datos.unidadId));
  const unidad = inmueble?.unidades.find((u) => u.id === datos.unidadId);
  const suyo = borrador?.deConversacion?.id === deConversacion?.id;

  const completar = () =>
    router.push({
      pathname: '/contrato/nuevo',
      params: { conversacion: cabeza.id, ...(datos.fechaInicio ? { mudanza: datos.fechaInicio } : {}) },
    } as unknown as Href);
  const alTocar = () => {
    // Lo que quedó a medias de otro contrato nunca se borra solo: se pregunta cuál seguir.
    if (borrador && !suyo && (borrador.paso > 0 || origenDe(borrador))) setOtro(true);
    else completar();
  };
  const deQuien = primerNombre(borrador?.datos.nombre ?? '');
  return (
    <Pantalla
      testID="contrato-casi-lleno"
      cabecera={
        <CabeceraMomento
          tema="ambarSuave"
          recta
          titulo={suyo ? `El contrato de ${nombre} quedó a medias` : `El contrato de ${nombre} va casi lleno`}
          onVolver={volver}
        >
          <View style={estilos.papel}>
          <Folio
            entero
            paso={PASO_NUEVO.PAGA}
            datos={{
              arrendador: perfil.data?.nombre ?? '',
              unidad: unidad?.nombre ?? cabeza.anuncio.unidad,
              direccion: inmueble?.direccion ?? '',
              inquilino: datos.nombre,
              cedula: '',
              valores,
            }}
          />
          </View>
        </CabeceraMomento>
      }
      pie={<Boton titulo={suyo ? 'Seguir donde iba' : 'Completar'} deshabilitado={borrador === undefined} onPress={alTocar} />}
    >
      <AvisoSinConexion hayDatos />
      <Grupo>
        <Seccion>De dónde salió</Seccion>
        <Fila
          imagen={<Lugar uri={unidad?.foto_principal_url} dibujo={dibujoDeUnidad(unidad?.tipo ?? 'APARTAMENTO')} />}
          titulo="El lugar y el arriendo"
          detalle="De la ficha"
        />
        <Fila
          imagen={<Inicial nombre={cabeza.quien_busca.nombre} id={cabeza.id} />}
          titulo={datos.telefono ? 'Su nombre y su celular' : 'Su nombre'}
          detalle="De la conversación"
        />
      </Grupo>
      <Grupo testID="lo-que-falta-del-contrato">
        <Seccion>Lo que falta</Seccion>
        <ListaDeFaltantes cosas={loQueFalta(lleno.faltan.filter((f) => f !== 'fecha_inicio' && f !== 'fecha_fin'))} />
      </Grupo>
      <HojaInferior visible={otro} onCerrar={() => setOtro(false)} accessibilityLabel="Tienes otro contrato a medias" testID="hoja-otro-contrato">
        <Grupo>
          <Seccion>Tienes otro contrato a medias</Seccion>
          <Cuerpo>
            {`${deQuien ? `Es el de ${deQuien}. ` : ''}Sigue guardado en este teléfono, escojas lo que escojas.`}
          </Cuerpo>
          <View style={estilos.botones}>
            <Boton
              titulo={`Hacer el de ${nombre}`}
              onPress={() => {
                setOtro(false);
                completar();
              }}
            />
            <Boton
              variante="secundario"
              titulo={deQuien ? `Seguir el de ${deQuien}` : 'Seguir el que estaba'}
              onPress={() => {
                setOtro(false);
                router.push({ pathname: '/contrato/nuevo', params: { continuar: '1' } } as unknown as Href);
              }}
            />
          </View>
          <Enlace titulo="Ahora no" onPress={() => setOtro(false)} />
        </Grupo>
      </HojaInferior>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  botones: { gap: 12 },
  // La sombra del papel no pasa de la franja.
  papel: { overflow: 'hidden' },
});
