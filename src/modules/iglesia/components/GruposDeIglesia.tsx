// Los grupos de la iglesia: pedir entrar, y salir.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { CajaPunteada } from '@shared/components/CajaPunteada';
import type { NombreIcono } from '@shared/components/Icono';
import { Insignia } from '@shared/components/Insignia';
import { Renglon } from '@shared/components/Renglon';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

import type { Grupo, TipoGrupo } from '../models/iglesia';
import type { AccionDeIglesia } from '../use-cases/gestionIglesia';

export interface PropsGruposDeIglesia {
  readonly grupos: readonly Grupo[];
  readonly trabajando: boolean;
  readonly alHacer: (accion: AccionDeIglesia) => void;
}

const ASPECTO: Readonly<Record<TipoGrupo, { icono: NombreIcono; tinte: NombreTinte }>> = {
  grupo: { icono: 'iglesia', tinte: 'arcilla' },
  ministerio: { icono: 'servicio', tinte: 'dorado' },
  mentoria: { icono: 'perfil', tinte: 'azul' },
  discipulado: { icono: 'planes', tinte: 'oliva' },
  escuela: { icono: 'biblia', tinte: 'azul' },
};

export function GruposDeIglesia({ grupos, trabajando, alHacer }: PropsGruposDeIglesia) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  if (grupos.length === 0) return <CajaPunteada texto={t('iglesia.grupos.ninguno')} />;

  return grupos.map(({ id, nombre, descripcion, tipo, mio }) => (
    <Superficie key={id} relleno="md" separacion="sm">
      {/* La línea trae su aire, y el de la tarjeta ya basta. */}
      <View style={{ marginVertical: -espaciado.sm }}>
        <Renglon
          {...ASPECTO[tipo]}
          titulo={nombre}
          detalle={t(`iglesia.grupos.tipos.${tipo}`)}
          {...(mio?.dentro === true
            ? { fin: <Insignia tinte="oliva" texto={t('iglesia.grupos.dentro')} /> }
            : {})}
        />
      </View>
      {descripcion === null || descripcion === '' ? null : <Texto>{descripcion}</Texto>}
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
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: espaciado.sm,
          }}
        >
          <View>
            <Insignia tinte="neutro" texto={t('iglesia.esperando')} />
          </View>
          <Boton
            compacto
            variante="texto"
            etiqueta={t('iglesia.retirarSolicitud')}
            accessibilityHint={nombre}
            onPress={() => alHacer({ hacer: 'salirDelGrupo', membresiaId: mio.membresiaId })}
            deshabilitado={trabajando}
          />
        </View>
      )}
    </Superficie>
  ));
}
