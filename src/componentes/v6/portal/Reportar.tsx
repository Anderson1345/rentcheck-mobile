import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { esCodigo } from '../../../api/errores';
import { bloquearDesdeAnuncio, desbloquearDesdeAnuncio, type MotivoReporte, reportarAnuncio } from '../../../api/portal';
import { useAnuncio } from '../../../consultas/portal';
import { useEnvio } from '../../../consultas/useEnvio';
import { codigoDeAnuncio } from '../../../portal/anuncio';
import { aQuien, quienSeEntera } from '../../../portal/cuidado';
import { caminoAnuncio, rutaAnuncio } from '../../../portal/rutas';
import { useAlVolverConCuenta, usePedirCuenta } from '../../../portal/seguir';
import { MOTIVOS_DE_REPORTE } from '../../../portal/textos';
import { useSesion } from '../../../sesion/SesionProvider';
import { Aviso } from '../../Aviso';
import { CampoTexto } from '../../CampoTexto';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraMomento, CabeceraTitulo } from '../Cabeceras';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { HojaInferior } from '../HojaInferior';
import { AvisoV6 } from '../Listas';
import { OpcionConCirculo } from '../Opciones';
import { Pantalla } from '../Pantalla';
import { ConfirmarBloqueo } from './ConfirmarBloqueo';
import { NoSeVe, porQueNoSeVe } from './NoSeVe';
import { SoloQuienBusca } from './SoloQuienBusca';

/** Lo que recibe el servidor. */
const LARGO_MAXIMO = 500;
const LO_REVISA = 'Lo revisa una persona. Un solo reporte no borra un anuncio.';

interface Reporte {
  motivo: MotivoReporte;
  texto: string;
}

/**
 * Reportar un anuncio, desde el anuncio o desde el chat. Se llena sin cuenta y la pide al enviar. Uno que ya no se ve también
 * se puede reportar: quien pidió plata pudo quitarlo después.
 */
