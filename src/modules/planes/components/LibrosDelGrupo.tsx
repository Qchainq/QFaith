// Lo que el grupo ha terminado de leer. Se celebra lo hecho, y no se cuenta lo que queda.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { moverDia } from '@shared/i18n/calendario';
import { enumerar } from '@shared/i18n/enumerar';
import { nombreDeLibro } from '@shared/services/contenido/referencia';

import {
  lecturasDelGrupoEntre,
  librosQueTerminaElGrupo,
  type CalendarioDelGrupo,
} from '../models/grupo';

/** Se celebra unos días, para que lo vea también quien no entra a diario. */
const SE_CELEBRA = 6;

export interface PropsLibrosDelGrupo {
  readonly calendario: CalendarioDelGrupo;
  readonly hoy: string;
}

/** «El grupo ha terminado Génesis», los días en que toca decirlo. */
export function LibrosDelGrupo({ calendario, hoy }: PropsLibrosDelGrupo) {
  const { t, i18n } = useTranslation();
  const ultimas = lecturasDelGrupoEntre(calendario, moverDia(hoy, -SE_CELEBRA), hoy);
  const conLibro = ultimas.flatMap(({ numero, dia }) => {
    const libros = librosQueTerminaElGrupo(calendario.lecturas, numero);
    return libros.length === 0 ? [] : [{ dia, libros }];
  });
  const ultima = conLibro.at(-1);
  if (ultima === undefined) return null;
  return (
    <Aviso
      tinte="dorado"
      icono="luz"
      titulo={t(`planes.grupo.libros.${ultima.dia === hoy ? 'hoy' : 'terminado'}`, {
        libros: enumerar(
          ultima.libros.map((libro) => nombreDeLibro(t, libro)),
          i18n.language,
        ),
      })}
      texto={t('planes.grupo.libros.nota')}
    />
  );
}
