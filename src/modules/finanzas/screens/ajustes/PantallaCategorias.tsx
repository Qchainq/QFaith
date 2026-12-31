// Las categorías a la manera de cada quien: poner las suyas, y esconder las que no use.
//
// Nada de esto cambia lo ya apuntado. Una categoría retirada o escondida deja de ofrecerse, y sus
// movimientos la siguen teniendo.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Interruptor } from '@shared/components/Interruptor';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Segmentos } from '@shared/components/Segmentos';
import { Texto } from '@shared/components/Texto';
import { falloDeLoUltimo } from '@shared/errores/fallos';

import { HojaDeCategoria } from '../../components/ajustes/HojaDeCategoria';
import { aspectoDeCategoria } from '../../components/aspecto';
import { useCambiarAjustes } from '../../hooks/useFinanzas';
import type { CategoriaPropia } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { deSerie, escondiendo, retirando, seEsconde, type De } from '../../use-cases/categorias';

const DE_QUE: readonly De[] = ['gasto', 'ingreso'];

export function PantallaCategorias() {
  const { t } = useTranslation();
  const { finanzas, volver, sitioDe } = useEnFinanzas();
  const { categorias, escondidas } = finanzas.ajustes;
  const cambiar = useCambiarAjustes();
  const [de, setDe] = useState<De>('gasto');
  const [abierta, setAbierta] = useState<CategoriaPropia | 'nueva' | null>(null);
  const suyas = categorias.filter((una) => una.de === de);
  const aLaVista = suyas.filter(({ retirada }) => !retirada);
  const retiradas = suyas.filter(({ retirada }) => retirada);

  return (
    <PantallaBase
      titulo={t('finanzas.ajustes.lasCategorias.titulo')}
      alVolver={volver}
      fallo={falloDeLoUltimo([cambiar, 'errores.cambio'])}
      bajoLaCabecera={
        <Segmentos
          nombre={t('finanzas.ajustes.lasCategorias.de')}
          opciones={DE_QUE.map((valor) => ({
            valor,
            etiqueta: t(`finanzas.ajustes.lasCategorias.${valor}`),
          }))}
          valor={de}
          alElegir={setDe}
        />
      }
      pie={
        abierta === null ? null : (
          <HojaDeCategoria
            de={de}
            categoria={abierta === 'nueva' ? null : abierta}
            alCerrar={() => setAbierta(null)}
          />
        )
      }
    >
      <Desplazable separacion="lg" sitio={sitioDe('categorias')}>
        <Seccion titulo={t('finanzas.ajustes.lasCategorias.tuyas')}>
          {aLaVista.length === 0 ? (
            <Texto tono="secundario">{t('finanzas.ajustes.lasCategorias.sinTuyas')}</Texto>
          ) : (
            <GrupoFilas>
              {aLaVista.map((una) => (
                <Fila
                  key={una.id}
                  {...aspectoDeCategoria(una.id)}
                  titulo={una.nombre}
                  alPulsar={() => setAbierta(una)}
                />
              ))}
            </GrupoFilas>
          )}
          <Boton
            variante="secundario"
            icono="anadir"
            etiqueta={t('finanzas.ajustes.lasCategorias.nueva')}
            onPress={() => setAbierta('nueva')}
          />
        </Seccion>

        <Seccion
          titulo={t('finanzas.ajustes.lasCategorias.deSerie')}
          descripcion={t('finanzas.ajustes.lasCategorias.deSerieDetalle')}
        >
          <GrupoFilas>
            {deSerie(de).map((una) => {
              const comun = { ...aspectoDeCategoria(una) };
              const titulo = t(`finanzas.categorias.${una}`);
              return seEsconde(una) ? (
                <Interruptor
                  key={una}
                  {...comun}
                  etiqueta={titulo}
                  valor={!escondidas.includes(una)}
                  alCambiar={(seVe) => cambiar.mutate(escondiendo(una, !seVe))}
                />
              ) : (
                <Fila
                  key={una}
                  {...comun}
                  titulo={titulo}
                  valor={t('finanzas.ajustes.lasCategorias.siempre')}
                />
              );
            })}
          </GrupoFilas>
        </Seccion>

        {retiradas.length === 0 ? null : (
          <Seccion
            titulo={t('finanzas.ajustes.lasCategorias.retiradas')}
            descripcion={t('finanzas.ajustes.lasCategorias.retiradasDetalle')}
          >
            {retiradas.map(({ id, nombre }) => (
              <Boton
                key={id}
                variante="secundario"
                etiqueta={t('finanzas.ajustes.lasCategorias.recuperar', { nombre })}
                onPress={() => cambiar.mutate(retirando(id, false))}
              />
            ))}
          </Seccion>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
