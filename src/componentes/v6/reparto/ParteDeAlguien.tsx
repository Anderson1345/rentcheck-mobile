// La parte de una persona, para quien arrienda: si ya la dio, si falta confirmarla o si algo no le cuadra.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import type { MedioPago } from '../../../api/pagos';
import { marcarParteNoRecibida, marcarParteRecibida, type Parte } from '../../../api/reparto';
import { useErrorVigente } from '../../../consultas/envioVigente';
import { useEnvio } from '../../../consultas/useEnvio';
import { textoMedio } from '../../../pagos/situacion';
import { mesYAnio } from '../../../panel/presentacion';
import { aspectoParte, cuentaDeParte, reclamoAbierto, textoPeso } from '../../../servicios/reparto';
import { textoServicio } from '../../../servicios/textos';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { Boton } from '../Boton';
import { CabeceraCifra, CabeceraTitulo } from '../Cabeceras';
import { EstadoVacio } from '../EstadoVacio';
import { GrupoCampos } from '../Formulario';
import { Dato } from '../Listas';
import { BarraOpciones } from '../Opciones';
import { Grupo, Pantalla } from '../Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../Textos';
import { acompanan, type ReciboCompartido } from './ConRecibo';
import { LoQueConto } from './LoQueConto';
import { nombreDeParte } from './ParaRepartir';
import { rutaCompartido } from './rutas';

export const MEDIOS_PARTE: { clave: MedioPago; etiqueta: string }[] = [
  { clave: 'EFECTIVO', etiqueta: 'Efectivo' },
  { clave: 'TRANSFERENCIA', etiqueta: 'Transferencia' },
  { clave: 'OTRO', etiqueta: 'Otro' },
];

export function ParteNoEsta({
  onVolver,
  yaRespondido = false,
}: {
  onVolver: () => void;
  yaRespondido?: boolean;
}) {
  return (
    <Pantalla cabecera={<CabeceraTitulo titulo="Su parte" onVolver={onVolver} />}>
      <EstadoVacio
        dibujo="factura"
        titulo={yaRespondido ? 'Ese reclamo ya tiene respuesta' : 'Esta parte ya no está'}
        detalle={yaRespondido ? 'Mira cómo quedó en el recibo.' : 'El reparto cambió. Mira cómo quedó.'}
        accion={{ titulo: 'Ver el recibo', onPress: onVolver }}
      />
    </Pantalla>
  );
}

export function ParteDeAlguien({
  recibo,
  onVolver,
}: {
  recibo: ReciboCompartido;
  onVolver: () => void;
}) {
  const { contratoId } = useLocalSearchParams<{ contratoId: string }>();
  const parte = recibo.reparto?.partes.find((p) => p.contrato_id === contratoId);
  return parte ? (
    <Detalle recibo={recibo} parte={parte} onVolver={onVolver} />
  ) : (
    <ParteNoEsta onVolver={onVolver} />
  );
}

