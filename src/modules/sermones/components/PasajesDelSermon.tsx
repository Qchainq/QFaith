// Los pasajes de un sermón publicado. La iglesia los escribe a mano: el que se entiende se
// puede abrir, y el que no, se enseña como lo escribió.
import { useTranslation } from 'react-i18next';

import { referenciasEscritas } from '@modules/biblia/use-cases/enlazarPasajes';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Texto } from '@shared/components/Texto';
import type { Referencia } from '@shared/services/contenido/referencia';

export interface PropsPasajesDelSermon {
  readonly referencias: readonly string[];
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
}

export function PasajesDelSermon({ referencias, alLeer }: PropsPasajesDelSermon) {
  const { t } = useTranslation();
  const pasajes = [...new Set(referencias)].map((escrito) => {
    const [uno, ...otros] = referenciasEscritas(t, escrito);
    return { escrito, pasaje: otros.length === 0 ? uno : undefined };
  });
  const sueltos = pasajes.filter(({ pasaje }) => alLeer === undefined || pasaje === undefined);

  return (
    <>
      {sueltos.length === pasajes.length ? null : (
        <Fichas>
          {pasajes.map(({ escrito, pasaje }) =>
            alLeer === undefined || pasaje === undefined ? null : (
              <Ficha
                key={escrito}
                icono="biblia"
                etiqueta={escrito}
                alPulsar={() => alLeer(pasaje)}
              />
            ),
          )}
        </Fichas>
      )}
      {sueltos.length === 0 ? null : (
        <Texto nivel="nota" tono="secundario">
          {sueltos.map(({ escrito }) => escrito).join(' · ')}
        </Texto>
      )}
    </>
  );
}
