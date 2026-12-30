// Un dato de la cuenta que cambió en dos dispositivos: los dos valores y elegir.
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';

import { Boton } from '@shared/components/Boton';
import type { NombreIcono } from '@shared/components/Icono';
import { Renglon } from '@shared/components/Renglon';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { ValorDeColumna } from '@shared/database/copiaDeCuenta';
import { aHora } from '@shared/services/notificaciones/programacion';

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
  horaLegible: (hora: string) => string,
): { readonly nombre: string; readonly leer: (valor: ValorDeColumna) => string } {
  const talCual = (valor: ValorDeColumna): string =>
    valor === null ? t('porDecidir.cuenta.sinRellenar') : String(valor);

  switch (columna) {
    case 'display_name':
      return { nombre: t('porDecidir.cuenta.nombre'), leer: talCual };
    case 'country_code':
      return {
        nombre: t('perfil.campoPais'),
        leer: (valor) =>
          valor === null
            ? talCual(valor)
            : t(`perfil.paises.${String(valor)}`, { defaultValue: String(valor) }),
      };
    case 'birth_year':
      return { nombre: t('perfil.campoAnoNacimiento'), leer: talCual };
    case 'theme':
      return {
        nombre: t('perfil.tema.titulo'),
        leer: (valor) => t(`perfil.tema.${String(valor)}`),
      };
    case 'font_scale':
      return {
        nombre: t('biblia.letra.titulo'),
        leer: (valor) => t('biblia.letra.tamano', { porciento: Math.round(Number(valor) * 100) }),
      };
    case 'auto_lock_seconds':
      return {
        nombre: t('perfil.bloqueo.espera'),
        leer: (valor) => plazoEnPalabras(Number(valor), t),
      };
    case 'quiet_from_minute':
      return {
        nombre: t('perfil.ajustes.silencioDesde'),
        leer: (valor) => horaLegible(aHora(Number(valor))),
      };
    case 'quiet_to_minute':
      return {
        nombre: t('perfil.ajustes.silencioHasta'),
        leer: (valor) => horaLegible(aHora(Number(valor))),
      };
    case 'max_spiritual_per_day':
      return {
        nombre: t('perfil.ajustes.maxDiarios'),
        leer: (valor) =>
          Number(valor) === 0 ? t('perfil.ajustes.maxDiariosNinguno') : String(valor),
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
  const { nombre, leer } = describir(duda.columna, t, useHoraLegible());

  const opcion = (eleccion: 'aqui' | 'alli', icono: NombreIcono, valor: string) => (
    <Renglon
      icono={icono}
      titulo={valor}
      detalle={t(`porDecidir.cuenta.${eleccion}`)}
      fin={
        <Boton
          variante="secundario"
          compacto
          etiqueta={t('porDecidir.cuenta.dejar')}
          accessibilityLabel={t('porDecidir.cuenta.elegir', { valor })}
          onPress={() => alElegir(eleccion)}
          deshabilitado={guardando}
        />
      }
    />
  );

  return (
    <Superficie relleno="md">
      <Texto nivel="subtitulo" accessibilityRole="header">
        {nombre}
      </Texto>
      {opcion('aqui', 'dispositivos', leer(duda.aqui))}
      {opcion('alli', 'tableta', leer(duda.alli))}
    </Superficie>
  );
}
