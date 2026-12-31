// Un tema de mayordomía, o una de las lecciones para ahorrar: se abren igual, por su nombre.
import { useTranslation } from 'react-i18next';

import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';

import { UnaLeccion } from '../../components/mayordomia/UnaLeccion';
import { UnTema } from '../../components/mayordomia/UnTema';
import { leccionDe, temaDe } from '../../models/temas';
import { useEnFinanzas } from '../../services/contextoFinanzas';

export function PantallaTema({ tema }: { readonly tema: string }) {
  const { t } = useTranslation();
  const { volver } = useEnFinanzas();
  const suTema = temaDe(tema);
  if (suTema !== null) return <UnTema tema={suTema} />;
  const leccion = leccionDe(tema);
  if (leccion !== null) return <UnaLeccion leccion={leccion} />;
  // Uno que se guardó o se avisó con una versión más nueva.
  return (
    <PantallaBase titulo={t('finanzas.mayordomia.titulo')} alVolver={volver}>
      <EstadoVacio icono="biblia" tinte="oliva" mensaje={t('finanzas.mayordomia.noEsta')} />
    </PantallaBase>
  );
}
