// Un tema entero, en sus cuatro partes: La Palabra, Comprensión, Educación y Aplicación.
import { useTranslation } from 'react-i18next';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';

import { LECCIONES, type Tema } from '../../models/temas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { temaSiguiente } from '../../use-cases/quePuedesHacer';
import { EjemploDeDeuda } from './EjemploDeDeuda';
import { FilasDeTemas } from './FilasDeTemas';
import { LaPalabra } from './LaPalabra';
import { MarcoDeLectura } from './MarcoDeLectura';
import { Puntos } from './Puntos';
import { QuePuedesHacer } from './QuePuedesHacer';

export function UnTema({ tema }: { readonly tema: Tema }) {
  const { t } = useTranslation();
  const { finanzas, afuera } = useEnFinanzas();
  const { id, pasaje, puntos } = tema;
  const siguiente = temaSiguiente(id, finanzas.ajustes.leidos);
  const textos = `finanzas.mayordomia.temas.${id}`;
  return (
    <MarcoDeLectura
      id={id}
      titulo={t(`finanzas.mayordomia.temas.${id}.titulo`)}
      resumen={t(`finanzas.mayordomia.temas.${id}.resumen`)}
      siguiente={
        siguiente === null
          ? null
          : { id: siguiente, titulo: t(`finanzas.mayordomia.temas.${siguiente}.titulo`) }
      }
    >
      <LaPalabra tema={tema} />

      <Seccion
        titulo={t('finanzas.mayordomia.partes.comprension.titulo')}
        descripcion={t('finanzas.mayordomia.partes.comprension.descripcion')}
      >
        <Puntos
          puntos={[
            {
              id: 'contexto',
              titulo: t('finanzas.mayordomia.elContexto'),
              texto: t(`${textos}.contexto`),
            },
            {
              id: 'lectura',
              titulo: t('finanzas.mayordomia.comoLeerlo'),
              texto: t(`${textos}.lectura`),
            },
          ]}
        />
      </Seccion>

      <Seccion
        titulo={t('finanzas.mayordomia.partes.educacion.titulo')}
        descripcion={t('finanzas.mayordomia.partes.educacion.descripcion')}
      >
        <Puntos
          puntos={puntos.map((punto) => ({
            id: punto,
            titulo: t(`${textos}.puntos.${punto}.titulo`),
            texto: t(`${textos}.puntos.${punto}.texto`),
          }))}
        />
        {id === 'deudas' ? <EjemploDeDeuda /> : null}
      </Seccion>

      <QuePuedesHacer de={id} intro={t(`${textos}.aplicacion`)} />

      {id === 'ahorro' ? (
        <Seccion titulo={t('finanzas.mayordomia.leccionesTitulo')}>
          <FilasDeTemas de="lecciones" unos={LECCIONES} />
        </Seccion>
      ) : null}

      <Seccion titulo={t('finanzas.mayordomia.llevarlo.titulo')}>
        <GrupoFilas>
          <Fila
            icono="diario"
            tinte="azul"
            titulo={t('finanzas.mayordomia.llevarlo.reflexion')}
            detalle={t('finanzas.mayordomia.llevarlo.reflexionDetalle')}
            alPulsar={() => afuera({ a: 'reflexion', pasaje })}
          />
          <Fila
            icono="oracion"
            tinte="arcilla"
            titulo={t('finanzas.mayordomia.llevarlo.oracion')}
            detalle={t('finanzas.mayordomia.llevarlo.oracionDetalle')}
            alPulsar={() => afuera({ a: 'oracion' })}
          />
        </GrupoFilas>
      </Seccion>
    </MarcoDeLectura>
  );
}
