// Lo que se escribió de los días en que se hizo, y dónde escribirlo.
//
// Es lo que un círculo relleno no guarda: qué se leyó, por quién se oró, qué costó. Solo se
// ofrece de lo hecho. De lo que no se hizo no se pregunta (invariante 12).
import { useTranslation } from 'react-i18next';

import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';
import type { CargaFallida } from '@shared/errores/fallos';
import { fechaBreve } from '@shared/i18n/fechas';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';

import type { RegistroHabito } from '../models/habito';

export interface PropsComoFue {
  /** De lo más reciente a lo más antiguo. */
  readonly notas: readonly RegistroHabito[];
  readonly sinNotas?: CargaFallida | null;
  /** El día del que se puede contar algo, o `null` si no hay ninguno a mano. */
  readonly dia: string | null;
  readonly hoy: string;
  readonly alEscribir: (dia: string) => void;
  /** Si hay días más antiguos que no se han mirado. */
  readonly alVerAntes?: (() => void) | undefined;
}

export function ComoFue({
  notas,
  sinNotas = null,
  dia,
  hoy,
  alEscribir,
  alVerAntes,
}: PropsComoFue) {
  const { t, i18n } = useTranslation();
  const legible = useFechaLegible();
  const porContar = dia !== null && !notas.some(({ fecha }) => fecha === dia) ? dia : null;
  if (notas.length === 0 && porContar === null && alVerAntes === undefined && sinNotas === null) {
    return null;
  }
  return (
    <Seccion titulo={t('habitos.comoFue.titulo')}>
      {sinNotas === null ? null : <AvisoDeCarga carga={sinNotas} />}
      {porContar === null || sinNotas !== null ? null : (
        <Boton
          variante="secundario"
          icono="notas"
          etiqueta={
            porContar === hoy
              ? t('habitos.comoFue.hoy')
              : t('habitos.comoFue.elDia', { fecha: fechaBreve(porContar, i18n.language, hoy) })
          }
          onPress={() => alEscribir(porContar)}
        />
      )}
      {notas.length === 0 ? null : (
        <GrupoFilas>
          {notas.map(({ id, fecha, nota }) => (
            <Fila
              key={id}
              titulo={fecha === hoy ? t('habitos.hoy') : legible(fecha)}
              detalle={nota}
              alPulsar={() => alEscribir(fecha)}
            />
          ))}
        </GrupoFilas>
      )}
      {alVerAntes === undefined ? null : (
        <Boton variante="texto" etiqueta={t('habitos.comoFue.antes')} onPress={alVerAntes} />
      )}
    </Seccion>
  );
}
