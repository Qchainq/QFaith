// Todo lo que vuelve: lo que se paga, lo que se recibe, y de dónde salen las cuotas y lo apartado.
import { useTranslation } from 'react-i18next';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { repeticionLegible } from '@shared/services/contenido/agenda';

import { useDinero } from '../../hooks/useDinero';
import type { Fijo } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { compromisosDe } from '../../use-cases/pagos';
import { ASPECTO_DE_AHORRO, ASPECTO_DE_DEUDA } from '../aspecto';
import { aspectoDeFijo } from './aspectoDeVez';

export function LoFijo({ alEscribir }: { readonly alEscribir: (de: Fijo['de']) => void }) {
  const { t, i18n } = useTranslation();
  const { finanzas, libro, ir } = useEnFinanzas();
  const { dinero } = useDinero();

  const otros = compromisosDe(finanzas, libro).filter(
    ({ de }) => de === 'cuota' || de === 'aporte',
  );
  const deLosFijos = (de: Fijo['de']) =>
    finanzas.fijos
      .filter((uno) => uno.de === de)
      // En pausa, al final: siguen ahí, pero no son lo de ahora.
      .sort(
        (uno, otro) =>
          Number(uno.enPausa) - Number(otro.enPausa) || uno.nombre.localeCompare(otro.nombre),
      );
  const cadaCuanto = ({ repeticion, primera }: Fijo['cuando']): string =>
    repeticion === null
      ? t('finanzas.cuando.unaVez')
      : repeticionLegible(t, i18n.language, repeticion, primera);
  const cuanto = (valor: number | null, moneda: Fijo['moneda']) =>
    valor === null ? t('finanzas.pagos.fila.sinSaber') : dinero(valor, moneda);

  return (
    <>
      {(['pago', 'ingreso'] as const).map((de) => {
        const suyos = deLosFijos(de);
        return (
          <Seccion
            key={de}
            titulo={t(`finanzas.pagos.fijos.${de}`)}
            accion={{
              icono: 'anadir',
              etiqueta: t('finanzas.pagos.fijos.anadir'),
              nombre: t(de === 'pago' ? 'finanzas.pagos.anadir' : 'finanzas.pagos.anadirIngreso'),
              alPulsar: () => alEscribir(de),
            }}
          >
            {suyos.length === 0 ? (
              <Texto tono="secundario">{t(`finanzas.pagos.fijos.sin.${de}`)}</Texto>
            ) : (
              <GrupoFilas>
                {suyos.map((uno) => (
                  <Fila
                    key={uno.id}
                    {...aspectoDeFijo(uno)}
                    titulo={uno.nombre}
                    detalle={
                      uno.enPausa ? t('finanzas.pagos.fijos.enPausa') : cadaCuanto(uno.cuando)
                    }
                    detalleEnElNombre
                    valor={cuanto(uno.valor, uno.moneda)}
                    alPulsar={() => ir({ nombre: 'pago', id: uno.id })}
                  />
                ))}
              </GrupoFilas>
            )}
          </Seccion>
        );
      })}
      {otros.length === 0 ? null : (
        <Seccion
          titulo={t('finanzas.pagos.fijos.deOtroSitio')}
          descripcion={t('finanzas.pagos.fijos.deOtroSitioDetalle')}
        >
          <GrupoFilas>
            {otros.map(({ id, de, nombre, cuando, valor, moneda }) => {
              const aspecto =
                de === 'cuota'
                  ? ASPECTO_DE_DEUDA[finanzas.deudas.find((una) => una.id === id)?.tipo ?? 'otra']
                  : ASPECTO_DE_AHORRO[
                      finanzas.ahorros.find((uno) => uno.id === id)?.para ?? 'otro'
                    ];
              return (
                <Fila
                  key={id}
                  {...aspecto}
                  titulo={nombre}
                  detalle={cadaCuanto(cuando)}
                  detalleEnElNombre
                  valor={cuanto(valor, moneda)}
                  alPulsar={() => ir({ nombre: de === 'cuota' ? 'deuda' : 'ahorro', id })}
                />
              );
            })}
          </GrupoFilas>
        </Seccion>
      )}
    </>
  );
}
