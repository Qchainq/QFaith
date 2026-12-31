// Qué pasaría con lo que ya se aparta si, además, diera intereses.
//
// La tasa la pone la persona, la que le digan en su banco: la app no propone ninguna ni dice que la
// vaya a haber. Es para ver qué hace el tiempo, y se dice con qué se ha contado.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { CampoTexto } from '@shared/components/CampoTexto';
import { FilaDesplegable } from '@shared/components/FilaDesplegable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDinero } from '../../hooks/useDinero';
import type { Ahorro } from '../../models/finanzas';
import { leerTasa } from '../../use-cases/formularioDeDeuda';
import { alMes, creciendo } from '../../use-cases/interes';

const ANOS = [1, 5, 10] as const;
const MESES_DEL_ANO = 12;

export function SiDieraIntereses({
  ahorro: { moneda, aporte, cuando },
  apartado,
}: {
  readonly ahorro: Ahorro;
  readonly apartado: number;
}) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { dinero } = useDinero();
  const [abierto, setAbierto] = useState(false);
  const [tasa, setTasa] = useState('');
  const leida = leerTasa(tasa);
  const cadaMes = aporte === null ? 0 : alMes(aporte, cuando);
  const curva = creciendo(
    { inicial: Math.max(0, apartado), aporte: cadaMes, tasa: leida ?? 0 },
    Math.max(...ANOS) * MESES_DEL_ANO,
  );
  return (
    <GrupoFilas>
      <FilaDesplegable
        icono="tendencia"
        nombre={t('finanzas.ahorros.crece.titulo')}
        valor={t('finanzas.ahorros.crece.titulo')}
        abierta={abierto}
        alAlternar={() => setAbierto(!abierto)}
      >
        <View style={{ gap: espaciado.md, paddingBottom: espaciado.md }}>
          <CampoTexto
            etiqueta={t('finanzas.ahorros.crece.tasa')}
            ayuda={t('finanzas.ahorros.crece.tasaAyuda')}
            value={tasa}
            onChangeText={setTasa}
            keyboardType="decimal-pad"
            maxLength={7}
            {...(leida === undefined ? { error: t('finanzas.deudas.errores.tasaRara') } : {})}
          />
          {ANOS.map((anos) => {
            const { puesto, total } = curva[anos * MESES_DEL_ANO] ?? { puesto: 0, total: 0 };
            return (
              <View key={anos} accessible>
                <Texto nivel="boton">
                  {t('finanzas.ahorros.crece.enAnos', {
                    count: anos,
                    total: dinero(total, moneda),
                  })}
                </Texto>
                <Texto nivel="nota" tono="secundario">
                  {total === puesto
                    ? t('finanzas.ahorros.crece.sinIntereses')
                    : t('finanzas.ahorros.crece.deEso', {
                        puesto: dinero(puesto, moneda),
                        intereses: dinero(total - puesto, moneda),
                      })}
                </Texto>
              </View>
            );
          })}
          <Texto nivel="pie" tono="secundario">
            {t('finanzas.ahorros.crece.supone', { valor: dinero(cadaMes, moneda) })}
          </Texto>
        </View>
      </FilaDesplegable>
    </GrupoFilas>
  );
}
