// Lo de un día. Lo que no tiene hora va aparte, que no se busca en el reloj.
import { useTranslation } from 'react-i18next';

import { Seccion, type PropsSeccion } from '@shared/components/Seccion';
import type { ReactNode } from 'react';

import { esSinHora, Renglones, type PropsRenglones } from './RenglonDeAgenda';

export interface PropsLoDelDia extends PropsRenglones, Pick<PropsSeccion, 'titulo'> {
  readonly accion?: NonNullable<PropsSeccion['accion']>;
  /** Lo que se enseña si no hay nada. */
  readonly siNada: ReactNode;
  /** Lo que se dice del día entero, justo debajo de sus horas. */
  readonly children?: ReactNode;
}

export function LoDelDia({ titulo, accion, siNada, renglones, children, ...resto }: PropsLoDelDia) {
  const { t } = useTranslation();
  const sinHora = renglones.filter(esSinHora);
  const conHora = renglones.filter((renglon) => !sinHora.includes(renglon));
  // Si todo es de una clase no hay nada que separar.
  const juntos = conHora.length === 0 || sinHora.length === 0;
  return (
    <>
      <Seccion titulo={titulo} {...(accion === undefined ? {} : { accion })}>
        {renglones.length === 0 ? (
          siNada
        ) : (
          <Renglones renglones={juntos ? renglones : conHora} {...resto} />
        )}
        {children}
      </Seccion>
      {juntos ? null : (
        <Seccion titulo={t('agenda.sinHora')}>
          <Renglones renglones={sinHora} {...resto} />
        </Seccion>
      )}
    </>
  );
}
