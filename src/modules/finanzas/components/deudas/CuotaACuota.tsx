// La tabla de amortización: de cada cuota, cuánto se va en intereses, cuánto baja la deuda y cuánto
// queda. En renglones y no en columnas: en un teléfono, cinco columnas de cifras no se leen.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BarraDeProgreso } from '@shared/components/BarraDeProgreso';
import { Boton } from '@shared/components/Boton';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { fechaBreve } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDinero } from '../../hooks/useDinero';
import type { Deuda } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { tablaDe } from '../../use-cases/planDeDeudas';
import { aOjo } from '../../use-cases/porMoneda';

const DE_ENTRADA = 4;
const CADA_VEZ = 12;

export interface PropsCuotaACuota {
  readonly deuda: Deuda;
  readonly saldo: number;
  /** El día de la próxima cuota. */
  readonly desde: string;
  /** Cuántas se habían pagado: la primera de la tabla es la siguiente. */
  readonly pagadas: number;
}

export function CuotaACuota({ deuda, saldo, desde, pagadas }: PropsCuotaACuota) {
  const { t, i18n } = useTranslation();
  const { espaciado, colores } = useTema();
  const { hoy } = useEnFinanzas();
  const { dinero } = useDinero();
  const [cuantas, setCuantas] = useState(DE_ENTRADA);
  const filas = tablaDe(deuda, saldo, desde);
  const ultima = filas.at(-1);
  if (ultima === undefined) return null;
  const { moneda } = deuda;
  const intereses = filas.reduce((total, { interes }) => total + interes, 0);
  const cifra = (valor: number): string => dinero(valor, moneda);

  return (
    <Seccion
      titulo={t('finanzas.deudas.tabla.titulo')}
      descripcion={
        ultima.queda > 0
          ? // Más de veinte años de cuotas: no se enseña el final de lo que no cabe.
            t('finanzas.deudas.tabla.muyLarga')
          : ultima.dia === null
            ? t('finanzas.deudas.tabla.resumenSinDia', {
                count: filas.length,
                intereses: cifra(aOjo(intereses)),
              })
            : t('finanzas.deudas.tabla.resumen', {
                count: filas.length,
                dia: fechaBreve(ultima.dia, i18n.language, hoy),
                intereses: cifra(aOjo(intereses)),
              })
      }
    >
      <Superficie separacion="md">
        {filas.slice(0, cuantas).map(({ numero, dia, cuota, interes, capital, queda }) => {
          const titulo = t('finanzas.deudas.tabla.cuota', { numero: pagadas + numero });
          return (
            <View
              key={numero}
              accessible
              style={{
                gap: espaciado.xs,
                paddingBottom: espaciado.sm,
                borderBottomWidth: 1,
                borderBottomColor: colores.separador,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  columnGap: espaciado.md,
                }}
              >
                <Texto nivel="boton">
                  {dia === null ? titulo : `${titulo} · ${fechaBreve(dia, i18n.language, hoy)}`}
                </Texto>
                <Texto nivel="boton">{cifra(cuota)}</Texto>
              </View>
              <BarraDeProgreso
                fina
                etiqueta={t('finanzas.deudas.tabla.loQueBaja')}
                parte={cuota === 0 ? 0 : capital / cuota}
              />
              <Texto nivel="nota" tono="secundario">
                {t('finanzas.deudas.tabla.detalle', {
                  capital: cifra(capital),
                  interes: cifra(interes),
                  queda: cifra(queda),
                })}
              </Texto>
            </View>
          );
        })}
        {filas.length <= cuantas ? null : (
          <Boton
            variante="texto"
            etiqueta={t('finanzas.deudas.tabla.verMas', {
              count: Math.min(CADA_VEZ, filas.length - cuantas),
            })}
            onPress={() => setCuantas(cuantas + CADA_VEZ)}
          />
        )}
        <Texto nivel="pie" tono="secundario">
          {t(
            deuda.tipo === 'tarjeta'
              ? 'finanzas.deudas.tabla.suponeTarjeta'
              : 'finanzas.deudas.tabla.supone',
          )}
        </Texto>
      </Superficie>
    </Seccion>
  );
}
