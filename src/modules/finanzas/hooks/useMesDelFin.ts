// El mes en que se acabaría algo, dentro de una frase: «en marzo de 2028».
import { useTranslation } from 'react-i18next';

import { escrituraDelCalendario } from '@shared/i18n/calendario';

import { useEnFinanzas } from '../services/contextoFinanzas';
import { mesDelFin } from '../use-cases/comoVaLaDeuda';
import { mesDeClave } from '../use-cases/periodo';

export function useMesDelFin(): (meses: number) => string {
  const { i18n } = useTranslation();
  const { hoy } = useEnFinanzas();
  const idioma = i18n.language;
  return (meses) => {
    const escrito = escrituraDelCalendario(idioma).mes(mesDeClave(mesDelFin(hoy, meses)));
    // El calendario lo pone de título. En español, dentro de una frase va en minúscula.
    return idioma.startsWith('es') ? escrito.toLocaleLowerCase(idioma) : escrito;
  };
}
