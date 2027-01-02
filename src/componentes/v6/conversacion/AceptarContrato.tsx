import { useQueryClient } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { aceptarContrato, type ContratoPorAceptar, obtenerContratoPorAceptar } from '../../../api/conversaciones';
import { ErrorApi } from '../../../api/cliente';
import { esCodigo, mensajeDeErrorDescarga, mensajeDeErrorVinculacion } from '../../../api/errores';
import { clavesConversaciones } from '../../../consultas/clavesPortal';
import { useContratoPorAceptar } from '../../../consultas/contratoPortal';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { usePerfilInquilino, useRefrescarContratosInquilino } from '../../../consultas/inquilino';
import { useEnvio } from '../../../consultas/useEnvio';
import { borradorInicial } from '../../../contratos/esquemas';
import type { CharlaGuardada } from '../../../conversacion/charla';
import { empezarMensaje } from '../../../conversacion/memoria';
import { enFrase } from '../../../conversacion/textos';
import { useContratoSeleccionado } from '../../../inquilino/ContratoSeleccionado';
import { rutaCharla } from '../../../portal/rutas';
import { descargarYCompartir, ErrorDescarga } from '../../../utilidades/documentos';
import { Aviso } from '../../Aviso';
import { CampoTexto } from '../../CampoTexto';
import { Enlace } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraMomento, CabeceraTitulo } from '../Cabeceras';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { Folio } from '../nuevo-contrato/Folio';
import { PASO_NUEVO } from '../nuevo-contrato/pasos';
import { Casilla } from '../Opciones';
import { Grupo, Pantalla } from '../Pantalla';
import { Apoyo } from '../Textos';
import { ConCharla } from './ConCharla';

const PARA_CORREGIR = 'Leí el contrato y hay algo por corregir: ';

/** «Rodrigo te hizo el contrato»: se lee completo, se confirma con la cédula y se acepta. Nada de esto se guarda en el teléfono. */
export function AceptarContrato() {
  return (
    <ConCharla rol="inquilino" titulo="Tu contrato">
      {(charla, volver) => <Carga charla={charla} volver={volver} />}
    </ConCharla>
  );
}

interface Props {
  charla: CharlaGuardada<'inquilino'>;
  volver: () => void;
}

function Carga({ charla, volver }: Props) {
  const consulta = useContratoPorAceptar(charla.cabeza.id);
  useRefrescarAlEnfocar(consulta);
  const { data, error, isPending, refetch } = consulta;
  if (esCodigo(error, 'SIN_CONTRATO')) {
    return (
      <Pantalla
        testID="sin-contrato"
        cabecera={
          <CabeceraMomento
            tema="gris"
            dibujo="contrato"
            titulo="Ya no hay un contrato por aceptar"
            bajada="Puede que lo estén corrigiendo. Pregunta en la conversación."
          />
        }
        pie={<Boton titulo="Volver a la conversación" onPress={volver} />}
      />
    );
  }
  if (data) return <PorAceptar contrato={data} charla={charla} volver={volver} />;
  return (
    <Pantalla cabecera={<CabeceraTitulo titulo="Tu contrato" onVolver={volver} />}>
      {isPending ? (
        <Esqueleto filas={4} />
      ) : (
        <ErrorConReintento que="el contrato" error={error} onReintentar={() => void refetch()} />
      )}
    </Pantalla>
  );
}

/** Ya en su cuenta: el Inicio es el de ese arriendo y las pestañas son las de quien vive ahí. */
function useIrAMiArriendo() {
  const router = useRouter();
  const { seleccionar } = useContratoSeleccionado();
  const refrescarLista = useRefrescarContratosInquilino();
  return async (contratoId: string) => {
    seleccionar(contratoId);
    // Con la lista al día: si no, el Inicio diría por un momento que no hay contrato. Si falla, allá se vuelve a pedir.
    await refrescarLista().catch(() => undefined);
    router.dismissTo('/mi-panel' as Href);
  };
}

