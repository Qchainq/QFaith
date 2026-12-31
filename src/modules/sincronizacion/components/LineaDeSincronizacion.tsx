// Dónde está lo escrito, en una línea. Discreta: informa a quien la busca y no
// interrumpe a nadie (Documento 7).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Texto } from '@shared/components/Texto';
import { useMomentoLegible } from '@shared/i18n/useMomentoLegible';
import { useTema } from '@shared/theme/ProveedorTema';

import type { SituacionDeSincronizacion } from '../hooks/useSituacionDeSincronizacion';

const ICONOS: Record<SituacionDeSincronizacion['en'], NombreIcono> = {
  apagada: 'dispositivos',
  esperaWifi: 'wifi',
  sincronizando: 'nube',
  pendiente: 'dispositivos',
  sinConexion: 'sinConexion',
  error: 'sinConexion',
  alDia: 'hecho',
  porTraer: 'nube',
};

export interface PropsLineaDeSincronizacion {
  readonly situacion: SituacionDeSincronizacion;
  /** Al lado del retrato no cabe más que lo justo. */
  readonly corta?: boolean;
  /** Inyectable para que la prueba no dependa del día en que se ejecute. */
  readonly ahora?: Date;
}

export function LineaDeSincronizacion({
  situacion,
  corta = false,
  ahora,
}: PropsLineaDeSincronizacion) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const { momento } = useMomentoLegible(ahora);

  const texto = (): string => {
    if (situacion.en === 'porTraer') {
      return t(`sincronizacion.porTraer.${corta ? 'corta' : situacion.por}`);
    }
    if (situacion.en !== 'alDia') {
      return corta
        ? t(`sincronizacion.corta.${situacion.en}`)
        : t(`sincronizacion.${situacion.en}`);
    }
    const { cual, partes } = momento(situacion.desde);
    return t(`sincronizacion.alDia.${cual}`, { ...partes });
  };

  return (
    <View style={{ flexDirection: 'row', gap: espaciado.sm - 1 }}>
      <View style={{ paddingTop: corta ? 2 : 3 }}>
        <Icono nombre={ICONOS[situacion.en]} color={colores.textoSecundario} tamano={14} />
      </View>
      <Texto nivel={corta ? 'pie' : 'nota'} tono="secundario" style={{ flexShrink: 1 }}>
        {texto()}
      </Texto>
    </View>
  );
}
