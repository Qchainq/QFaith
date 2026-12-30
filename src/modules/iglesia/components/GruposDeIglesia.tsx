// Los grupos de la iglesia: pedir entrar, y salir.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { BotonDeIcono } from '@shared/components/BotonDeIcono';
import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { CajaPunteada } from '@shared/components/CajaPunteada';
import { Insignia } from '@shared/components/Insignia';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { Renglon } from '@shared/components/Renglon';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Grupo } from '../models/iglesia';
import type { AccionDeIglesia } from '../use-cases/gestionIglesia';
import { ASPECTO_DE_GRUPO, useCuandoSeReune } from './deUnGrupo';

export interface PropsGruposDeIglesia {
  readonly grupos: readonly Grupo[];
  readonly trabajando: boolean;
  readonly alHacer: (accion: AccionDeIglesia) => void;
  /** Lo que se hace de vez en cuando con uno, detrás de su «…». */
  readonly alAbrirOpciones: (grupo: Grupo) => void;
}

export function GruposDeIglesia({
  grupos,
  trabajando,
  alHacer,
  alAbrirOpciones,
}: PropsGruposDeIglesia) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const cuandoSeReune = useCuandoSeReune();
  if (grupos.length === 0) return <CajaPunteada texto={t('iglesia.grupos.ninguno')} />;

  return grupos.map((grupo) => {
    const { id, nombre, descripcion, tipo, mio, quienLoLleva } = grupo;
    const cuando = cuandoSeReune(grupo.horario);
    return (
      <Superficie key={id} relleno="md" separacion="sm">
        {/* La línea trae su aire, y el de la tarjeta ya basta. */}
        <View style={{ marginVertical: -espaciado.sm }}>
          <Renglon
            {...ASPECTO_DE_GRUPO[tipo]}
            titulo={nombre}
            detalle={t(`iglesia.grupos.tipos.${tipo}`)}
            fin={
              <BotonDeIcono
                icono="mas"
                etiqueta={t('iglesia.grupos.opciones', { nombre })}
                alPulsar={() => alAbrirOpciones(grupo)}
              />
            }
          />
        </View>
        {mio?.dentro === true ? (
          <View style={{ alignItems: 'flex-start' }}>
            <Insignia tinte="oliva" texto={t('iglesia.grupos.dentro')} />
          </View>
        ) : null}
        {cuando === null ? null : (
          <NotaPrivada icono="calendario" alineada="inicio" texto={cuando} />
        )}
        {quienLoLleva === null || quienLoLleva.nombre === null ? null : (
          <NotaPrivada
            icono="perfil"
            alineada="inicio"
            texto={t('iglesia.grupos.loLleva', { nombre: quienLoLleva.nombre })}
          />
        )}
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
    );
  });
}
