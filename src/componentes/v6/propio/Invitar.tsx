// Invitar a quien arrienda: se escoge qué ve, se crea y se abre compartir. La dirección se muestra una sola vez y vive
// solo aquí, en memoria: nunca en rutas, disco ni logs. Lo que se marque desde el enlace no dice quién fue.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Share } from 'react-native';

import {
  anularInvitacion,
  type InvitacionCreada,
  invitar,
  type MiArriendo,
} from '../../../api/miArriendo';
import { esCodigo } from '../../../api/errores';
import { useEnvio } from '../../../consultas/useEnvio';
import {
  comoVaLaInvitacion,
  invitacionAbierta,
  mensajeDeInvitacion,
  quienArrienda,
} from '../../../miArriendo/textos';
import { plural } from '../../../panel/presentacion';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { confirmarAccion } from '../../contratos/AccionesContrato';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { Burbuja } from '../Burbuja';
import { CabeceraTitulo } from '../Cabeceras';
import { AvisoV6, Fila } from '../Listas';
import { Interruptor } from '../Opciones';
import { Grupo, Pantalla } from '../Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../Textos';
import { rutaPropia } from './rutas';

export function Invitar({ arriendo: a }: { arriendo: MiArriendo }) {
  const router = useRouter();
  const volver = useVolver(rutaPropia(a.id));
  const envio = useEnvio('inquilino');
  const [creada, setCreada] = useState<InvitacionCreada | null>(null);
  const [conFotos, setConFotos] = useState(false);
  const [conDanos, setConDanos] = useState(false);
  const [sinCompartir, setSinCompartir] = useState(false);
  const quien = quienArrienda(a.nombre_arrendador);
  const actual = a.invitacion;
  const pagos = a.pagos.filter((p) => !p.anulado_en).length;

  async function compartir(invitacion: InvitacionCreada) {
    setSinCompartir(false);
    try {
      await Share.share({ message: mensajeDeInvitacion(a.nombre_arrendador, invitacion.url) });
    } catch {
      setSinCompartir(true);
    }
  }

  const crear = () =>
    void envio.enviar(() => invitar(a.id, { con_fotos: conFotos, con_danos: conDanos }), {
      alExito: (invitacion) => {
        setCreada(invitacion);
        void compartir(invitacion);
      },
    });

  const anular = (invitacionId: string) =>
    confirmarAccion(
      '¿Anular la invitación?',
      'El enlace deja de abrir de una vez. Después puedes crear otra.',
      'Anularla',
      () =>
        void envio.enviar(() => anularInvitacion(a.id, invitacionId), {
          alExito: () => setCreada(null),
        }),
    );

  const cabecera = (titulo: string, bajada?: string) => (
    <CabeceraTitulo titulo={titulo} bajada={bajada} onVolver={volver} />
  );

  if (creada) {
    return (
      <Pantalla
        testID="invitacion-lista"
        cabecera={cabecera(
          'La invitación está lista',
          `Abre hasta el ${formatearFechaLarga(creada.vence_en)}`,
        )}
        pie={
          <Boton
            testID="compartir-invitacion"
            icono="compartir"
            titulo={`Enviar a ${quien}`}
            onPress={() => void compartir(creada)}
          />
        }
      >
        {sinCompartir ? <Aviso mensaje="No pudimos abrir el menú para compartir." /> : null}
        <AvisoV6
          dibujo="candado"
          titulo="Envíala ahora"
          texto="El enlace se ve una sola vez. Al salir de aquí ya no se puede ver: tendrías que crear otra."
        />
        <Enlace titulo="Anularla" testID="anular-invitacion" onPress={() => anular(creada.id)} />
        {envio.error ? <Aviso mensaje={envio.error} /> : null}
      </Pantalla>
    );
  }

  if (actual?.estado === 'TOMADA' || invitacionAbierta(actual)) {
    const como = comoVaLaInvitacion(actual!);
    return (
      <Pantalla
        testID="invitacion-actual"
        cabecera={cabecera(`Invitaste a ${quien}`)}
        pie={
          actual!.estado === 'TOMADA' ? (
            <Boton
              titulo="Ver quién es"
              onPress={() => router.push(rutaPropia(a.id, 'quien-arrienda'))}
            />
          ) : undefined
        }
      >
        <Fila dibujo="sobre" titulo={como.titulo} detalle={como.detalle} />
        <QueVe pagos={pagos} fotos={actual!.con_fotos} danos={actual!.con_danos} />
        <Apoyo>
          El enlace se mostró una sola vez. Si se perdió, anula esta invitación y crea otra.
        </Apoyo>
        {envio.error ? <Aviso mensaje={envio.error} /> : null}
        <Enlace
          testID="anular-invitacion"
          titulo={envio.enviando ? 'Anulando…' : 'Anular la invitación'}
          deshabilitado={envio.enviando}
          onPress={() => anular(actual!.id)}
        />
      </Pantalla>
    );
  }

  // Otra se creó mientras tanto, o el intento anterior sí llegó: su dirección ya no se puede ver.
  const yaHay = esCodigo(envio.falla, 'YA_HAY_INVITACION');
  return (
    <Pantalla
      testID="invitar"
      cabecera={cabecera(
        `Invita a ${quien}`,
        'Escoge si solo mira o si lleva el arriendo en RentCheck',
      )}
      pie={
        <>
          {envio.error ? <Aviso mensaje={envio.error} /> : null}
          <Boton
            testID="crear-invitacion"
            icono="compartir"
            titulo="Crear y enviar"
            cargando={envio.enviando}
            tituloCargando="Creándola…"
            deshabilitado={yaHay}
            onPress={crear}
          />
        </>
      }
    >
      {actual ? <Fila dibujo="sobre" {...comoVaLaInvitacion(actual)} /> : null}
      <Grupo>
        <Seccion>Este mensaje le va a llegar</Seccion>
        <Burbuja>
          <Cuerpo>{mensajeDeInvitacion(a.nombre_arrendador, '(aquí va el enlace)')}</Cuerpo>
        </Burbuja>
      </Grupo>
      <Grupo>
        <Seccion>Quien lo abra ve</Seccion>
        <Fila
          dibujo="billetes"
          titulo={pagos === 0 ? 'Tus pagos' : `${pagos} ${plural(pagos, 'pago', 'pagos')}`}
          detalle="Siempre. Sin las fotos ni las notas de cada uno"
        />
        <Interruptor
          testID="con-fotos"
          titulo="Fotos del lugar"
          detalle="Cómo lo recibiste"
          valor={conFotos}
          onCambiar={setConFotos}
        />
        <Interruptor
          testID="con-danos"
          titulo="Arreglos"
          detalle="Lo que se dañó y cuándo avisaste"
          valor={conDanos}
          onCambiar={setConDanos}
        />
      </Grupo>
      <AvisoV6
        dibujo="candado"
        titulo="Quien tenga el enlace puede abrirlo"
        texto="También ve tu nombre y el del lugar. Sirve 14 días y lo puedes anular cuando quieras."
      />
    </Pantalla>
  );
}

function QueVe({ pagos, fotos, danos }: { pagos: number; fotos: boolean; danos: boolean }) {
  return (
    <Grupo>
      <Seccion>Lo que puede ver</Seccion>
      <Cuerpo>
        {[
          pagos === 0 ? 'Los pagos que anotes' : `${pagos} ${plural(pagos, 'pago', 'pagos')}`,
          fotos ? 'las fotos del lugar' : null,
          danos ? 'los arreglos' : null,
        ]
          .filter(Boolean)
          .join(', ')}
      </Cuerpo>
    </Grupo>
  );
}
