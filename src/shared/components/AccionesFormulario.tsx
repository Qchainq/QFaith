// El final de todo formulario: qué ha fallado, guardar, dejarlo y, si ya
// existía, eliminarlo. Siempre en el mismo orden, para que la mano no se
// equivoque de botón al cambiar de módulo.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { BotonDeSalida } from '@shared/components/BotonDeSalida';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsAccionesFormulario {
  /** Clave de i18n del último fallo, ya clasificado. */
  readonly error?: string | null;
  /** Etiquetas ya traducidas por quien llama. */
  readonly guardar: {
    readonly etiqueta: string;
    readonly alPulsar: () => void;
    readonly cargando?: boolean;
  };
  readonly cancelar: { readonly etiqueta: string; readonly alPulsar: () => void };
  readonly eliminar?: { readonly etiqueta: string; readonly alPulsar: () => void } | undefined;
}

export function AccionesFormulario({
  error = null,
  guardar,
  cancelar,
  eliminar,
}: PropsAccionesFormulario) {
  const { t } = useTranslation();
  const tema = useTema();
  return (
    <View style={{ gap: tema.espaciado.sm, marginTop: tema.espaciado.sm }}>
      {error === null ? null : (
        <View style={{ marginBottom: tema.espaciado.sm }}>
          <Aviso clase="error" texto={t(error)} />
        </View>
      )}
      <Boton
        etiqueta={guardar.etiqueta}
        onPress={guardar.alPulsar}
        cargando={guardar.cargando ?? false}
      />
      <BotonDeSalida variante="texto" etiqueta={cancelar.etiqueta} onPress={cancelar.alPulsar} />
      {eliminar === undefined ? null : (
        <Boton
          variante="texto"
          destructivo
          etiqueta={eliminar.etiqueta}
          onPress={eliminar.alPulsar}
        />
      )}
    </View>
  );
}
