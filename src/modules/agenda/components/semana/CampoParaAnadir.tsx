// Una línea para añadir algo escribiéndolo, varias veces seguidas. Lo que se lleva escrito queda
// en el formulario: se puede dejar a mitad de una palabra.
import { CampoTexto } from '@shared/components/CampoTexto';
import { BotonDeIcono } from '@shared/components/BotonDeIcono';

const LARGO = 200;

export interface PropsCampoParaAnadir {
  /** Ya traducidos por quien llama. */
  readonly etiqueta: string;
  readonly ejemplo: string;
  readonly anadir: string;
  readonly escrito: string;
  /** Falta algo por decir antes de poder añadirlo. */
  readonly inactivo?: boolean;
  readonly deNombres?: boolean;
  readonly alEscribir: (escrito: string) => void;
  readonly alAnadir: () => void;
}

export function CampoParaAnadir({
  etiqueta,
  ejemplo,
  anadir,
  escrito,
  inactivo = false,
  deNombres = false,
  alEscribir,
  alAnadir,
}: PropsCampoParaAnadir) {
  const vacio = escrito.trim() === '';
  return (
    <CampoTexto
      etiqueta={etiqueta}
      placeholder={ejemplo}
      enPildora="sinIcono"
      value={escrito}
      onChangeText={alEscribir}
      maxLength={LARGO}
      autoCapitalize={deNombres ? 'words' : 'sentences'}
      returnKeyType="done"
      // Se pueden poner varias seguidas sin que se vaya el teclado.
      submitBehavior="submit"
      onSubmitEditing={() => {
        if (!vacio && !inactivo) alAnadir();
      }}
      accesorio={
        <BotonDeIcono
          icono="anadir"
          etiqueta={anadir}
          destacado={!vacio}
          inactivo={vacio || inactivo}
          alPulsar={alAnadir}
        />
      }
    />
  );
}
