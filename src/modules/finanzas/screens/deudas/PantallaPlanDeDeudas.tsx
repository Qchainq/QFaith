// Por dónde salir de las deudas: las dos formas más conocidas, con las cifras de la persona.
//
// No se dice cuál es mejor. Una se nota antes, la otra sale más barata, y la que sirve es la que
// uno va a seguir.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { AvisoPulsable } from '@shared/components/AvisoPulsable';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { falloDeLoUltimo } from '@shared/errores/fallos';

import { CampoDinero } from '../../components/CampoDinero';
import { CurvaDelPlan } from '../../components/deudas/CurvaDelPlan';
import { NoBaja } from '../../components/deudas/NoBaja';
import { QueSeSupone } from '../../components/deudas/QueSeSupone';
import { UnMetodo } from '../../components/deudas/UnMetodo';
import { useCuantoDura } from '../../hooks/useCuantoDura';
import { useDinero } from '../../hooks/useDinero';
import { useCambiarAjustes } from '../../hooks/useFinanzas';
import { claveDe } from '../../models/clave';
import { METODOS_DE_PAGO, type Deuda, type MetodoDePago } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import {
  diferenciaEntre,
  extraEn,
  laQueTocaAhora,
  planDe,
  saldoDe,
} from '../../use-cases/comoVaLaDeuda';
import { aOjo, porMoneda } from '../../use-cases/porMoneda';

const losNombres = (deudas: readonly Deuda[]): string =>
  deudas.map(({ acreedor }) => acreedor).join(', ');