function PorAceptar({ contrato, charla: { cabeza }, volver }: Props & { contrato: ContratoPorAceptar }) {
  const cliente = useQueryClient();
  const router = useRouter();
  const perfil = usePerfilInquilino();
  const irAMiArriendo = useIrAMiArriendo();
  const envio = useEnvio('inquilino');
  const [cedula, setCedula] = useState('');
  const [errorCedula, setErrorCedula] = useState<string>();
  /** La versión que se abrió completa: si la corrigen, hay que leerla otra vez. */
  const [leida, setLeida] = useState<number | null>(null);
  const [deAcuerdo, setDeAcuerdo] = useState(false);
  const [abriendo, setAbriendo] = useState(false);
  const [errorPdf, setErrorPdf] = useState<string | null>(null);
  const [entrando, setEntrando] = useState(false);
  const enCurso = useRef(false);
  const { id, anuncio } = cabeza;
  const quien = enFrase(anuncio.arrienda, 'inquilino');
  const Quien = quien.charAt(0).toUpperCase() + quien.slice(1);
  const version = contrato.documento?.version;
  const yaLoLeyo = version !== undefined && leida === version;
  const ponerContrato = (nuevo: ContratoPorAceptar) => cliente.setQueryData(clavesConversaciones.contratoPorAceptar(id), nuevo);

  async function leerlo() {
    if (enCurso.current) return;
    enCurso.current = true;
    setAbriendo(true);
    setErrorPdf(null);
    try {
      // La dirección vence: se pide en el momento, y así se abre siempre la última versión.
      const ahora = await obtenerContratoPorAceptar(id);
      ponerContrato(ahora);
      if (!ahora.documento?.url_firmada) {
        setErrorPdf('El contrato se está preparando. Inténtalo de nuevo en un momento.');
        return;
      }
      await descargarYCompartir(ahora.documento.url_firmada, `contrato-v${ahora.documento.version}.pdf`, { titulo: 'Tu contrato' });
      if (leida !== ahora.documento.version) setDeAcuerdo(false);
      setLeida(ahora.documento.version);
      envio.setError(null);
    } catch (falla) {
      setErrorPdf(falla instanceof ErrorDescarga ? 'No pudimos abrir el contrato. Inténtalo de nuevo.' : mensajeDeErrorDescarga(falla));
      if (esCodigo(falla, 'SIN_CONTRATO')) void cliente.invalidateQueries({ queryKey: clavesConversaciones.contratoPorAceptar(id) });
    } finally {
      enCurso.current = false;
      setAbriendo(false);
    }
  }

  const entrar = async (contratoId: string) => {
    setEntrando(true);
    await irAMiArriendo(contratoId);
  };
  const aceptar = () => {
    const limpia = cedula.replace(/[\s.]/g, '');
    if (limpia.length < 5) {
      setErrorCedula('Escribe tu cédula, como sale en el contrato.');
      return;
    }
    void envio.enviar(() => aceptarContrato(id, limpia, version), {
      alExito: (aceptado) => {
        setCedula('');
        ponerContrato(aceptado);
        void entrar(aceptado.id);
      },
      atender: (falla) => {
        if (esCodigo(falla, 'CONTRATO_CAMBIO')) {
          setLeida(null);
          setDeAcuerdo(false);
          return false;
        }
        // Una cédula que no es y un código que no sirve responden igual: no se dice más.
        if (falla instanceof ErrorApi && falla.status === 404 && !esCodigo(falla, 'SIN_CONTRATO')) {
          setErrorCedula(mensajeDeErrorVinculacion(falla));
          return true;
        }
        return false;
      },
    });
  };

  if (contrato.aceptado_en !== null) {
    return (
      <Pantalla
        testID="contrato-aceptado"
        cabecera={<CabeceraMomento tema="menta" dibujo="llave" titulo="Ya tienes tu arriendo" bajada={`Aceptaste el contrato de ${anuncio.titulo}.`} />}
        pie={<Boton titulo="Ver mi inicio" tituloCargando="Abriendo…" cargando={entrando} onPress={() => void entrar(contrato.id)} />}
      />
    );
  }
  const puedeAceptar = yaLoLeyo && deAcuerdo;
  return (
    <Pantalla
      testID="aceptar-contrato"
      cabecera={
        <CabeceraMomento tema="ambarSuave" recta titulo={`${Quien} te hizo el contrato`} onVolver={volver}>
          <View style={estilos.papel}>
          <Folio
            paso={PASO_NUEVO.FECHAS}
            datos={{
              arrendador: anuncio.arrienda,
              unidad: anuncio.titulo,
              direccion: '',
              inquilino: perfil.data?.nombre ?? '',
              cedula: '',
              valores: {
                ...borradorInicial(contrato.fecha_inicio),
                plantilla: contrato.tipo_plantilla,
                canonCentavos: contrato.canon_centavos,
                depositoCentavos: contrato.deposito_centavos,
                diaPago: String(contrato.dia_pago),
                fechaFin: contrato.fecha_fin,
              },
            }}
          />
          </View>
        </CabeceraMomento>
      }
      pie={
        <>
          {envio.error ? <Aviso mensaje={envio.error} /> : null}
          <Boton
            testID="aceptar"
            titulo="Aceptar"
            tituloCargando="Aceptando…"
            cargando={envio.enviando || entrando}
            deshabilitado={!puedeAceptar}
            onPress={aceptar}
          />
          <Enlace
            titulo="Hay algo mal"
            deshabilitado={envio.enviando || entrando}
            onPress={() => {
              empezarMensaje('inquilino', id, PARA_CORREGIR);
              router.dismissTo(rutaCharla('inquilino', id));
            }}
          />
        </>
      }
    >
      <AvisoSinConexion hayDatos />
      <View style={estilos.leer}>
        <Boton
          testID="leerlo"
          variante="secundario"
          icono="ver"
          titulo={yaLoLeyo ? 'Leerlo otra vez' : 'Leerlo completo'}
          tituloCargando="Abriendo el contrato…"
          cargando={abriendo}
          onPress={() => void leerlo()}
        />
        {errorPdf ? <Aviso mensaje={errorPdf} /> : null}
        {yaLoLeyo ? null : <Apoyo>Ábrelo y léelo completo. Después lo puedes aceptar.</Apoyo>}
      </View>
      <Grupo>
        <CampoTexto
          etiqueta="Escribe tu cédula para confirmar que eres tú"
          placeholder="Sin puntos"
          valor={cedula}
          onCambio={(texto) => {
            setCedula(texto);
            setErrorCedula(undefined);
          }}
          error={errorCedula}
          ayuda="Debe ser la misma del contrato."
          autoCapitalize="characters"
          autoComplete="off"
          returnKeyType="done"
          editable={!envio.enviando}
        />
        <Casilla
          testID="de-acuerdo"
          titulo="Leí el contrato y estoy de acuerdo"
          valor={deAcuerdo}
          deshabilitado={!yaLoLeyo || envio.enviando}
          onCambiar={setDeAcuerdo}
        />
      </Grupo>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  leer: { gap: 10 },
  // La sombra del papel no pasa de la franja.
  papel: { overflow: 'hidden' },
});
