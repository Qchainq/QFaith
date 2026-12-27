// Un dato de la cuenta que cambió en dos dispositivos: los dos valores y elegir.
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { ValorDeColumna } from '@shared/database/copiaDeCuenta';
import { aHora } from '@shared/services/notificaciones/programacion';
import { useTema } from '@shared/theme/ProveedorTema';

import type { DudaDeCuenta } from '../hooks/usePerfil';
import { plazoEnPalabras } from '../screens/plazoEnPalabras';

/**
 * Cómo se llama cada dato y cómo se lee su valor.
 *
 * No están todos porque no hacen falta: con solo dos valores posibles —un
 * interruptor, el idioma— no puede haber duda. Si los dos dispositivos lo
 * cambiaron, lo dejaron igual.
 */
function describir(
  columna: string,
  t: TFunction,
): { readonly nombre: string; readonly leer: (valor: ValorDeColumna) => string } {
  const talCual = (valor: ValorDeColumna): string =>
    valor === null ? t('porDecidir.cuenta.sinRellenar') : String(valor);

  switch (columna) {
    case 'display_name':
      return { nombre: t('porDecidir.cuenta.nombre'), leer: talCual };
    case 'timezone':
      return { nombre: t('perfil.campoZonaHoraria'), leer: talCual };
    case 'country_code':
      return { nombre: t('porDecidir.cuenta.pais'), leer: talCual };
    case 'birth_year':
      return { nombre: t('perfil.campoAnoNacimiento'), leer: talCual };
    case 'theme':
      return {
        nombre: t('perfil.tema.titulo'),
        leer: (valor) => t(`perfil.tema.${String(valor)}`),
      };
    case 'auto_lock_seconds':
      return {
        nombre: t('perfil.bloqueo.espera'),
        leer: (valor) => plazoEnPalabras(Number(valor), t),
      };
    case 'quiet_from_minute':
      return { nombre: t('perfil.ajustes.silencio'), leer: (valor) => aHora(Number(valor)) };
    case 'max_spiritual_per_day':
      return {
        nombre: t('perfil.ajustes.notificaciones'),
        leer: (valor) => t('perfil.ajustes.maxDiarios', { count: Number(valor) }),
      };
    default:
      return { nombre: t('perfil.configuracion'), leer: talCual };
  }
}

export interface PropsTarjetaDuda {
  readonly duda: DudaDeCuenta;
  readonly guardando: boolean;
  readonly alElegir: (eleccion: 'aqui' | 'alli') => void;
}

export function TarjetaDuda({ duda, guardando, alElegir }: PropsTarjetaDuda) {
  const { t } = useTranslation();
  const tema = useTema();
  const { nombre, leer } = describir(duda.columna, t);
  const aqui = leer(duda.aqui);
  const alli = leer(duda.alli);

  return (
    <Superficie estilo={{ gap: tema.espaciado.sm }}>
      <Texto nivel="subtitulo">{nombre}</Texto>
      <Texto>{t('porDecidir.cuenta.aqui', { valor: aqui })}</Texto>
      <Texto>{t('porDecidir.cuenta.alli', { valor: alli })}</Texto>
      <Boton
        variante="secundario"
        etiqueta={t('porDecidir.cuenta.elegir', { valor: aqui })}
        onPress={() => alElegir('aqui')}
        deshabilitado={guardando}
      />
      <Boton
        variante="secundario"
        etiqueta={t('porDecidir.cuenta.elegir', { valor: alli })}
        onPress={() => alElegir('alli')}
        deshabilitado={guardando}
      />
    </Superficie>
  );
}
