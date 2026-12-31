// ¿Cómo estás ahora? Tres respuestas del mismo tamaño, ninguna mejor que otra, y se puede no
// decir nada. No es una medida: decide solo con qué se cierra este rato.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Tramo } from '@shared/components/Desplazable';
import { Elecciones } from '@shared/components/Elecciones';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { DESPUES, type Despues } from '../../models/pulso';
import { Aparece } from './Aparece';
import { ParaNoEstarASolas } from './ParaNoEstarASolas';

export interface PropsPasoDespues {
  readonly despues: Despues | null;
  readonly alResponder: (despues: Despues) => void;
  readonly alHablar: () => void;
  readonly alAbrirMiProceso?: (() => void) | undefined;
  readonly alEscribir?: (() => void) | undefined;
}

export function PasoDespues({
  despues,
  alResponder,
  alHablar,
  alAbrirMiProceso,
  alEscribir,
}: PropsPasoDespues) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  return (
    <View style={{ flexGrow: 1, justifyContent: 'center', gap: espaciado.lg }}>
      <Texto
        nivel="tituloPrincipal"
        serif
        accessibilityRole="header"
        style={{ textAlign: 'center' }}
      >
        {t('pulso.ahora.pregunta')}
      </Texto>
      <Elecciones
        titulo={t('pulso.ahora.cual')}
        opciones={DESPUES.map((valor) => ({ valor, titulo: t(`pulso.ahora.opciones.${valor}`) }))}
        valor={despues}
        alElegir={alResponder}
      />
      {despues === null ? null : (
        // Con la clave: la de otra respuesta vuelve a aparecer, y se trae a la vista.
        <Tramo key={despues} seTrae>
          <Aparece>
            <Superficie separacion="md">
              <View accessibilityLiveRegion="polite" style={{ gap: espaciado.xs }}>
                <Texto nivel="subtitulo" serif>
                  {t(`pulso.ahora.respuesta.${despues}.titulo`)}
                </Texto>
                <Texto tono="secundario">{t(`pulso.ahora.respuesta.${despues}.texto`)}</Texto>
              </View>
              {despues === 'pesa' ? (
                <ParaNoEstarASolas alHablar={alHablar} alAbrirMiProceso={alAbrirMiProceso} />
              ) : alEscribir === undefined ? null : (
                <Boton
                  variante="secundario"
                  icono="diario"
                  etiqueta={t('pulso.recorrido.enElDiario')}
                  onPress={alEscribir}
                />
              )}
            </Superficie>
          </Aparece>
        </Tramo>
      )}
    </View>
  );
}
