// Una de las tres lecciones para ahorrar: qué es, lo que hay que saber, la cuenta y el paso.
import { useTranslation } from 'react-i18next';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';

import { LECCIONES, temaDe, type IdDeLeccion, type Leccion } from '../../models/temas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { CuentaDelAhorro } from './CuentaDelAhorro';
import { CuentaDelFondo } from './CuentaDelFondo';
import { CuentaDelInteres } from './CuentaDelInteres';
import { MarcoDeLectura } from './MarcoDeLectura';
import { Puntos } from './Puntos';
import { QuePuedesHacer } from './QuePuedesHacer';

const SU_CUENTA: Readonly<Record<IdDeLeccion, () => React.JSX.Element>> = {
  fondoDeEmergencia: CuentaDelFondo,
  ahorroProgramado: CuentaDelAhorro,
  interesCompuesto: CuentaDelInteres,
};

export function UnaLeccion({ leccion }: { readonly leccion: Leccion }) {
  const { t } = useTranslation();
  const { ir } = useEnFinanzas();
  const { id, puntos } = leccion;
  const siguiente = LECCIONES[LECCIONES.findIndex((una) => una.id === id) + 1];
  const textos = `finanzas.mayordomia.lecciones.${id}`;
  const LaCuenta = SU_CUENTA[id];
  const suTema = temaDe('ahorro');
  return (
    <MarcoDeLectura
      id={id}
      titulo={t(`finanzas.mayordomia.lecciones.${id}.titulo`)}
      resumen={t(`finanzas.mayordomia.lecciones.${id}.resumen`)}
      siguiente={
        siguiente === undefined
          ? null
          : {
              id: siguiente.id,
              titulo: t(`finanzas.mayordomia.lecciones.${siguiente.id}.titulo`),
            }
      }
    >
      <Texto selectable>{t(`${textos}.intro`)}</Texto>
      <Seccion titulo={t('finanzas.mayordomia.loQueHayQueSaber')}>
        <Puntos
          puntos={puntos.map((punto) => ({
            id: punto,
            titulo: t(`${textos}.puntos.${punto}.titulo`),
            texto: t(`${textos}.puntos.${punto}.texto`),
          }))}
        />
        <LaCuenta />
      </Seccion>
      <QuePuedesHacer de={id} intro={t(`${textos}.aplicacion`)} />
      {suTema === null ? null : (
        <GrupoFilas>
          <Fila
            icono="biblia"
            tinte={suTema.tinte}
            titulo={t('finanzas.mayordomia.suTema')}
            detalle={t('finanzas.mayordomia.suTemaDetalle')}
            alPulsar={() => ir({ nombre: 'tema', tema: suTema.id })}
          />
        </GrupoFilas>
      )}
    </MarcoDeLectura>
  );
}
