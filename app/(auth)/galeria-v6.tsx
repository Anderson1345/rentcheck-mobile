// Galería de las piezas v6. Solo existe en desarrollo: en el APK la ruta lleva a la entrada.
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AntesYDespues } from '@/componentes/v6/AntesYDespues';
import { CuentaPorMeses } from '@/componentes/v6/CuentaPorMeses';
import { EscaleraDeCuotas } from '@/componentes/v6/EscaleraDeCuotas';
import { EsperaRespuesta } from '@/componentes/v6/EsperaRespuesta';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { HojaInferior } from '@/componentes/v6/HojaInferior';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { BotonDoble, Enlace, Pildora } from '@/componentes/v6/Acciones';
import { BarraInferior } from '@/componentes/v6/BarraInferior';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraCifra, CabeceraLugar, CabeceraMomento, CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Contador } from '@/componentes/v6/Contador';
import { DIBUJOS, type NombreDibujo } from '@/componentes/v6/dibujos';
import { Dibujo } from '@/componentes/v6/Dibujo';
import { DosVersiones } from '@/componentes/v6/DosVersiones';
import { Caras } from '@/componentes/v6/Caras';
import { CampoBuscar } from '@/componentes/v6/CampoBuscar';
import { type ClaseVentana, Fachada, LeyendaVentanas } from '@/componentes/v6/Escena';
import { EscenaMomento } from '@/componentes/v6/EscenaMomento';
import {
  AvisoV6,
  Celda,
  Cuadricula,
  Dato,
  Etiqueta,
  Fila,
  Pasos,
  PendientePrincipal,
} from '@/componentes/v6/Listas';
import { FacturaCortada } from '@/componentes/v6/FacturaCortada';
import { EntradaDeHistoria } from '@/componentes/v6/LineaHistoria';
import { Lugar } from '@/componentes/v6/Lugar';
import { BarraOpciones, Casilla, Interruptor, OpcionConCirculo } from '@/componentes/v6/Opciones';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { PESTANAS_V6_ARRENDADOR, PESTANAS_V6_INQUILINO } from '@/componentes/v6/pestanas';
import { PuertaAncha, Puertas } from '@/componentes/v6/Puertas';
import { RespuestaPuesta } from '@/componentes/v6/RespuestaPuesta';
import { Tira } from '@/componentes/v6/Tira';
import { VerMas } from '@/componentes/v6/VerMas';
import { Apoyo, Cuerpo, Seccion } from '@/componentes/v6/Textos';
import { tipografiaV6, v6 } from '@/tema';

export default function GaleriaV6() {
  if (!__DEV__) return <Redirect href="/" />;
  return <Piezas />;
}

const MESES: readonly { clave: string; nombre: string; clase: ClaseVentana }[] = [
  { clave: '08', nombre: 'agosto', clase: 'pago' },
  { clave: '09', nombre: 'septiembre', clase: 'debe' },
  { clave: '10', nombre: 'octubre', clase: 'revision' },
  { clave: '11', nombre: 'noviembre', clase: 'futuro' },
];
const GENTE: readonly { clave: string; nombre: string; estado?: string; clase: ClaseVentana }[] = [
  { clave: 'j', nombre: 'Julián', estado: 'Debe 3 meses', clase: 'debe' },
  { clave: 'a', nombre: 'Andrés', estado: 'Por revisar', clase: 'revision' },
  { clave: 'c', nombre: 'María Fernanda', estado: 'Al día', clase: 'pago' },
];

const CUOTAS = [
  { clave: '1', etiqueta: 'ene', descripcion: 'Cuota 1, enero', estado: 'PAGADO' },
  { clave: '2', etiqueta: 'feb', descripcion: 'Cuota 2, febrero', estado: 'VENCIDO' },
  { clave: '3', etiqueta: 'mar', descripcion: 'Cuota 3, marzo', estado: 'PENDIENTE' },
] as const;

