// Dónde está el dinero: cada cuenta con su saldo, y lo que suman.
//
// Las de ahorro van aparte y las cerradas, plegadas. Todo es lo que se ha apuntado aquí, y se dice.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Pareja } from '@shared/components/Pareja';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { FilasDeCuentas } from '../../components/cuentas/FilasDeCuentas';
import { TotalDeCuentas } from '../../components/cuentas/TotalDeCuentas';
import { Ilegibles } from '../../components/pagos/Ilegibles';
import { claveDe } from '../../models/clave';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { repartirCuentas } from '../../use-cases/lasCuentas';

export function PantallaCuentas() {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { finanzas, libro, monedas, ir, volver, sitioDe } = useEnFinanzas();
  const [conCerradas, setConCerradas] = useState(false);
  const { abiertas, cerradas } = repartirCuentas(finanzas, libro, monedas);
  const cuantas = finanzas.cuentas.length - cerradas.length;
  const nueva = (): void => ir({ nombre: 'escribir', clave: claveDe('cuenta') });

  return (
    <PantallaBase
      titulo={t('finanzas.cuentas.titulo')}
      descripcion={t('finanzas.cuentas.lema')}
      alVolver={volver}
      botones={
        finanzas.cuentas.length === 0
          ? []
          : [{ icono: 'anadir', etiqueta: t('finanzas.cuentas.nueva'), alPulsar: nueva }]
      }
    >
      <Desplazable separacion="lg" sitio={sitioDe('cuentas')}>
        <Ilegibles />
        {finanzas.cuentas.length === 0 ? (
          <EstadoVacio
            loTuyo
            icono="banco"
            tinte="oliva"
            titulo={t('finanzas.cuentas.vacio.titulo')}
            mensaje={t('finanzas.cuentas.vacio.mensaje')}
          >
            <Boton etiqueta={t('finanzas.cuentas.vacio.crear')} onPress={nueva} />
          </EstadoVacio>
        ) : null}

        {abiertas.map((suyas) => (
          <View key={suyas.moneda} style={{ gap: espaciado.lg }}>
            <TotalDeCuentas suyas={suyas} conMoneda={abiertas.length > 1} />
            {suyas.paraUsar.length === 0 ? null : (
              <Seccion titulo={t('finanzas.cuentas.paraUsar')}>
                <FilasDeCuentas cuentas={suyas.paraUsar} />
              </Seccion>
            )}
            {suyas.paraGuardar.length === 0 ? null : (
              <Seccion titulo={t('finanzas.cuentas.paraGuardar')}>
                <FilasDeCuentas cuentas={suyas.paraGuardar} />
              </Seccion>
            )}
          </View>
        ))}

        {cuantas < 2 ? (
          cuantas === 0 ? null : (
            <Boton
              variante="secundario"
              icono="anadir"
              etiqueta={t('finanzas.cuentas.otra')}
              onPress={nueva}
            />
          )
        ) : (
          <Pareja>
            <Boton
              variante="secundario"
              icono="traspaso"
              etiqueta={t('finanzas.cuentas.traspaso')}
              onPress={() =>
                ir({ nombre: 'escribir', clave: claveDe('movimiento', { como: 'traspaso' }) })
              }
            />
            <Boton
              variante="secundario"
              icono="anadir"
              etiqueta={t('finanzas.cuentas.nueva')}
              onPress={nueva}
            />
          </Pareja>
        )}

        {cerradas.length === 0 ? null : (
          <View style={{ gap: espaciado.sm }}>
            <Boton
              variante="texto"
              icono={conCerradas ? 'plegar' : 'desplegar'}
              etiqueta={t('finanzas.cuentas.cerradas', { count: cerradas.length })}
              onPress={() => setConCerradas(!conCerradas)}
            />
            {conCerradas ? <FilasDeCuentas cuentas={cerradas} /> : null}
          </View>
        )}
        {finanzas.cuentas.length === 0 ? null : (
          <Texto nivel="pie" tono="secundario" style={{ textAlign: 'center' }}>
            {t('finanzas.cuentas.loApuntado')}
          </Texto>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
