// «Lo que me llevo»: la frase de quien mira y las de las demás personas, y qué se puede hacer
// con cada una.
//
// No hay dónde contestar, a propósito: no es un chat. Se lee, y quien quiera lo comenta cuando
// se vean.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PersonaDeIglesia } from '@modules/iglesia/components/PersonaDeIglesia';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { BotonDeIcono } from '@shared/components/BotonDeIcono';
import { CajaPunteada } from '@shared/components/CajaPunteada';
import { Tramo } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { diaDe, diaYMesCorto } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';

import type { LoDeUnaLectura, Pensamiento } from '../models/loDelGrupo';
import type { AccionSobreUnPensamiento } from '../use-cases/pensamientosDelGrupo';

export interface PropsLoQueSeLlevan extends Pick<LoDeUnaLectura, 'pensamientos' | 'ilegibles'> {
  /** En una que ya terminó se lee lo que hay, y nada más. */
  readonly sePuedeEscribir: boolean;
  /** Todavía no: el grupo tardará en llegar a esta. */
  readonly aunNo?: boolean;
  /** Lo que se acaba de hacer con uno, ya traducido. */
  readonly hecho: string | null;
  readonly alEscribir: () => void;
  readonly alAbrirOpciones: (pensamiento: Pensamiento) => void;
}

export function LoQueSeLlevan({
  pensamientos,
  ilegibles,
  sePuedeEscribir,
  aunNo = false,
  hecho,
  alEscribir,
  alAbrirOpciones,
}: PropsLoQueSeLlevan) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const mio = pensamientos.find(({ soyYo }) => soyYo);
  // El propio va el primero: es el que se puede cambiar.
  const todos = [
    ...(mio === undefined ? [] : [mio]),
    ...pensamientos.filter(({ soyYo }) => !soyYo),
  ];
  return (
    <Tramo
      // Al volver de escribirlo, lo que se ve es esto: lo escrito, y a quién le ha llegado.
      seTrae={hecho !== null}
    >
      <Seccion titulo={t('planes.grupo.llevo.titulo')}>
        {hecho === null ? null : <Aviso clase="hecho" texto={hecho} />}
        {todos.length === 0 ? (
          <CajaPunteada
            texto={t(
              `planes.grupo.llevo.${sePuedeEscribir ? 'invitacion' : aunNo ? 'aunNo' : 'nadie'}`,
            )}
          />
        ) : null}
        {todos.map((uno) => (
          <Superficie key={uno.id} relleno="md" separacion="sm">
            <PersonaDeIglesia
              nombre={uno.nombre}
              {...(uno.soyYo ? { titulo: t('planes.grupo.llevo.tuya') } : {})}
              detalle={diaYMesCorto(diaDe(uno.enviadoEn), i18n.language)}
              fin={
                <View style={{ marginRight: -espaciado.sm }}>
                  <BotonDeIcono
                    icono="mas"
                    etiqueta={
                      uno.soyYo
                        ? t('planes.grupo.llevo.misOpciones')
                        : t('planes.grupo.llevo.opciones', {
                            nombre: uno.nombre ?? t('planes.grupo.sinNombre'),
                          })
                    }
                    alPulsar={() => alAbrirOpciones(uno)}
                  />
                </View>
              }
            />
            <Texto serif>{uno.texto}</Texto>
          </Superficie>
        ))}
        {ilegibles === 0 ? null : (
          <Texto nivel="nota" tono="secundario">
            {t('planes.grupo.llevo.ilegibles', { count: ilegibles })}
          </Texto>
        )}
        {mio === undefined && sePuedeEscribir ? (
          <Boton
            variante="secundario"
            icono="editar"
            etiqueta={t('planes.grupo.llevo.escribir')}
            onPress={alEscribir}
          />
        ) : null}
      </Seccion>
    </Tramo>
  );
}

export interface PropsOpcionesDeUnPensamiento {
  readonly pensamiento: Pensamiento;
  /** De cuál de las lecturas es: hace falta para retirar el propio. */
  readonly numero: number;
  readonly trabajando: boolean;
  /** En una que ya terminó el propio se puede quitar, pero no cambiar. */
  readonly sePuedeEscribir: boolean;
  readonly alHacer: (accion: AccionSobreUnPensamiento) => void;
  readonly alEscribir: () => void;
  readonly alAvisar: () => void;
  readonly alCerrar: () => void;
}

type Paso = 'retirar' | 'quitar' | 'dejar';

export function OpcionesDeUnPensamiento({
  pensamiento,
  numero,
  trabajando,
  sePuedeEscribir,
  alHacer,
  alEscribir,
  alAvisar,
  alCerrar,
}: PropsOpcionesDeUnPensamiento) {
  const { t } = useTranslation();
  const [paso, setPaso] = useState<Paso | null>(null);
  const { id, soyYo, usuarioId } = pensamiento;

  if (paso !== null) {
    const accion: AccionSobreUnPensamiento = {
      retirar: { hacer: 'retirar', numero } as const,
      quitar: { hacer: 'quitar', pensamientoId: id } as const,
      dejar: { hacer: 'dejarDeRecibir', personaId: usuarioId } as const,
    }[paso];
    return (
      <HojaInferior
        titulo={t(`planes.grupo.llevo.${paso}`)}
        // Cerrar la pregunta es volver a las opciones, no salir de ellas.
        alCerrar={() => setPaso(null)}
      >
        <Texto>{t(`planes.grupo.llevo.${paso}Pregunta`)}</Texto>
        <Boton
          destructivo
          etiqueta={t(`planes.grupo.llevo.${paso}Si`)}
          deshabilitado={trabajando}
          onPress={() => {
            alHacer(accion);
            alCerrar();
          }}
        />
      </HojaInferior>
    );
  }

  return (
    <HojaInferior
      titulo={
        soyYo
          ? t('planes.grupo.llevo.titulo')
          : t('planes.grupo.llevo.opcionesTitulo', {
              nombre: pensamiento.nombre ?? t('planes.grupo.sinNombre'),
            })
      }
      alCerrar={alCerrar}
    >
      {soyYo ? (
        <View>
          {sePuedeEscribir ? (
            <Fila
              icono="editar"
              tinte="neutro"
              titulo={t('planes.grupo.llevo.cambiar')}
              alPulsar={alEscribir}
            />
          ) : null}
          <Fila
            icono="papelera"
            tinte="error"
            tono="error"
            titulo={t('planes.grupo.llevo.retirar')}
            alPulsar={() => setPaso('retirar')}
          />
        </View>
      ) : (
        <View>
          <Fila
            icono="papelera"
            tinte="neutro"
            titulo={t('planes.grupo.llevo.quitar')}
            alPulsar={() => setPaso('quitar')}
          />
          <Fila
            icono="ocultar"
            tinte="neutro"
            titulo={t('planes.grupo.llevo.dejar')}
            alPulsar={() => setPaso('dejar')}
          />
          <Fila
            icono="aviso"
            tinte="error"
            tono="error"
            titulo={t('planes.grupo.llevo.avisar')}
            alPulsar={alAvisar}
          />
        </View>
      )}
    </HojaInferior>
  );
}
