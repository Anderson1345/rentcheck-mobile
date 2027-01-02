import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { pudoLlegar } from '../../../api/cliente';
import { type ConversacionArrienda, type PaginaDeConversaciones, proponerVisita } from '../../../api/conversaciones';
import { useAnotarCharla, useRecargarCharla } from '../../../consultas/charla';
import { clavesConversaciones } from '../../../consultas/clavesPortal';
import { useEnvio } from '../../../consultas/useEnvio';
import { enOrden, horariosPuestos, MAXIMO_HORARIOS, mismosHorarios, porDias, sePuede } from '../../../conversacion/horarios';
import { cuandoEs, diaCompleto } from '../../../conversacion/horas';
import { conQuien, enFrase, porQueNoSeEscribe } from '../../../conversacion/textos';
import { rutaCharla } from '../../../portal/rutas';
import { useSesion } from '../../../sesion/SesionProvider';
import { Aviso } from '../../Aviso';
import { CampoTexto } from '../../CampoTexto';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { Formulario } from '../Formulario';
import { AvisoV6 } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { Cuerpo, Seccion } from '../Textos';
import { ConCharla } from './ConCharla';
import { HorariosParaMarcar } from './HorariosParaMarcar';
import { OtroHorario } from './OtroHorario';
import { useAhora } from './useAhora';

const TITULO = 'Proponer una visita';
/** Lo que recibe el servidor. */
const LARGO_RECIBE = 80;

/** De 1 a 3 horarios para que la otra persona escoja. Proponer otra vez reemplaza lo que había. */
export function Proponer() {
  return (
    <ConCharla rol="arrendador" titulo={TITULO}>
      {({ cabeza }, volver) => {
        const porque = porQueNoSeEscribe(cabeza, 'arrendador', false);
        return porque ? <YaNo porque={porque} volver={volver} /> : <Formar key={cabeza.id} charla={cabeza} />;
      }}
    </ConCharla>
  );
}

function YaNo({ porque, volver }: { porque: { titulo: string; texto: string }; volver: () => void }) {
  return (
    <Pantalla
      testID="ya-no-se-propone"
      cabecera={<CabeceraTitulo titulo={TITULO} onVolver={volver} />}
      pie={<Boton titulo="Volver al chat" onPress={volver} />}
    >
      <Cuerpo>{`${porque.titulo}. Ya no se puede proponer una visita.`}</Cuerpo>
    </Pantalla>
  );
}

/** Las horas con una visita confirmada que ya están en memoria. El servidor dice las demás al enviar. */
function useHorasOcupadas(charla: ConversacionArrienda): ReadonlySet<string> {
  const cliente = useQueryClient();
  const [ocupadas] = useState(() => {
    const listas = cliente.getQueriesData<{ pages: PaginaDeConversaciones['arrendador'][] }>({
      queryKey: clavesConversaciones.listas('arrendador'),
    });
    const otras = listas
      .flatMap(([, datos]) => datos?.pages.flatMap((p) => p.items) ?? [])
      .filter((c) => c.id !== charla.id && c.visita?.estado === 'CONFIRMADA')
      .flatMap((c) => (c.visita?.escogido ? [c.visita.escogido] : []));
    return new Set([...otras, ...(charla.visita?.con_otra_visita ?? [])]);
  });
  return ocupadas;
}

