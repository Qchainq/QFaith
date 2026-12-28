// Los grupos de la iglesia: pedir entrar, y salir.
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { Renglon } from '@shared/components/Renglon';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';

import type { Grupo } from '../models/iglesia';
import type { AccionDeIglesia } from '../use-cases/gestionIglesia';

export interface PropsGruposDeIglesia {
  readonly grupos: readonly Grupo[];
  readonly trabajando: boolean;
  readonly alHacer: (accion: AccionDeIglesia) => void;
}

export function GruposDeIglesia({ grupos, trabajando, alHacer }: PropsGruposDeIglesia) {
  const { t } = useTranslation();
  if (grupos.length === 0) return null;

  return (
    <Seccion titulo={t('iglesia.grupos.titulo')}>
      {grupos.map(({ id, nombre, descripcion, tipo, mio }) => (
        <Superficie key={id} relleno="md" separacion="xs">
          <Renglon
            icono="iglesia"
            tinte={mio?.dentro === true ? 'oliva' : 'dorado'}
            titulo={nombre}
            detalle={t(`iglesia.grupos.tipos.${tipo}`)}
          />
          {descripcion === null ? null : (
            <Texto nivel="nota" tono="secundario">
              {descripcion}
            </Texto>
          )}
          {mio === null ? (
            <Boton
              variante="secundario"
              etiqueta={t('iglesia.grupos.pedir')}
              accessibilityHint={nombre}
              onPress={() => alHacer({ hacer: 'pedirGrupo', grupoId: id })}
              deshabilitado={trabajando}
            />
          ) : mio.dentro ? (
            <BotonConPregunta
              etiqueta={t('iglesia.grupos.salir')}
              pregunta={t('iglesia.grupos.salirQuePasa')}
              confirmar={t('iglesia.grupos.salirSi')}
              alConfirmar={() => alHacer({ hacer: 'salirDelGrupo', membresiaId: mio.membresiaId })}
              deshabilitado={trabajando}
            />
          ) : (
            <>
              <Texto nivel="nota" tono="secundario">
                {t('iglesia.grupos.pedido')}
              </Texto>
              <Boton
                variante="texto"
                etiqueta={t('iglesia.retirarSolicitud')}
                onPress={() => alHacer({ hacer: 'salirDelGrupo', membresiaId: mio.membresiaId })}
                deshabilitado={trabajando}
              />
            </>
          )}
        </Superficie>
      ))}
    </Seccion>
  );
}
