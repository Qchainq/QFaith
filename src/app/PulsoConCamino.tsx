// «¿Cómo está tu corazón hoy?», con lo que tiene que saber el camino.
//
// El Pulso no conoce el camino, que va encima de él: quien los une es la navegación. Al llegar al
// final de lo que se preparó, en el camino de hoy ya constan esa lectura y esa oración.
import { useAhora } from '@modules/agenda/hooks/useAhora';
import { useAlAcompanar } from '@modules/camino/hooks/useAndar';
import { fechaDeHoy } from '@modules/pulso/models/pulso';
import { PulsoContenedor, type PropsPulsoContenedor } from '@modules/pulso/screens/PulsoContenedor';

export interface PropsPulsoConCamino extends Omit<PropsPulsoContenedor, 'alTerminar'> {
  readonly alTerminar: () => void;
}

export function PulsoConCamino({ alTerminar, ...props }: PropsPulsoConCamino) {
  const alAcompanar = useAlAcompanar(fechaDeHoy(useAhora()));
  return (
    <PulsoContenedor
      {...props}
      alTerminar={(acompanado) => {
        if (acompanado !== null) alAcompanar(acompanado);
        alTerminar();
      }}
    />
  );
}
