// Las veces que ya pasaron, de la última a la primera. Las de hace mucho se piden.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';

import { useEnFinanzas } from '../../services/contextoFinanzas';
import type { Vez } from '../../use-cases/pagos';
import { FilaDeVez } from './FilaDeVez';

const A_LA_VISTA = 6;

export interface PropsLasPasadas {
  /** Ya traducidos. */
  readonly titulo: string;
  readonly descripcion?: string;
  readonly veces: readonly Vez[];
  /** Una que no hubo: se enseña arriba, con cómo volver a contarla. */
  readonly alElegir: (dia: string) => void;
}

export function LasPasadas({ titulo, descripcion, veces, alElegir }: PropsLasPasadas) {
  const { t } = useTranslation();
  const { ir } = useEnFinanzas();
  const [todas, setTodas] = useState(false);
  return (
    <Seccion titulo={titulo} {...(descripcion === undefined ? {} : { descripcion })}>
      <GrupoFilas>
        {(todas ? veces : veces.slice(0, A_LA_VISTA)).map((una) => (
          <FilaDeVez
            key={una.dia}
            vez={una}
            sinNombre
            alAbrir={() =>
              una.movimiento === null
                ? alElegir(una.dia)
                : ir({ nombre: 'movimiento', id: una.movimiento.id })
            }
          />
        ))}
      </GrupoFilas>
      {todas || veces.length <= A_LA_VISTA ? null : (
        <Boton
          variante="texto"
          etiqueta={t('finanzas.pagos.uno.verTodas', { count: veces.length })}
          onPress={() => setTodas(true)}
        />
      )}
    </Seccion>
  );
}
