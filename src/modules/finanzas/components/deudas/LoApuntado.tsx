// Lo que se dijo de la deuda al apuntarla.
import { useTranslation } from 'react-i18next';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { antelacionLegible, repeticionLegible } from '@shared/services/contenido/agenda';

import { useDinero } from '../../hooks/useDinero';
import { useNombres } from '../../hooks/useNombres';
import type { Deuda } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import type { ComoVaUnaDeuda } from '../../use-cases/comoVaLaDeuda';
import { escribirTasa } from '../../use-cases/formularioDeDeuda';
import { laOtraTasa } from './CampoDeTasa';

export function LoApuntado({ deuda, va }: { readonly deuda: Deuda; readonly va: ComoVaUnaDeuda }) {
  const { t, i18n } = useTranslation();
  const { ir } = useEnFinanzas();
  const { dinero } = useDinero();
  const { deCuenta } = useNombres();
  const fecha = useFechaLegible();
  const { moneda, tasa, tasaEs, cuota, cuando, cuenta, valorInicial, inicial, desde, nota } = deuda;
  const idioma = i18n.language;
  const deDonde = deCuenta(cuenta);

  const otra = laOtraTasa(tasa, tasaEs, idioma);

  return (
    <Seccion titulo={t('finanzas.deudas.una.loApuntado')}>
      <GrupoFilas>
        {valorInicial === null ? null : (
          <Fila
            titulo={t('finanzas.deudas.una.valorInicial')}
            valor={dinero(valorInicial, moneda)}
          />
        )}
        <Fila
          titulo={t('finanzas.deudas.una.debiasAlApuntarla')}
          detalle={fecha(desde)}
          valor={dinero(inicial, moneda)}
        />
        <Fila
          titulo={t('finanzas.deudas.una.tasa')}
          {...(otra === null
            ? {}
            : { detalle: t(`finanzas.deudas.una.equivale.${otra.es}`, { tasa: otra.tasa }) })}
          valor={
            tasa === null
              ? t('finanzas.pagos.fila.sinSaber')
              : tasa === 0
                ? t('finanzas.deudas.una.sinInteres')
                : t(`finanzas.deudas.una.tasaEs.${tasaEs}`, { tasa: escribirTasa(tasa, idioma) })
          }
        />
        <Fila
          titulo={t(
            deuda.tipo === 'tarjeta'
              ? 'finanzas.deudas.una.pagoMinimo'
              : 'finanzas.deudas.una.cuota',
          )}
          {...(cuando === null || cuando.repeticion === null
            ? {}
            : { detalle: repeticionLegible(t, idioma, cuando.repeticion, cuando.primera) })}
          valor={cuota === null ? t('finanzas.pagos.fila.sinSaber') : dinero(cuota, moneda)}
        />
        {va.cuotasQueQuedan === null ? null : (
          <Fila
            titulo={t('finanzas.deudas.una.cuotasQueQuedan')}
            valor={String(va.cuotasQueQuedan)}
          />
        )}
        {deDonde === null || cuenta === null ? null : (
          <Fila
            titulo={t('finanzas.pagos.uno.deQueCuenta')}
            valor={deDonde}
            alPulsar={() => ir({ nombre: 'cuenta', id: cuenta })}
          />
        )}
        {cuando === null ? null : (
          <Fila
            titulo={t('finanzas.pagos.uno.aviso')}
            valor={
              cuando.aviso === null
                ? t('finanzas.cuando.sinAviso')
                : t('finanzas.pagos.uno.avisoALas', {
                    cuando:
                      cuando.aviso === 0
                        ? t('finanzas.cuando.eseDia')
                        : antelacionLegible(t, cuando.aviso),
                    hora: cuando.hora,
                  })
            }
          />
        )}
      </GrupoFilas>
      {nota === '' ? null : (
        <Superficie>
          <Texto>{nota}</Texto>
        </Superficie>
      )}
    </Seccion>
  );
}