export function Reportar() {
  const codigo = codigoDeAnuncio(useLocalSearchParams<{ codigo?: string }>().codigo) ?? '';
  const { estado } = useSesion();
  const volver = useVolver(rutaAnuncio(codigo));
  const pedirCuenta = usePedirCuenta();
  const { data: anuncio, error, isPending, refetch } = useAnuncio(codigo || null).consulta;
  const [motivo, setMotivo] = useState<MotivoReporte | null>(null);
  const [texto, setTexto] = useState('');
  const [listo, setListo] = useState<'enviado' | 'revisado' | null>(null);
  const [bloqueada, setBloqueada] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const envio = useEnvio('inquilino');
  const bloqueo = useEnvio('inquilino');

  const reportar = (reporte: Reporte) =>
    void envio.enviar(() => reportarAnuncio(codigo, { motivo: reporte.motivo, texto: reporte.texto.trim() || null }), {
      alExito: () => setListo('enviado'),
      atender: (falla) => {
        if (!esCodigo(falla, 'REPORTE_YA_REVISADO')) return false;
        setListo('revisado');
        return true;
      },
    });
  const ruta = caminoAnuncio(codigo, 'reportar');
  useAlVolverConCuenta('reportar', ruta, (datos) => {
    const reporte = datos as Reporte;
    setMotivo(reporte.motivo);
    setTexto(reporte.texto);
    reportar(reporte);
  });
  const enviar = () => {
    if (motivo === null) return envio.setError('Escoge qué pasó.');
    if (estado === 'inquilino') return reportar({ motivo, texto });
    return pedirCuenta({ para: 'reportar', ruta, quien: anuncio?.arrienda, datos: { motivo, texto } satisfies Reporte });
  };
  const dejar = (bloquear: boolean) =>
    void bloqueo.enviar(() => (bloquear ? bloquearDesdeAnuncio : desbloquearDesdeAnuncio)(codigo), {
      alExito: () => {
        setBloqueada(bloquear);
        setConfirmando(false);
      },
    });

  if (codigo === '') return <NoSeVe porque="sin-codigo" />;
  // Se sabe que no se ve: igual se puede reportar, sin el nombre.
  const noSeVe = porQueNoSeVe(codigo, error) !== null;
  if (anuncio === undefined && !noSeVe) {
    return (
      <Pantalla testID="reportar" cabecera={<CabeceraTitulo titulo="¿Qué pasó?" onVolver={volver} />}>
        {isPending ? (
          <Esqueleto filas={5} />
        ) : (
          <ErrorConReintento que="el anuncio" error={error} onReintentar={() => void refetch()} />
        )}
      </Pantalla>
    );
  }
  if (estado === 'arrendador') return <SoloQuienBusca />;

  const quien = aQuien(anuncio?.arrienda);
  const abrirBloqueo = () => {
    bloqueo.setError(null);
    setConfirmando(true);
  };
  const hoja = (
    <HojaInferior
      visible={confirmando}
      onCerrar={() => {
        if (!bloqueo.enviando) setConfirmando(false);
      }}
      accessibilityLabel={`Bloquear a ${quien}`}
      testID="hoja-bloquear"
    >
      <ConfirmarBloqueo
        rol="inquilino"
        nombre={quien}
        conversaron={Boolean(anuncio?.contigo?.conversacion_id)}
        enviando={bloqueo.enviando}
        error={bloqueo.error}
        onBloquear={() => dejar(true)}
        onCancelar={() => setConfirmando(false)}
      />
    </HojaInferior>
  );

  if (bloqueada) {
    return (
      <Pantalla
        testID="bloqueada"
        cabecera={
          <CabeceraMomento
            tema="gris"
            dibujo="candado"
            titulo={`Bloqueaste a ${quien}`}
            bajada="Ya no se pueden escribir. No le avisamos"
            onVolver={volver}
          />
        }
        pie={
          <>
            {bloqueo.error ? <Aviso mensaje={bloqueo.error} /> : null}
            <Boton titulo="Listo" onPress={volver} />
            <Enlace
              testID="quitar-bloqueo"
              titulo={bloqueo.enviando ? 'Un momento…' : 'Quitar el bloqueo'}
              deshabilitado={bloqueo.enviando}
              onPress={() => dejar(false)}
            />
          </>
        }
      >
        {listo ? <AvisoV6 dibujo="bandera" titulo="Tu reporte quedó" texto={LO_REVISA} /> : null}
      </Pantalla>
    );
  }
  if (listo) {
    return (
      <Pantalla
        testID={`reporte-${listo}`}
        cabecera={
          <CabeceraMomento
            tema={listo === 'enviado' ? 'menta' : 'gris'}
            dibujo="bandera"
            titulo={listo === 'enviado' ? 'Recibimos tu reporte' : 'Ya revisamos tu reporte'}
            bajada={listo === 'enviado' ? LO_REVISA : 'De este anuncio no puedes enviar otro'}
            onVolver={volver}
          />
        }
        pie={
          <>
            <Boton titulo="Listo" onPress={volver} />
            <Boton testID="bloquear-despues" variante="secundario" titulo={`Bloquear a ${quien}`} onPress={abrirBloqueo} />
          </>
        }
      >
        {motivo === 'PIDE_PLATA_ANTES' ? (
          <AvisoV6 dibujo="billetes" titulo="No pagues antes de ver el lugar y firmar" />
        ) : null}
        {hoja}
      </Pantalla>
    );
  }
  return (
    <Pantalla
      testID="reportar"
      cabecera={<CabeceraTitulo titulo="¿Qué pasó?" bajada={quienSeEntera(motivo)} onVolver={volver} />}
      pie={
        <>
          {envio.error ? <Aviso mensaje={envio.error} /> : null}
          <Boton
            testID="enviar-reporte"
            variante="rojo"
            titulo="Enviar el reporte"
            tituloCargando="Enviando…"
            cargando={envio.enviando}
            onPress={enviar}
          />
          {/* Sin cuenta nadie le puede escribir: no hay qué bloquear. */}
          {estado === 'inquilino' ? (
            <Boton
              testID="solo-bloquear"
              variante="secundario"
              titulo="Solo bloquear"
              deshabilitado={envio.enviando}
              onPress={abrirBloqueo}
            />
          ) : null}
        </>
      }
    >
      <AvisoSinConexion hayDatos />
      <View accessibilityRole="radiogroup" accessibilityLabel="¿Qué pasó?">
        {MOTIVOS_DE_REPORTE.map(({ clave, etiqueta }) => (
          <OpcionConCirculo
            key={clave}
            testID={`motivo-${clave}`}
            titulo={etiqueta}
            elegida={clave === motivo}
            onElegir={() => {
              envio.setError(null);
              setMotivo(clave);
            }}
          />
        ))}
      </View>
      <CampoTexto
        etiqueta="Cuéntanos más (opcional)"
        valor={texto}
        onCambio={setTexto}
        multiline
        maxLength={LARGO_MAXIMO}
        autoCapitalize="sentences"
        editable={!envio.enviando}
      />
      <AvisoV6 dibujo="candado" texto={LO_REVISA} />
      {hoja}
    </Pantalla>
  );
}
