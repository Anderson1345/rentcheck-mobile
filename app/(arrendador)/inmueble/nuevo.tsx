import { useRouter } from 'expo-router';
import { useState } from 'react';

import { detalleTecnico } from '@/api/errores';
import { FormularioInmueble } from '@/componentes/inmuebles/FormularioInmueble';
import { useCrearInmueble, useInmueblesEnMemoria } from '@/consultas/inmuebles';
import { armarCuerpoCrear } from '@/inmuebles/esquemas';

export default function NuevoInmueble() {
  const router = useRouter();
  // El último que agregó. Se toma al abrir: si la lista llega después, no cambia lo que se está escribiendo.
  const memoria = useInmueblesEnMemoria();
  const [deAntes] = useState(memoria);
  const otro = deAntes?.at(0);
  const crear = useCrearInmueble(deAntes);

  return (
    <FormularioInmueble
      modo="crear"
      deOtro={otro && { ciudad: otro.ciudad, estrato: otro.estrato }}
      onCrear={async (datos, foto, tipo) => {
        const resultado = await crear.mutateAsync({
          datos: armarCuerpoCrear(datos),
          foto: foto ?? undefined,
          tipo: tipo ?? undefined,
        });
        const { id } = resultado.inmueble;
        const detalle = resultado.fotoSubida ? null : detalleTecnico(resultado.errorFoto);
        // El inmueble ya existe aunque la foto haya fallado: se abre su detalle, que avisa cómo
        // reintentarla (Cambiar foto). replace: "atrás" vuelve a la lista, no al formulario.
        router.replace({
          pathname: '/inmueble/[id]',
          params: resultado.fotoSubida
            ? { id }
            : { id, foto: 'fallida', ...(detalle ? { detalle } : {}) },
        });
      }}
    />
  );
}
