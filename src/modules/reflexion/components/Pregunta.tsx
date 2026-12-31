// Una pregunta y su sitio para contestarla, sin caja ni rótulos: se escribe como en un papel.
import { Superficie } from '@shared/components/Superficie';
import { CampoTexto } from '@shared/components/CampoTexto';
import { CALLADO } from '@shared/components/dibujos/adornos';
import { Texto } from '@shared/components/Texto';
import { View } from 'react-native';

export interface PropsPregunta {
  /** Ya traducidas por quien llama. */
  readonly pregunta: string;
  /** Por dónde se puede empezar. */
  readonly pista: string;
  readonly valor: string;
  readonly alEscribir: (texto: string) => void;
  /** Las que se ven sin haber escrito nada. */
  readonly lineas: number;
}

export function Pregunta({ pregunta, pista, valor, alEscribir, lineas }: PropsPregunta) {
  return (
    <Superficie separacion="sm">
      {/* El lector la dice al llegar al campo: aquí la repetiría. */}
      <View {...CALLADO}>
        <Texto nivel="subtitulo" serif>
          {pregunta}
        </Texto>
      </View>
      <CampoTexto
        etiqueta={pregunta}
        placeholder={pista}
        enLaHoja="detalle"
        value={valor}
        onChangeText={alEscribir}
        multiline
        lineas={lineas}
        autoCapitalize="sentences"
      />
    </Superficie>
  );
}
