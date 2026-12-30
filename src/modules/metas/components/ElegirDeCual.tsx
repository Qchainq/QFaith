// De qué hábito, plan o predicación es la meta. Si no hay ninguno, cómo empezar uno.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { CajaPunteada } from '@shared/components/CajaPunteada';
import { Elecciones } from '@shared/components/Elecciones';
import { Rotulo } from '@shared/components/Rotulo';
import { useTema } from '@shared/theme/ProveedorTema';

import type { ClaseConOrigen, LoQueSeElige, OpcionDeOrigen } from '../hooks/useLoQueSeElige';

export interface PropsElegirDeCual {
  readonly clase: ClaseConOrigen;
  readonly loQueHay: LoQueSeElige;
  /** El identificador del elegido, o `null`. */
  readonly valor: string | null;
  readonly alElegir: (opcion: OpcionDeOrigen) => void;
  /** Va a su módulo: a empezar uno, o a ver los que hay. */
  readonly alIr: () => void;
}

export function ElegirDeCual({ clase, loQueHay, valor, alElegir, alIr }: PropsElegirDeCual) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { opciones, sinCargar } = loQueHay;
  const titulo = t(`metas.escribir.cual.${clase}`);
  if (sinCargar !== null && opciones === null) return <AvisoDeCarga carga={sinCargar} />;
  // Son milésimas: decir que está cargando solo parpadearía.
  if (opciones === null) return null;
  if (opciones.length === 0) {
    return (
      <View style={{ gap: espaciado.sm }}>
        <Rotulo texto={titulo} />
        <CajaPunteada texto={t(`metas.escribir.ninguno.${clase}`)} />
        {/* No es una salida: esto se queda abierto debajo, y al volver sigue como estaba. */}
        <Boton
          variante="secundario"
          etiqueta={t(`metas.escribir.empezar.${clase}`)}
          onPress={alIr}
        />
      </View>
    );
  }
  return (
    <Elecciones
      titulo={titulo}
      opciones={opciones.map(({ id, titulo: nombre, detalle }) => ({
        valor: id,
        titulo: nombre,
        detalle,
      }))}
      valor={valor}
      alElegir={(id) => {
        const elegida = opciones.find((una) => una.id === id);
        if (elegida !== undefined) alElegir(elegida);
      }}
    />
  );
}