function Detalle({
  recibo: { params, factura, reparto, contratos, refrescar },
  parte: p,
  onVolver,
}: {
  recibo: ReciboCompartido;
  parte: Parte;
  onVolver: () => void;
}) {
  const router = useRouter();
  const envio = useEnvio('arrendador');
  const error = useErrorVigente(envio, p.estado);
  /** Lo que se está enviando es que no llegó: solo ese botón dice que va. */
  const [digoNo, setDigoNo] = useState(false);
  const [medio, setMedio] = useState<MedioPago | null>(null);
  const nombre = nombreDeParte(p, contratos);
  const aspecto = aspectoParte(p, 'suyo');
  const cuenta = cuentaDeParte(p);
  const abierto = reclamoAbierto(p.reclamos);
  const viva = factura.anulada_en === null;
  const recibida = () => {
    setDigoNo(false);
    void envio.enviar(() => marcarParteRecibida(p.id, medio ?? undefined));
  };

  return (
    <Pantalla
      testID="parte-de-alguien"
      cabecera={
        <CabeceraCifra
          onVolver={onVolver}
          frase={`${nombre}, ${textoServicio(factura.servicio).con} de ${mesYAnio(factura.mes).toLowerCase()}`}
          cifra={centavosAPesosTexto(p.valor_centavos)}
          explicacion={[aspecto.texto, nombre === p.unidad ? null : p.unidad].filter(Boolean).join('. ')}
        />
      }
      pie={
        !viva ? undefined : (
          <>
            {error ? <Aviso mensaje={error} /> : null}
            {p.estado === 'EN_RECLAMO' && abierto ? (
              <Boton
                testID="responder-reclamo"
                titulo="Responder"
                onPress={() =>
                  router.push(
                    rutaCompartido(factura.id, 'reclamo', {
                      ...acompanan(params),
                      reclamoId: abierto.id,
                    }),
                  )
                }
              />
            ) : p.estado === 'DICE_QUE_DIO' ? (
              <>
                <Boton
                  testID="si-me-la-dio"
                  titulo="Sí, me la dio"
                  cargando={envio.enviando && !digoNo}
                  deshabilitado={envio.enviando && digoNo}
                  tituloCargando="Guardando…"
                  onPress={recibida}
                />
                <Boton
                  testID="no-me-llego"
                  variante="secundario"
                  titulo="No me ha llegado"
                  detalle={`Le avisamos a ${nombre}`}
                  cargando={envio.enviando && digoNo}
                  tituloCargando="Guardando…"
                  deshabilitado={envio.enviando && !digoNo}
                  onPress={() => {
                    setDigoNo(true);
                    void envio.enviar(() => marcarParteNoRecibida(p.id));
                  }}
                />
              </>
            ) : p.estado === 'POR_DAR' ? (
              <Boton
                testID="ya-me-la-dio"
                titulo="Ya me la dio"
                detalle={
                  p.diferencia_centavos === p.valor_centavos
                    ? undefined
                    : `Lo que faltaba: ${centavosAPesosTexto(p.diferencia_centavos)}`
                }
                cargando={envio.enviando}
                tituloCargando="Guardando…"
                onPress={recibida}
              />
            ) : null}
          </>
        )
      }
    >
      <Grupo>
        {reparto ? <Dato nombre="Su peso en el reparto" valor={textoPeso(reparto.metodo, p.peso)} /> : null}
        {p.valor_anterior_centavos !== null && p.valor_anterior_centavos !== p.valor_centavos ? (
          <Dato nombre="Antes del último cambio" valor={centavosAPesosTexto(p.valor_anterior_centavos)} />
        ) : null}
        {cuenta ? <Dato nombre="Lo que ha dado" valor={cuenta} /> : null}
        {p.dicha_en ? <Dato nombre="Dijo que la dio" valor={formatearFechaLarga(p.dicha_en)} /> : null}
        {p.recibida_en ? <Dato nombre="La recibiste" valor={formatearFechaLarga(p.recibida_en)} /> : null}
        {textoMedio(p.medio) ? <Dato nombre="Cómo" valor={textoMedio(p.medio)!} /> : null}
      </Grupo>
      {p.diferencia_centavos < 0 && p.estado === 'RECIBIDA' ? (
        <Cuerpo>Dio de más porque el reparto cambió. Arréglenlo entre ustedes: RentCheck no mueve plata.</Cuerpo>
      ) : null}
      {viva && p.estado === 'POR_DAR' ? (
        <GrupoCampos titulo="¿Cómo te la dio?" explicacion="Es opcional.">
          <BarraOpciones
            testID="medio-parte"
            rol="radio"
            accessibilityLabel="Cómo te la dio"
            opciones={MEDIOS_PARTE}
            activa={medio}
            onCambiar={setMedio}
          />
        </GrupoCampos>
      ) : null}
      {[...p.reclamos].reverse().map((r) => (
        <LoQueConto
          key={r.id}
          reclamo={r}
          titulo={`Lo que dijo ${nombre}`}
          quienResponde="tú"
          renovar={async () =>
            (await refrescar()).reparto?.partes
              .flatMap((x) => x.reclamos)
              .find((x) => x.id === r.id) ?? null}
        />
      ))}
      {p.estado === 'EN_RECLAMO' ? (
        <Grupo>
          <Seccion>Mientras respondes</Seccion>
          <Apoyo>Su parte queda en espera. No cuenta como dada ni como falta.</Apoyo>
        </Grupo>
      ) : null}
    </Pantalla>
  );
}
