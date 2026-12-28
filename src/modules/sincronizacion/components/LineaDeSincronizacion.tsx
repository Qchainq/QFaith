// Dónde está lo escrito, en una línea. Discreta: informa a quien la busca y no
// interrumpe a nadie (Documento 7).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Texto } from '@shared/components/Texto';
import { fechaYHoraLegible } from '@shared/i18n/fechas';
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
};

export function LineaDeSincronizacion({
  situacion,
}: {
  readonly situacion: SituacionDeSincronizacion;
}) {
  const { t, i18n } = useTranslation();
  const tema = useTema();
  const cuando =
    situacion.en === 'alDia' ? fechaYHoraLegible(situacion.desde, i18n.language) : undefined;
  return (
    <View style={{ flexDirection: 'row', gap: tema.espaciado.sm }}>
      <Icono nombre={ICONOS[situacion.en]} color={tema.colores.textoTenue} tamano={16} />
      <Texto nivel="nota" tono="tenue" style={{ flex: 1 }}>
        {t(`sincronizacion.${situacion.en}`, { cuando })}
      </Texto>
    </View>
  );
}
