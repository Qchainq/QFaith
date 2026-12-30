// Las de una serie, en orden, y otra más de la misma.
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { diaDe } from '@shared/i18n/fechas';

import { useCuando } from '../components/cuando';
import { FilaDePredicacion } from '../components/FilaDePredicacion';
import { cuandoSeDio } from '../use-cases/gestionPredicaciones';
import type { SerieDePredicaciones } from '../use-cases/series';

export interface PropsPantallaSerie {
  readonly serie: SerieDePredicaciones;
  readonly ahora: Date;
  readonly alAbrir: (id: string) => void;
  readonly alEmpezarOtra: () => void;
  readonly alVolver: () => void;
}

export function PantallaSerie({
  serie: { nombre, suyas },
  ahora,
  alAbrir,
  alEmpezarOtra,
  alVolver,
}: PropsPantallaSerie) {
  const { t } = useTranslation();
  const cuando = useCuando(diaDe(ahora.toISOString()));
  return (
    <PantallaBase
      titulo={nombre}
      descripcion={t('predicaciones.serie.cuantas', { count: suyas.length })}
      alVolver={alVolver}
    >
      <Desplazable separacion="ml">
        <GrupoFilas>
          {suyas.map((una) => (
            <FilaDePredicacion
              key={una.id}
              predicacion={una}
              cuando={cuando(cuandoSeDio(una, ahora) ?? una) ?? t('predicaciones.grupos.sinFecha')}
              alAbrir={() => alAbrir(una.id)}
            />
          ))}
        </GrupoFilas>
        <Boton icono="anadir" etiqueta={t('predicaciones.serie.otra')} onPress={alEmpezarOtra} />
      </Desplazable>
    </PantallaBase>
  );
}