function Formar({ charla }: { charla: ConversacionArrienda }) {
  const router = useRouter();
  const ahora = useAhora();
  const volver = useVolver(rutaCharla('arrendador', charla.id));
  const { usuario } = useSesion();
  const envio = useEnvio('arrendador');
  const anotar = useAnotarCharla('arrendador', charla.id);
  const recargar = useRecargarCharla('arrendador', charla.id);
  const ocupadas = useHorasOcupadas(charla);
  const { visita } = charla;
  const enPie = visita?.estado === 'PROPUESTA' || visita?.estado === 'CONFIRMADA';
  const [marcados, setMarcados] = useState<readonly string[]>(() => horariosPuestos(ahora, enPie ? visita.horarios : [], ocupadas));
  /** Los que no estaban entre los sugeridos siguen a la vista aunque se desmarquen. */
  const [puestos, setPuestos] = useState(marcados);
  const [recibe, setRecibe] = useState(visita?.recibe ?? usuario?.nombre ?? '');
  const [conOtro, setConOtro] = useState(false);
  const [lleno, setLleno] = useState(false);
  const { nombre } = conQuien(charla);
  const otra = enFrase(nombre, 'arrendador');
  const alcanza = (h: string) => sePuede(h, ahora);

  const alternar = (horario: string) => {
    envio.setError(null);
    const esta = marcados.includes(horario);
    setLleno(!esta && marcados.length >= MAXIMO_HORARIOS);
    if (esta) setMarcados(marcados.filter((h) => h !== horario));
    else if (marcados.length < MAXIMO_HORARIOS) setMarcados(enOrden([...marcados, horario]));
  };
  const agregar = (horario: string) => {
    setPuestos(enOrden([...puestos, horario]));
    setConOtro(false);
    if (!marcados.includes(horario)) alternar(horario);
  };
  const enviar = () => {
    if (marcados.length === 0) return envio.setError('Marca al menos un horario.');
    const tarde = marcados.filter((h) => !sePuede(h, Date.now()));
    if (tarde.length > 0) {
      return envio.setError(`Cambia este horario: ${cuandoEs(tarde[0])}. Tiene que ser por lo menos dentro de una hora.`);
    }
    if (recibe.trim() === '') return envio.setError(`Escribe quién recibe a ${otra}.`);
    const datos = { horarios: [...marcados], recibe: recibe.trim() };
    void envio.enviar(
      async () => {
        try {
          return anotar(await proponerVisita(charla.id, datos));
        } catch (falla) {
          // Repetirla reemplazaría la que quizá ya quedó, y hasta la hora que la otra persona ya escogió: primero se mira.
          if (!pudoLlegar(falla)) throw falla;
          const quedo = await recargar();
          const nueva = quedo?.visita;
          if (!nueva || nueva.id === visita?.id || !mismosHorarios(nueva.horarios, datos.horarios)) throw falla;
          return quedo;
        }
      },
      { alExito: () => router.dismissTo(rutaCharla('arrendador', charla.id)) },
    );
  };

  return (
    <Formulario
      titulo=""
      respaldo={rutaCharla('arrendador', charla.id)}
      cabecera={() => (
        <CabeceraTitulo
          titulo={`¿Cuándo puede ir ${otra}?`}
          bajada={`Marca hasta ${MAXIMO_HORARIOS} horarios. ${nombre === otra ? otra : 'La otra persona'} escoge uno`}
          onVolver={volver}
        />
      )}
      accion={{ titulo: `Enviar a ${otra}`, tituloCargando: 'Enviando…', onPress: enviar }}
      enviando={envio.enviando}
      error={envio.error}
    >
      {visita?.estado === 'CONFIRMADA' && visita.escogido && alcanza(visita.escogido) ? (
        <Aviso
          tono="advertencia"
          mensaje={`Ya quedaron el ${cuandoEs(visita.escogido)}. Al enviar otros horarios, esa hora ya no vale.`}
        />
      ) : null}
      {porDias(ahora, puestos).map(({ dia, horarios }) => (
        <Grupo key={dia}>
          <Seccion>{diaCompleto(dia)}</Seccion>
          <HorariosParaMarcar
            dia={diaCompleto(dia)}
            horarios={horarios}
            marcados={marcados}
            ocupados={ocupadas}
            pasados={(h) => !alcanza(h)}
            onAlternar={alternar}
          />
        </Grupo>
      ))}
      {lleno ? <Aviso tono="advertencia" mensaje={`Son máximo ${MAXIMO_HORARIOS}. Quita uno para marcar otro.`} /> : null}
      {conOtro ? (
        <OtroHorario ahora={ahora} onAgregar={agregar} />
      ) : (
        <Enlace testID="poner-otro" titulo="Poner otro día u otra hora" onPress={() => setConOtro(true)} />
      )}
      <CampoTexto etiqueta="¿Quién recibe?" valor={recibe} onCambio={setRecibe} maxLength={LARGO_RECIBE} autoCapitalize="words" />
      <AvisoV6 dibujo="pin" titulo="La dirección le llega al confirmar" texto="Antes solo ve la zona. También ve quién recibe." />
    </Formulario>
  );
}
