// Quién puede leer lo que hay en esta pantalla, en una línea y con su candado. Va al pie
// de donde se escribe: es ahí donde uno se lo pregunta.
import { View } from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsNotaPrivada {
  /** Ya traducido por quien llama. */
  readonly texto: string;
  readonly icono?: NombreIcono;
  readonly alineada?: 'centro' | 'inicio';
}

export function NotaPrivada({
  texto,
  icono = 'privacidad',
  alineada = 'centro',
}: PropsNotaPrivada) {
  const { colores, espaciado } = useTema();
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: alineada === 'centro' ? 'center' : 'flex-start',
        gap: espaciado.sm - 1,
      }}
    >
      <View style={{ paddingTop: 1.5 }}>
        <Icono nombre={icono} color={colores.textoSecundario} tamano={13} />
      </View>
      <Texto nivel="pie" tono="secundario" style={{ flexShrink: 1 }}>
        {texto}
      </Texto>
    </View>
  );
}