export function PantallaPlanDeDeudas() {
  const { t } = useTranslation();
  const { finanzas, libro, ir, volver, sitioDe } = useEnFinanzas();
  const { dinero } = useDinero();
  const cuantoDura = useCuantoDura();
  const cambiarAjustes = useCambiarAjustes();
  const { ajustes, deudas } = finanzas;

  const monedas = porMoneda(
    deudas
      .filter((una) => saldoDe(libro, una) > 0)
      .map((una) => ({ moneda: una.moneda, valor: saldoDe(libro, una) })),
    ajustes.moneda,
  ).map(({ moneda }) => moneda);
  const [elegida, setElegida] = useState(monedas[0] ?? ajustes.moneda);
  const moneda = monedas.includes(elegida) ? elegida : (monedas[0] ?? ajustes.moneda);
  const esLaSuya = moneda === ajustes.moneda;
  const guardado = extraEn(ajustes, moneda);
  const [escrito, setEscrito] = useState<number | null>(guardado === 0 ? null : guardado);
  const extra = escrito ?? 0;

  const plan = useMemo(
    () => planDe({ deudas }, libro, moneda, extra),
    [deudas, libro, moneda, extra],
  );
  const { metodo } = ajustes;
  const guardar = (cual: MetodoDePago): void =>
    cambiarAjustes.mutate((los) => ({
      ...los,
      metodo: cual,
      ...(esLaSuya ? { extra } : {}),
    }));

  const nombres = new Map(plan.deudas.map(({ id, acreedor }) => [id, acreedor]));
  const variasDeudas = plan.deudas.length > 1;
  const diferencia = diferenciaEntre(plan);
  const primera = metodo === null ? null : laQueTocaAhora(plan, metodo, libro);

  if (plan.deudas.length === 0) {
    return (
      <PantallaBase titulo={t('finanzas.deudas.plan.titulo')} alVolver={volver}>
        <EstadoVacio
          icono="organizar"
          tinte="oliva"
          titulo={t('finanzas.deudas.lista.nadaPorPagar')}
          mensaje={t('finanzas.deudas.plan.sinDeudas')}
          loTuyo
        />
      </PantallaBase>
    );
  }

  return (
    <PantallaBase
      titulo={t('finanzas.deudas.plan.titulo')}
      alVolver={volver}
      fallo={falloDeLoUltimo([cambiarAjustes, 'errores.cambio'])}
    >
      <Desplazable separacion="ml" sitio={sitioDe('planDeDeudas')}>
        <Texto tono="secundario">{t('finanzas.deudas.plan.intro')}</Texto>
        {monedas.length < 2 ? null : (
          <Opciones
            titulo={t('finanzas.pagos.escribir.moneda')}
            opciones={monedas.map((una) => ({
              valor: una,
              etiqueta: una,
              nombre: t(`finanzas.monedas.${una}`),
            }))}
            valor={moneda}
            alElegir={(una) => {
              const suyo = extraEn(ajustes, una);
              setElegida(una);
              setEscrito(suyo === 0 ? null : suyo);
            }}
          />
        )}
        <Superficie separacion="md">
          <Texto>
            {t('finanzas.deudas.plan.deDondeSale', {
              saldo: dinero(plan.saldo, moneda),
              cuotas: dinero(plan.enCuotas, moneda),
            })}
          </Texto>
          <CampoDinero
            etiqueta={t('finanzas.deudas.plan.extra')}
            ayuda={t(
              esLaSuya ? 'finanzas.deudas.plan.extraAyuda' : 'finanzas.deudas.plan.extraDePrueba',
            )}
            valor={escrito}
            moneda={moneda}
            opcional
            alCambiar={setEscrito}
          />
          {metodo === null || !esLaSuya || extra === guardado ? null : (
            <Boton
              compacto
              variante="secundario"
              etiqueta={t('finanzas.deudas.plan.guardarExtra')}
              cargando={cambiarAjustes.isPending}
              onPress={() => guardar(metodo)}
            />
          )}
        </Superficie>

        {plan.noBajan.length === 0 ? null : (
          <NoBaja
            texto={t('finanzas.deudas.noBaja.enVarias', {
              count: plan.noBajan.length,
              nombres: losNombres(plan.noBajan),
            })}
          />
        )}
        {plan.sinCuota[0] === undefined ? null : (
          <AvisoPulsable
            icono="editar"
            tinte="marino"
            texto={t('finanzas.deudas.plan.sinCuota', { nombres: losNombres(plan.sinCuota) })}
            alPulsar={() =>
              ir({
                nombre: 'escribir',
                clave: claveDe('deuda', { id: plan.sinCuota[0]?.id ?? null }),
              })
            }
          />
        )}
        {plan.sinTasa[0] === undefined ? null : (
          <AvisoPulsable
            icono="editar"
            tinte="marino"
            texto={t('finanzas.deudas.plan.sinTasa', { nombres: losNombres(plan.sinTasa) })}
            alPulsar={() =>
              ir({
                nombre: 'escribir',
                clave: claveDe('deuda', { id: plan.sinTasa[0]?.id ?? null }),
              })
            }
          />
        )}

        <UnMetodo cual="comoAhora" va={plan.comoAhora} moneda={moneda} nombres={nombres} />
        {variasDeudas ? (
          METODOS_DE_PAGO.map((cual) => (
            <UnMetodo
              key={cual}
              cual={cual}
              va={plan[cual]}
              moneda={moneda}
              nombres={nombres}
              elegir={{
                elegido: metodo === cual,
                trabajando: cambiarAjustes.isPending,
                alElegir: () => guardar(cual),
              }}
            />
          ))
        ) : extra > 0 ? (
          <UnMetodo cual="juntas" va={plan.bola} moneda={moneda} nombres={nombres} />
        ) : null}
        {variasDeudas ? null : (
          <Texto nivel="nota" tono="secundario">
            {t('finanzas.deudas.plan.unaSola')}
          </Texto>
        )}

        {!variasDeudas || diferencia === null ? null : (
          <Aviso
            icono="comparar"
            titulo={t('finanzas.deudas.plan.diferencia.titulo')}
            texto={
              diferencia.menosIntereses === 0 && diferencia.laPrimeraAntes === 0
                ? t('finanzas.deudas.plan.diferencia.ninguna')
                : diferencia.laPrimeraAntes === 0
                  ? t('finanzas.deudas.plan.diferencia.soloIntereses', {
                      valor: dinero(aOjo(diferencia.menosIntereses), moneda),
                    })
                  : diferencia.menosIntereses === 0
                    ? t('finanzas.deudas.plan.diferencia.soloAntes', {
                        tiempo: cuantoDura(diferencia.laPrimeraAntes),
                      })
                    : t('finanzas.deudas.plan.diferencia.lasDos', {
                        valor: dinero(aOjo(diferencia.menosIntereses), moneda),
                        tiempo: cuantoDura(diferencia.laPrimeraAntes),
                      })
            }
          />
        )}

        {metodo === null || primera === null || !variasDeudas ? null : (
          <Superficie tinte="oliva" separacion="sm">
            <Texto nivel="boton" accessibilityRole="header">
              {t('finanzas.deudas.plan.esteMes.titulo')}
            </Texto>
            <Texto>
              {t('finanzas.deudas.plan.esteMes.minimos', {
                valor: dinero(plan.enCuotas, moneda),
              })}
            </Texto>
            <Texto>
              {extra === 0
                ? t('finanzas.deudas.plan.esteMes.siSobra', { nombre: primera.acreedor })
                : t('finanzas.deudas.plan.esteMes.extra', {
                    valor: dinero(extra, moneda),
                    nombre: primera.acreedor,
                  })}
            </Texto>
            <Boton
              compacto
              variante="secundario"
              icono="bajar"
              etiqueta={t('finanzas.deudas.plan.esteMes.abonar', { nombre: primera.acreedor })}
              onPress={() =>
                ir({
                  nombre: 'escribir',
                  clave: claveDe('movimiento', { como: 'pago', sobre: primera.id }),
                })
              }
            />
          </Superficie>
        )}
        {metodo === null || plan[metodo].meses === null ? null : (
          <CurvaDelPlan curva={plan[metodo].curva} moneda={moneda} />
        )}

        <QueSeSupone />
        <GrupoFilas>
          <Fila
            icono="lectura"
            tinte="marino"
            titulo={t('finanzas.deudas.lista.leccion')}
            detalle={t('finanzas.deudas.lista.leccionDetalle')}
            alPulsar={() => ir({ nombre: 'tema', tema: 'deudas' })}
          />
        </GrupoFilas>
      </Desplazable>
    </PantallaBase>
  );
}