function Piezas() {
  const router = useRouter();
  const [toques, setToques] = useState(0);
  const [corta, setCorta] = useState<'3' | '6' | 'anio'>('6');
  const [larga, setLarga] = useState<'cc' | 'ce' | 'pas'>('cc');
  const [tipo, setTipo] = useState<'casa' | 'local'>('casa');
  const [encendido, setEncendido] = useState(true);
  const [entiendo, setEntiendo] = useState(false);
  const [hoja, setHoja] = useState(false);
  const [personas, setPersonas] = useState(2);
  const [cargando, setCargando] = useState(false);
  const [arrendador, setArrendador] = useState('panel');
  const [inquilino, setInquilino] = useState('mi-panel');
  const [mes, setMes] = useState<'oct' | 'nov'>('oct');
  const [mascotas, setMascotas] = useState<'si' | 'no' | null>(null);
  const [buscado, setBuscado] = useState('');
  const tocar = () => setToques((n) => n + 1);

  return (
    <Pantalla
      cabecera={
        <CabeceraTitulo
          titulo="Galería v6"
          bajada={`Solo en desarrollo. Toques: ${toques}`}
          onVolver={() => router.back()}
          derecha={<Pildora titulo="Avisos" icono="campana" onPress={tocar} />}
        />
      }
    >
      <Grupo>
        <Seccion>Botones</Seccion>
        <Boton titulo="Aprobar el pago" detalle="Andrés recibe su recibo" onPress={tocar} />
        <Boton
          titulo="Probar la espera"
          tituloCargando="Aprobando…"
          variante="secundario"
          cargando={cargando}
          onPress={() => {
            setCargando(true);
            setTimeout(() => setCargando(false), 2000);
          }}
        />
        <Boton titulo="Terminar el contrato" variante="rojo" onPress={tocar} />
        <Boton titulo="No disponible" deshabilitado onPress={tocar} />
        <View style={estilos.fila}>
          <Boton titulo="No" compacto variante="secundario" style={estilos.mitad} onPress={tocar} />
          <Boton titulo="Sí" compacto style={estilos.mitad} onPress={tocar} />
        </View>
        <BotonDoble
          mitades={[
            { titulo: 'Llamar', icono: 'telefono', onPress: tocar },
            { titulo: 'Escribir', icono: 'whatsapp', onPress: tocar },
          ]}
        />
        <Enlace titulo="Un enlace para lo menos usado" onPress={tocar} />
      </Grupo>

      <Grupo>
        <Seccion>Escoger</Seccion>
        <BarraOpciones
          rol="radio"
          accessibilityLabel="Periodo"
          activa={corta}
          onCambiar={setCorta}
          opciones={[
            { clave: '3', etiqueta: '3 meses' },
            { clave: '6', etiqueta: '6 meses' },
            { clave: 'anio', etiqueta: 'Este año' },
          ]}
        />
        <BarraOpciones
          rol="radio"
          testID="largas"
          accessibilityLabel="Documento"
          activa={larga}
          onCambiar={setLarga}
          opciones={[
            { clave: 'cc', etiqueta: 'Cédula de ciudadanía' },
            { clave: 'ce', etiqueta: 'Cédula de extranjería' },
            { clave: 'pas', etiqueta: 'Pasaporte' },
          ]}
        />
        <OpcionConCirculo titulo="Casa" detalle="Completa" elegida={tipo === 'casa'} onElegir={() => setTipo('casa')} />
        <OpcionConCirculo titulo="Local" elegida={tipo === 'local'} onElegir={() => setTipo('local')} />
        <Interruptor titulo="Quitar las animaciones" valor={encendido} onCambiar={setEncendido} />
        <Casilla titulo="Entiendo que no se puede deshacer" valor={entiendo} onCambiar={setEntiendo} />
      </Grupo>

      <Grupo>
        <Seccion>Listas</Seccion>
        <PendientePrincipal
          titulo="Revisa el pago de Andrés"
          detalle="Pagó noviembre"
          imagen={<Lugar uri={null} dibujo="habitacion" tamano={118} />}
        >
          <Boton titulo="Revisar" onPress={tocar} />
        </PendientePrincipal>
        <Fila titulo="Casa de los abuelos en la vereda El Porvenir" detalle="Al día" tono="verde" dibujo="casa" onPress={tocar} />
        <Fila titulo="Arreglos" detalle="Hay 1 urgente" tono="rojo" dibujo="herramientas" valor="$185.000" onPress={tocar} />
        <Cuadricula>
          {[
            <Celda key="a" titulo="Goteras" dibujo="gota" onPress={tocar} />,
            <Celda key="b" titulo="Luz" detalle="Bombillos y cables" dibujo="bombillo" onPress={tocar} />,
          ]}
        </Cuadricula>
        <Dato nombre="Vence" valor="30 de noviembre" />
        <Etiqueta texto="Debe 3 meses" tono="rojo" sobreGris />
        <AvisoV6 dibujo="escudo" titulo="La ley te protege" texto="Son datos del contrato." />
        <AvisoV6 dibujo="alerta" tono="rojo" titulo="Tiene efecto legal" />
        <Pasos
          pasos={[
            { dibujo: 'sobre', cuando: 'Hoy', que: 'Se envía el aviso' },
            { dibujo: 'calendario', cuando: 'En un mes', que: 'Empieza a regir', apagado: true },
          ]}
        />
      </Grupo>

      <Grupo>
        <Seccion>Ventanas</Seccion>
        <LeyendaVentanas />
        <Fachada ventanas={MESES} onElegir={tocar} />
        <Fachada prefijo="persona" ventanas={GENTE} onElegir={tocar} />
      </Grupo>

      <Grupo>
        <Seccion>Lo primero</Seccion>
        <View style={estilos.sangre}>
          <EscenaMomento
            tema="ambar"
            escena="pago"
            raiz="Hola, Rodrigo"
            derecha={<Pildora titulo="Avisos" icono="campana" sobreColor onPress={tocar} />}
            titulo="3 pagos por revisar"
            bajada="De Andrés y Natalia"
          >
            <Boton titulo="Revisar" onPress={tocar} />
          </EscenaMomento>
        </View>
      </Grupo>

      <Grupo>
        <Seccion>Puertas</Seccion>
        <Puertas
          puertas={[
            { clave: 'cobrar', titulo: 'Cobrar', dibujo: 'calendario_x', dato: '4 personas', tono: 'rojo', onPress: tocar },
            { clave: 'arreglos', titulo: 'Arreglos', dibujo: 'herramientas', dato: '1 urgente', tono: 'rojo', onPress: tocar },
            { clave: 'libre', titulo: 'Apartaestudio', dibujo: 'letrero', dato: 'Libre', tono: 'azul', onPress: tocar },
          ]}
        />
        <Puertas
          porFila={3}
          puertas={[
            { clave: 'servicios', titulo: 'Servicios', dibujo: 'grifo', dato: 'Falta la luz', tono: 'rojo', onPress: tocar },
            { clave: 'contrato', titulo: 'Contrato', dibujo: 'contrato', onPress: tocar },
            { clave: 'historia', titulo: 'Historia', dibujo: 'cuaderno', onPress: tocar },
          ]}
        />
        <PuertaAncha titulo="Arriendo" valor="$1.300.000" dato="Por revisar" tono="azul" dibujo="billetes" onPress={tocar} />
      </Grupo>

      <Grupo>
        <Seccion>Caras</Seccion>
        <Caras
          caras={[
            { clave: '1', nombre: 'Julián Herrera', uri: null, dibujo: 'habitacion', onPress: tocar },
            { clave: '2', nombre: 'Diana Pineda', uri: null, dibujo: 'casa', onPress: tocar },
            { clave: '3', nombre: 'Camilo Torres', uri: null, dibujo: 'local', onPress: tocar },
          ]}
        />
      </Grupo>

      <Grupo>
        <Seccion>Respuestas puestas</Seccion>
        <View>
          <RespuestaPuesta pregunta="Es el pago de" respuesta={mes === 'oct' ? 'Octubre' : 'Noviembre'}>
            {(cerrar) => (
              <BarraOpciones
                rol="radio"
                testID="mes-puesto"
                accessibilityLabel="Es el pago de"
                activa={mes}
                onCambiar={(m) => {
                  setMes(m);
                  cerrar();
                }}
                opciones={[
                  { clave: 'oct', etiqueta: 'octubre' },
                  { clave: 'nov', etiqueta: 'noviembre' },
                ]}
              />
            )}
          </RespuestaPuesta>
          <RespuestaPuesta
            pregunta="¿Acepta mascotas?"
            respuesta={mascotas === null ? null : mascotas === 'si' ? 'Sí' : 'No'}
          >
            {(cerrar) => (
              <BarraOpciones
                rol="radio"
                testID="mascotas"
                accessibilityLabel="¿Acepta mascotas?"
                activa={mascotas}
                onCambiar={(m) => {
                  setMascotas(m);
                  cerrar();
                }}
                opciones={[
                  { clave: 'si', etiqueta: 'Sí' },
                  { clave: 'no', etiqueta: 'No' },
                ]}
              />
            )}
          </RespuestaPuesta>
        </View>
        <VerMas titulo="Ver cómo quedaría el último recibo">
          <Cuerpo>Lo que ayuda a decidir y no siempre hace falta.</Cuerpo>
        </VerMas>
      </Grupo>

      <Grupo>
        <Seccion>Buscar y lo que espera</Seccion>
        <CampoBuscar valor={buscado} onCambiar={setBuscado} indicacion="Busca o pregunta algo" />
        <Tira dibujo="factura" titulo="El recibo del agua" dato="Falta la parte de Diana" tono="azul" onPress={tocar} />
        <Tira
          fondo="azulSuave"
          dibujo="letrero"
          titulo="Lo que preguntan antes de arrendar"
          dato="Mascotas, administración"
          tono="azul"
          onPress={tocar}
        />
      </Grupo>

      <Grupo>
        <Seccion>Cabeceras</Seccion>
        <View style={estilos.sangre}>
          <CabeceraCifra frase="Te deben" cifra="$10.723.950" explicacion="6 personas están atrasadas" />
          <CabeceraMomento tema="ambar" titulo="3 cosas por hacer" bajada="Empieza por la primera" dibujo="llave" raiz="Hola, Rodrigo" />
          <CabeceraLugar tema="cielo" uri={null} dibujo="edificio" titulo="Edificio San Marcos" bajada="6 unidades" />
        </View>
      </Grupo>

      <Grupo>
        <Seccion>Dos versiones</Seccion>
        <DosVersiones
          papeles={[
            { quien: 'Tú dices', cuando: 'Hoy', texto: 'No he recibido esa plata.' },
            { quien: 'Andrés dice', cuando: 'Ayer', texto: 'La entregué en la portería.' },
          ]}
        />
      </Grupo>

      <Grupo>
        <Seccion>Factura cortada</Seccion>
        <FacturaCortada
          titulo="Agua"
          detalle="Noviembre"
          total="$210.000"
          tiras={[
            { clave: '1', nombre: 'Tú', peso: '2 personas', valor: '$84.000', propia: true },
            { clave: '2', nombre: 'Otra unidad', peso: '3 personas' },
          ]}
        />
        <Contador nombre="Apto 201" valor={personas} unidad="personas" minimo={1} onCambiar={setPersonas} />
      </Grupo>

      <Grupo>
        <Seccion>Acuerdos y propuestas</Seccion>
        <EscaleraDeCuotas cuotas={CUOTAS} />
        <CuentaPorMeses
          renglones={[
            { clave: '1', mes: 'Enero', cambio: 'En vez de $1.300.000', valor: '$1.000.000' },
            { clave: '2', mes: 'Febrero', cambio: 'Ya completo', valor: '$1.300.000' },
          ]}
        />
        <EsperaRespuesta
          dibujo="monedas"
          mio
          otra="Diana"
          que="Pagar $90.000 del arreglo"
          onRetirar={tocar}
        />
        <AntesYDespues
          zona="Cocina"
          antes={{ id: 'a', url: null, fecha: '1 de junio de 2026' }}
          despues={null}
          onRenovar={tocar}
        />
      </Grupo>

      <Grupo>
        <Seccion>Historia y cierre</Seccion>
        <EntradaDeHistoria dibujo="recibo" cuando="3 de noviembre" titulo="Pagó noviembre" detalle="$1.250.000" onPress={tocar} />
        <EntradaDeHistoria dibujo="contrato" cuando="1 de enero" titulo="Empezó el arriendo" ultima />
      </Grupo>

      <Grupo>
        <Seccion>Sin datos y cargando</Seccion>
        <AvisoSinConexion hayDatos />
        <EstadoVacio titulo="Aún no hay avisos" detalle="Aquí aparecen los pagos y los arreglos." />
        <Esqueleto filas={2} />
      </Grupo>

      <Grupo>
        <Seccion>Textos</Seccion>
        <Cuerpo>Cuerpo de 18 para leer con calma.</Cuerpo>
        <Apoyo>Apoyo de 16 para lo secundario.</Apoyo>
        <Boton titulo="Abrir una hoja" variante="secundario" onPress={() => setHoja(true)} />
        <HojaInferior visible={hoja} onCerrar={() => setHoja(false)} accessibilityLabel="Hoja de ejemplo">
          <Grupo>
            <Seccion>Hoja de ejemplo</Seccion>
            <Boton titulo="Cerrar" onPress={() => setHoja(false)} />
          </Grupo>
        </HojaInferior>
      </Grupo>

      <Grupo>
        <Seccion>Dibujos</Seccion>
        <View style={estilos.dibujos}>
          {(Object.keys(DIBUJOS) as NombreDibujo[]).map((nombre) => (
            <View key={nombre} style={estilos.muestra}>
              <Dibujo nombre={nombre} />
              <Text style={estilos.nombre}>{nombre}</Text>
            </View>
          ))}
        </View>
      </Grupo>

      <Grupo>
        <Seccion>Barra inferior</Seccion>
        <View style={estilos.sangre}>
          <BarraInferior
            pestanas={PESTANAS_V6_ARRENDADOR}
            activa={arrendador}
            onSeleccionar={setArrendador}
            insignias={{ 'pagos-arrendador': 12 }}
          />
          <BarraInferior pestanas={PESTANAS_V6_INQUILINO} activa={inquilino} onSeleccionar={setInquilino} />
        </View>
      </Grupo>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', gap: 10 },
  mitad: { flex: 1 },
  sangre: { marginHorizontal: -v6.medidas.margen, gap: 16 },
  dibujos: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  muestra: { width: '33.33%', alignItems: 'center' },
  nombre: { ...tipografiaV6.chica, color: v6.colores.apoyo },
});
