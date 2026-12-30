// Antes de algo que toca a otras personas se cuenta qué va a pasar. Sale en su hoja: al pie de
// una pantalla larga, la pregunta quedaría por debajo de lo que se ve.
import { Boton } from '@shared/components/Boton';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Texto } from '@shared/components/Texto';

/** Todo ya traducido por quien llama. */
export interface PropsHojaConPregunta {
  readonly titulo: string;
  readonly quePasa: string;
  readonly confirmar: string;
  readonly trabajando: boolean;
  readonly alConfirmar: () => void;
  readonly alCerrar: () => void;
}

export function HojaConPregunta({
  titulo,
  quePasa,
  confirmar,
  trabajando,
  alConfirmar,
  alCerrar,
}: PropsHojaConPregunta) {
  return (
    <HojaInferior titulo={titulo} alCerrar={alCerrar}>
      <Texto>{quePasa}</Texto>
      <Boton destructivo etiqueta={confirmar} onPress={alConfirmar} cargando={trabajando} />
    </HojaInferior>
  );
}
