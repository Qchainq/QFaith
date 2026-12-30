// De cuál de las predicaciones propias se copia el sermón. Se abre encima del formulario.
//
// Se dice qué se copia y qué no antes de elegir: el bosquejo es privado, y se queda en casa.
import { useTranslation } from 'react-i18next';

import type { Predicacion } from '@modules/predicaciones/models/predicacion';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Lista } from '@shared/components/Lista';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { diaDe, fechaBreve } from '@shared/i18n/fechas';

export interface PropsTraerPredicacion {
  /** Ya en orden. */
  readonly predicaciones: readonly Predicacion[];
  readonly alElegir: (predicacion: Predicacion) => void;
}

const EN_UNA_TARJETA = 20;

export function TraerPredicacion({ predicaciones, alElegir }: PropsTraerPredicacion) {
  const { t, i18n } = useTranslation();
  const hoy = diaDe(new Date().toISOString());
  const tarjetas = Array.from(
    { length: Math.ceil(predicaciones.length / EN_UNA_TARJETA) },
    (_, i) => predicaciones.slice(i * EN_UNA_TARJETA, (i + 1) * EN_UNA_TARJETA),
  );
  return (
    <Lista
      data={tarjetas}
      keyExtractor={([primera]) => primera?.id ?? ''}
      alPrincipio={<NotaPrivada alineada="inicio" texto={t('sermones.publicar.traerNota')} />}
      renderItem={({ item }) => (
        <GrupoFilas>
          {item.map((predicacion) => (
            <Fila
              key={predicacion.id}
              icono="predicacion"
              tinte="azul"
              titulo={predicacion.titulo}
              {...(predicacion.fecha === null
                ? {}
                : { detalle: fechaBreve(predicacion.fecha, i18n.language, hoy) })}
              alPulsar={() => alElegir(predicacion)}
            />
          ))}
        </GrupoFilas>
      )}
    />
  );
}
