// Un botón que saca de la pantalla. Se distingue del normal en que, si hay algo
// sin guardar, se pregunta antes de hacerle caso.
import { Boton, type PropsBoton } from '@shared/components/Boton';
import { useSalida } from '@shared/navigation/salida';

export function BotonDeSalida({ onPress, ...resto }: PropsBoton) {
  const salir = useSalida();
  return <Boton {...resto} onPress={() => salir(onPress)} />;
}
