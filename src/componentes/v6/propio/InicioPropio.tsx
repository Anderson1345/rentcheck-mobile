// El inicio de «Mi arriendo»: el mes que toca y anotar que pagó. Es de quien vive ahí y nadie más lo ve; un mes sin
// anotar no dice que se deba. Sirve en la pestaña Inicio y como pantalla propia, desde Cuenta.
import { type Href, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';

import {
  type MiArriendo,
  type MiArriendoResumen,
  rutaMiArriendoPdf,
  terminarMiArriendo,
} from '../../../api/miArriendo';
import { useEnvio } from '../../../consultas/useEnvio';
import type { PendienteInquilino } from '../../../inquilino/pendientes';
import { usePendientesDelPortal } from '../../../inquilino/useDelPortal';
import {
  comoVaLaInvitacion,
  mesQueToca,
  quienArrienda,
  TEXTO_VENTANA_PROPIA,
  ventanasPropias,
} from '../../../miArriendo/textos';
import { plural } from '../../../panel/presentacion';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { hoyBogota } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { CampanaAlertas } from '../alertas/CampanaAlertas';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraMomento } from '../Cabeceras';
import { PieDecision } from '../contratos/PieDecision';
import { DescargarPdf } from '../DescargarPdf';
import { FranjaDeVentanas } from '../Escena';
import { EscenaMomento } from '../EscenaMomento';
import { HojaInferior } from '../HojaInferior';
import { Fila } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { Puertas } from '../Puertas';
import { Apoyo, Cuerpo, Monto, Seccion } from '../Textos';
import { Tira } from '../Tira';
import { QuienLoVe } from './ConPropio';
import { rutaPropia } from './rutas';

const A_LA_VISTA = 6;

