// El segundo paso: en qué sitios tiene dinero, y cuánto hay en cada uno.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Rotulo } from '@shared/components/Rotulo';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { Moneda } from '@shared/i18n/dinero';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDinero } from '../../hooks/useDinero';
import type { IdDeSitio, LoPuesto, Sitio } from '../../use-cases/empezar';
import { ASPECTO_DE_CUENTA } from '../aspecto';
import { CampoDinero } from '../CampoDinero';

export interface PropsDondeEstaTuDinero {
  readonly sitios: readonly Sitio[];
  readonly puesto: LoPuesto;
  readonly moneda: Moneda;
  /** Los nombres de las cuentas que ya tiene. */
  readonly yaEstan: readonly string[];
  readonly nombreDe: (sitio: IdDeSitio) => string;
  readonly alCambiar: (puesto: LoPuesto) => void;
}

export function DondeEstaTuDinero({
  sitios,
  puesto,
  moneda,
  yaEstan,
  nombreDe,
  alCambiar,
}: PropsDondeEstaTuDinero) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { aLaVista } = useDinero();
  const elegidos = sitios.filter(({ id }) => puesto[id] !== undefined);
  const total = elegidos.reduce((suma, { id }) => suma + (puesto[id] ?? 0), 0);
  const alternar = (id: IdDeSitio): void => {
    const { [id]: era, ...resto } = puesto;
    alCambiar(era === undefined ? { ...puesto, [id]: null } : resto);
  };
  return (
    <>
      <Texto>{t('finanzas.empezar.cuentas.intro')}</Texto>
      {yaEstan.length === 0 ? null : (
        <Aviso texto={t('finanzas.empezar.cuentas.yaEstan', { nombres: yaEstan.join(', ') })} />
      )}
      {sitios.length === 0 ? null : (
        <View style={{ gap: espaciado.sm }}>
          <Rotulo texto={t('finanzas.empezar.cuentas.donde')} />
          <Fichas>
            {sitios.map(({ id, tipo }) => (
              <Ficha
                key={id}
                icono={ASPECTO_DE_CUENTA[tipo].icono}
                etiqueta={nombreDe(id)}
                elegida={puesto[id] !== undefined}
                alPulsar={() => alternar(id)}
              />
            ))}
          </Fichas>
        </View>
      )}
      {elegidos.length === 0 ? null : (
        <Superficie separacion="md">
          {elegidos.map(({ id }) => (
            <CampoDinero
              key={id}
              etiqueta={t('finanzas.empezar.cuentas.cuanto', { nombre: nombreDe(id) })}
              valor={puesto[id] ?? null}
              moneda={moneda}
              alCambiar={(valor) => alCambiar({ ...puesto, [id]: valor })}
            />
          ))}
          <Texto nivel="nota" tono="secundario">
            {t('finanzas.empezar.cuentas.enBlanco')}
          </Texto>
          {elegidos.length < 2 || total === 0 ? null : (
            <Texto nivel="subtitulo" accessibilityLiveRegion="polite">
              {t('finanzas.empezar.cuentas.total', { total: aLaVista(total, moneda) })}
            </Texto>
          )}
        </Superficie>
      )}
      <Texto nivel="nota" tono="secundario">
        {t('finanzas.empezar.cuentas.masTarde')}
      </Texto>
    </>
  );
}
