// Internacionalización. Ningún componente escribe texto literal.
import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { configuracion } from '@shared/constants/configuracion';

import en from './locales/en.json';
import es from './locales/es.json';

const recursos = {
  es: { translation: es },
  en: { translation: en },
} as const;

export function idiomaDelDispositivo(): string {
  const preferido = getLocales()[0]?.languageCode ?? configuracion.idiomas.porDefecto;
  return configuracion.idiomas.soportados.includes(preferido)
    ? preferido
    : configuracion.idiomas.porDefecto;
}

export function inicializarI18n(): typeof i18n {
  if (!i18n.isInitialized) {
    void i18n.use(initReactI18next).init({
      resources: recursos,
      lng: idiomaDelDispositivo(),
      fallbackLng: configuracion.idiomas.porDefecto,
      interpolation: { escapeValue: false },
      returnNull: false,
    });
  }
  return i18n;
}

/** Cambia el idioma de toda la aplicación. `null` es el del teléfono. */
export async function aplicarIdioma(idioma: string | null): Promise<void> {
  const destino = idioma ?? idiomaDelDispositivo();
  if (i18n.language !== destino) await i18n.changeLanguage(destino);
}

export default i18n;