export function InicioPropio({
  arriendo: a,
  saludo,
  varios = false,
  arriba,
  refrescando,
  onRefrescar,
}: {
  arriendo: MiArriendo;
  /** En la pestaña Inicio. Sin él, es una pantalla con «Volver». */
  saludo?: string;
  varios?: boolean;
  /** Un aviso de la cuenta que va primero. */
  arriba?: ReactNode;
  refrescando?: boolean;
  onRefrescar?: () => void;
}) {
  const router = useRouter();
  const volver = useVolver('/mi-panel');
  // En cada pintada: la pestaña queda abierta de un día para otro.
  const hoy = hoyBogota();
  const [terminando, setTerminando] = useState(false);
  const cerrado = a.estado !== 'ACTIVO';
  const mes = a.meses.find((m) => m.mes === hoy.slice(0, 7));
  const toca = mesQueToca(mes, a.dia_pago, hoy);
  const ventanas = ventanasPropias(a.meses).slice(-A_LA_VISTA);
  const anotados = a.meses.filter((m) => m.estado === 'ANOTADO').length;
  const invitacion = a.invitacion;
  // Lo que espera su respuesta va primero, igual que con contrato, y el mes pasa a una franja con la misma acción.
  const tomada = !cerrado && invitacion?.estado === 'TOMADA';
  // La visita de hoy o un contrato por aceptar, solo en la pestaña Inicio.
  const delPortal = usePendientesDelPortal(saludo !== undefined);
  const barra = {
    raiz: saludo,
    onVolver: saludo === undefined ? volver : undefined,
    derecha: saludo === undefined ? undefined : <CampanaAlertas rol="inquilino" />,
  };
  const espera: (Pick<PendienteInquilino, 'clave' | 'dibujo' | 'titulo' | 'detalle' | 'escena'> & { onPress: () => void })[] = [
    ...(tomada
      ? [
          {
            clave: 'invitacion-tomada',
            dibujo: 'sobre' as const,
            titulo: 'Alguien tomó tu invitación',
            detalle: 'Di si es quien te arrienda',
            escena: {
              escena: 'decidir' as const,
              titulo: 'Alguien tomó tu invitación',
              bajada: 'Di si es quien te arrienda',
              boton: 'Mirarlo',
            },
            onPress: () => router.push(rutaPropia(a.id, 'quien-arrienda')),
          },
        ]
      : []),
    ...delPortal.map((p) => ({ ...p, onPress: () => router.push(p.ruta) })),
  ];
  const primero = espera.at(0);
  const ir = (pantalla: Parameters<typeof rutaPropia>[1], params?: Record<string, string>) => () =>
    router.push(rutaPropia(a.id, pantalla, params));
  const anotar = ir('pago', toca.anotado ? {} : { mes: mes?.mes ?? hoy.slice(0, 7) });
  return (
    <Pantalla
      testID="inicio-propio"
      enPestana={saludo !== undefined}
      refrescando={refrescando}
      onRefrescar={onRefrescar}
      cabecera={
        primero ? (
          <EscenaMomento
            {...barra}
            tema="azulSuave"
            escena={primero.escena.escena}
            titulo={primero.escena.titulo}
            bajada={primero.escena.bajada}
          >
            <Boton testID={primero.clave} titulo={primero.escena.boton} onPress={primero.onPress} />
          </EscenaMomento>
        ) : (
          <CabeceraMomento
            {...barra}
            tema={cerrado ? 'gris' : 'ambar'}
            titulo={cerrado ? a.lugar : undefined}
            bajada={
              a.estado === 'PASO_A_CONTRATO'
                ? 'Ya es un contrato. Esto queda para mirar'
                : cerrado
                  ? 'Lo dejaste de llevar. Queda para mirar'
                  : undefined
            }
            dibujo={cerrado ? 'cuaderno' : undefined}
          >
            {cerrado ? null : (
              <>
                <Cuerpo>{toca.frase}</Cuerpo>
                <Monto>{centavosAPesosTexto(a.valor_centavos)}</Monto>
                <Cuerpo>{toca.explicacion}</Cuerpo>
                <Boton
                  testID="anotar-que-pague"
                  titulo={toca.anotado ? 'Anotar otro pago' : 'Anotar que pagué'}
                  onPress={anotar}
                />
              </>
            )}
          </CabeceraMomento>
        )
      }
    >
      <AvisoSinConexion hayDatos />
      {arriba}
      <QuienLoVe arriendo={a} />
      {varios ? (
        <Fila
          testID="cambiar-arriendo"
          dibujo="casa"
          titulo={a.lugar}
          detalle="Cambiar a otro"
          onPress={() => router.push('/mis-arriendos' as Href)}
        />
      ) : null}
      {espera.slice(1).map((p) => (
        <Tira
          key={p.clave}
          testID={p.clave}
          fondo="azulSuave"
          dibujo={p.dibujo}
          titulo={p.titulo}
          dato={p.detalle}
          tono="azul"
          onPress={p.onPress}
        />
      ))}
      {primero && !cerrado ? (
        <Tira
          testID="fila-del-mes"
          dibujo="calendario"
          titulo={toca.frase}
          dato={toca.anotado ? 'Anotar otro pago' : 'Anotar que pagué'}
          onPress={anotar}
        />
      ) : null}
      {a.contrato_id ? (
        <Boton
          testID="ver-contrato"
          titulo="Ver tu contrato"
          onPress={() =>
            router.push({ pathname: '/mi-contrato/[id]', params: { id: a.contrato_id ?? '' } })
          }
        />
      ) : null}
      <Grupo testID="tus-pagos">
        <Seccion>Tus pagos</Seccion>
        <FranjaDeVentanas
          ventanas={ventanas.map((v) => ({
            clave: v.clave,
            clase: v.clase,
            etiqueta: `${v.nombre}: ${TEXTO_VENTANA_PROPIA[v.clase].toLowerCase()}`,
          }))}
        />
        <Apoyo>
          {anotados === 0
            ? 'Todavía no has anotado ninguno.'
            : `${anotados} ${plural(anotados, 'mes anotado', 'meses anotados')} por ti.`}
        </Apoyo>
        <Enlace alInicio testID="ver-meses" titulo="Ver mes por mes" onPress={ir('pagos')} />
      </Grupo>
      <Puertas
        testID="puertas-propias"
        porFila={3}
        puertas={[
          { clave: 'fotos', dibujo: 'camara', titulo: 'Fotos', onPress: ir('fotos') },
          { clave: 'danos', dibujo: 'herramientas', titulo: 'Arreglos', onPress: ir('danos') },
          !cerrado && {
            clave: 'invitar',
            dibujo: 'sobre',
            titulo: 'Invitar',
            dato:
              invitacion && invitacion.estado === 'ABIERTA'
                ? comoVaLaInvitacion(invitacion).titulo
                : undefined,
            accessibilityLabel: `Invitar a ${quienArrienda(a.nombre_arrendador)}`,
            onPress: ir('invitar'),
          },
        ]}
      />
      <Grupo>
        <DescargarPdf
          variante="enlace"
          testID="propio-pdf"
          titulo="Descargar todo en PDF"
          ruta={rutaMiArriendoPdf(a.id)}
          archivo="mi-arriendo.pdf"
        />
        {cerrado ? null : (
          <>
            <Enlace testID="corregir-propio" titulo="Corregir los datos" onPress={ir('editar')} />
            <Enlace
              testID="terminar-propio"
              titulo="Dejar de llevarlo"
              onPress={() => setTerminando(true)}
            />
          </>
        )}
      </Grupo>
      <Terminar arriendo={a} visible={terminando} onCerrar={() => setTerminando(false)} />
    </Pantalla>
  );
}

function Terminar({
  arriendo,
  visible,
  onCerrar,
}: {
  arriendo: Pick<MiArriendoResumen, 'id'>;
  visible: boolean;
  onCerrar: () => void;
}) {
  const envio = useEnvio('inquilino');
  const [entiendo, setEntiendo] = useState(false);
  return (
    <HojaInferior
      visible={visible}
      onCerrar={() => {
        if (!envio.enviando) onCerrar();
      }}
      accessibilityLabel="Dejar de llevarlo"
      testID="hoja-terminar"
    >
      <Grupo>
        <Seccion>¿Dejar de llevarlo?</Seccion>
        <Cuerpo>
          Lo que anotaste queda guardado para mirarlo, pero ya no puedes agregar nada. Si hay una
          invitación abierta, deja de servir. No se puede deshacer.
        </Cuerpo>
        {envio.error ? <Aviso mensaje={envio.error} /> : null}
        <PieDecision
          marcada={entiendo}
          onMarcar={setEntiendo}
          titulo="Dejar de llevarlo"
          variante="rojo"
          enviando={envio.enviando}
          onConfirmar={() =>
            void envio.enviar(() => terminarMiArriendo(arriendo.id), { alExito: onCerrar })
          }
        />
        <Boton
          variante="secundario"
          titulo="Seguir llevándolo"
          deshabilitado={envio.enviando}
          onPress={onCerrar}
        />
      </Grupo>
    </HojaInferior>
  );
}
