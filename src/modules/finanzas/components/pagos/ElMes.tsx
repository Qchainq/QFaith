// El mes en un calendario: qué días hay algo, y qué es lo del que se toca.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Calendario } from '@shared/components/Calendario';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Insignia } from '@shared/components/Insignia';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { mesDe, moverDia, primerDiaDe, ultimoDiaDe } from '@shared/i18n/calendario';
import { diaDeLaSemanaLegible } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

import { useDinero } from '../../hooks/useDinero';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { vecesEntre, type Vez } from '../../use-cases/pagos';
import { porMoneda } from '../../use-cases/porMoneda';
import { FilaDeVez } from './FilaDeVez';

const UN_ANO = 366;

type Marca = 'porPagar' | 'hecho' | 'llega';
const TINTE: Readonly<Record<Marca, NombreTinte>> = {
  porPagar: 'azul',
  hecho: 'oliva',
  llega: 'dorado',
};
const MARCAS = Object.keys(TINTE) as Marca[];

const marcaDe = ({ estado, compromiso }: Vez): Marca =>
  estado === 'pagada' || estado === 'saltada'
    ? 'hecho'
    : compromiso.de === 'ingreso'
      ? 'llega'
      : 'porPagar';

export function ElMes({ alPagar }: { readonly alPagar: (vez: Vez) => void }) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const { finanzas, libro, hoy } = useEnFinanzas();
  const { dinero } = useDinero();
  const [mes, setMes] = useState(() => mesDe(hoy));
  const [dia, setDia] = useState(hoy);

  const veces = useMemo(
    () => vecesEntre(finanzas, libro, { desde: primerDiaDe(mes), hasta: ultimoDiaDe(mes), hoy }),
    [finanzas, libro, mes, hoy],
  );
  const porDia = useMemo(() => {
    const suyas = new Map<string, Vez[]>();
    for (const una of veces) suyas.set(una.dia, [...(suyas.get(una.dia) ?? []), una]);
    return suyas;
  }, [veces]);
  const suma = (cuales: readonly Vez[]): string =>
    porMoneda(
      cuales.map((una) => ({
        valor: una.valor,
        moneda: una.movimiento?.moneda ?? una.compromiso.moneda,
      })),
      finanzas.ajustes.moneda,
    )
      .map((una) => dinero(una.suma, una.moneda))
      .join(' · ');
  const deEse = porDia.get(dia) ?? [];
  const enElMes = dia >= primerDiaDe(mes) && dia <= ultimoDiaDe(mes);

  return (
    <>
      <View style={{ gap: espaciado.sm }}>
        <Calendario
          tarjeta="fuera"
          elegidos={[dia]}
          empezarEn={hoy}
          hoy={hoy}
          desde={moverDia(hoy, -UN_ANO)}
          hasta={moverDia(hoy, UN_ANO)}
          alElegir={setDia}
          alVerMes={setMes}
          marcados={{
            dias: [...porDia.keys()],
            decir: (escrito, cual) =>
              t('finanzas.pagos.mes.conAlgo', {
                dia: escrito,
                count: porDia.get(cual)?.length ?? 0,
              }),
          }}
          tintes={(cual) => [
            ...new Set((porDia.get(cual) ?? []).map((una) => TINTE[marcaDe(una)])),
          ]}
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaciado.sm }}>
          {MARCAS.map((marca) => (
            <Insignia
              key={marca}
              texto={t(`finanzas.pagos.mes.marcas.${marca}`)}
              tinte={TINTE[marca]}
            />
          ))}
        </View>
      </View>

      {enElMes ? (
        <Seccion titulo={diaDeLaSemanaLegible(dia, i18n.language)}>
          {deEse.length === 0 ? (
            <Texto tono="secundario">{t('finanzas.pagos.mes.nadaEseDia')}</Texto>
          ) : (
            <GrupoFilas>
              {deEse.map((vez) => (
                <FilaDeVez
                  key={vez.compromiso.id}
                  vez={vez}
                  {...(vez.estado === 'saltada' ? {} : { alPagar: () => alPagar(vez) })}
                />
              ))}
            </GrupoFilas>
          )}
        </Seccion>
      ) : null}

      <Seccion titulo={t('finanzas.pagos.mes.enTotal')}>
        <Superficie separacion="sm">
          {MARCAS.map((marca) => {
            const suyas = veces.filter((una) => una.estado !== 'saltada' && marcaDe(una) === marca);
            // Lo recibido no es «pagado»: se dice aparte de lo que falta.
            const deLaMarca =
              marca === 'hecho'
                ? suyas.filter(({ compromiso }) => compromiso.de !== 'ingreso')
                : suyas;
            return (
              <View
                key={marca}
                accessible
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  columnGap: espaciado.md,
                }}
              >
                <Texto tono="secundario">{t(`finanzas.pagos.mes.total.${marca}`)}</Texto>
                <Texto nivel="boton">
                  {deLaMarca.length === 0 ? t('finanzas.pagos.mes.nada') : suma(deLaMarca)}
                </Texto>
              </View>
            );
          })}
        </Superficie>
      </Seccion>
    </>
  );
}
