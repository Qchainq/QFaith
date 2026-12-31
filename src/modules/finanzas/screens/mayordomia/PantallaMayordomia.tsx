// La mayordomía: por qué está aquí, por dónde empezar, los diez temas y las lecciones de ahorro.
//
// Lo que el dinero no dice de nadie va arriba y no en una nota al pie: es lo primero que hay que
// tener claro antes de juntar la Biblia con las cuentas.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Desplazable, Tramo } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { TarjetaDestacada } from '@shared/components/TarjetaDestacada';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { FilasDeTemas } from '../../components/mayordomia/FilasDeTemas';
import { LECCIONES, TEMAS } from '../../models/temas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { temaParaAhora } from '../../use-cases/quePuedesHacer';

export function PantallaMayordomia() {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { finanzas, libro, ir, volver, sitioDe } = useEnFinanzas();
  const paraAhora = temaParaAhora(finanzas, libro);
  const haLeido = TEMAS.some(({ id }) => finanzas.ajustes.leidos.includes(id));
  return (
    <PantallaBase
      titulo={t('finanzas.mayordomia.titulo')}
      descripcion={t('finanzas.mayordomia.descripcion')}
      alVolver={volver}
    >
      <Desplazable separacion="lg" sitio={sitioDe('mayordomia')}>
        <Tramo style={{ gap: espaciado.sm }}>
          <Texto nivel="tituloSecundario" serif accessibilityRole="header">
            {t('finanzas.mayordomia.porQue.titulo')}
          </Texto>
          <Texto>{t('finanzas.mayordomia.porQue.texto')}</Texto>
        </Tramo>
        <Aviso
          tinte="dorado"
          icono="luz"
          titulo={t('finanzas.mayordomia.loQueNoDice.titulo')}
          texto={t('finanzas.mayordomia.loQueNoDice.texto')}
        />
        {paraAhora === null ? null : (
          <Seccion
            titulo={t(`finanzas.mayordomia.paraAhora.${haLeido ? 'seguir' : 'empezar'}`)}
            {...(paraAhora.porque === null
              ? {}
              : { descripcion: t(`finanzas.mayordomia.paraAhora.porque.${paraAhora.porque}`) })}
          >
            <TarjetaDestacada
              titulo={t(`finanzas.mayordomia.temas.${paraAhora.id}.titulo`)}
              detalle={t(`finanzas.mayordomia.temas.${paraAhora.id}.resumen`)}
              alPulsar={() => ir({ nombre: 'tema', tema: paraAhora.id })}
            />
          </Seccion>
        )}
        <Seccion
          titulo={t('finanzas.mayordomia.temasTitulo')}
          descripcion={t('finanzas.mayordomia.temasDescripcion')}
        >
          <FilasDeTemas de="temas" unos={TEMAS} />
        </Seccion>
        <Seccion
          titulo={t('finanzas.mayordomia.leccionesTitulo')}
          descripcion={t('finanzas.mayordomia.leccionesDescripcion')}
        >
          <FilasDeTemas de="lecciones" unos={LECCIONES} />
        </Seccion>
      </Desplazable>
    </PantallaBase>
  );
}
