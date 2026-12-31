// En qué está un objetivo, dicho en palabras.
//
// El color acompaña, y no juzga: que ahora no pueda ser va igual de callado que haberlo dejado,
// y ninguno lleva el de los errores (invariante 12).
import { useTranslation } from 'react-i18next';

import { Insignia } from '@shared/components/Insignia';
import type { NombreTinte } from '@shared/theme/tokens';

import type { EstadoDeObjetivo } from '../models/registros';

const TINTE_DE: Readonly<Record<EstadoDeObjetivo, NombreTinte>> = {
  propuesto: 'azul',
  porHablar: 'azul',
  acordado: 'arcilla',
  logrado: 'dorado',
  ahoraNo: 'neutro',
  dejado: 'neutro',
};

export interface PropsInsigniaDeEstado {
  readonly estado: EstadoDeObjetivo;
  /** Ya traducido, si visto desde ese lado se dice de otra manera: «Quieres hablarlo». */
  readonly texto?: string | undefined;
}

export function InsigniaDeEstado({ estado, texto }: PropsInsigniaDeEstado) {
  const { t } = useTranslation();
  return (
    <Insignia texto={texto ?? t(`acompanamiento.estados.${estado}`)} tinte={TINTE_DE[estado]} />
  );
}
