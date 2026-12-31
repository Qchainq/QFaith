// Qué suele ayudar en una etapa: de qué hablar, cómo empezar a hablarlo, qué proponerse y qué
// leer. Son ideas: ninguna está hecha ni por hacer.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Ficha, Fichas } from '@shared/components/Ficha';
import { Fila } from '@shared/components/Fila';
import { Icono } from '@shared/components/Icono';
import { PunteoDorado } from '@shared/components/PunteoDorado';
import { Texto } from '@shared/components/Texto';
import {
  claveDeReferencia,
  referenciaLegible,
  type Referencia,
} from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import { ideasDe, type Etapa } from '../models/etapas';
import type { ContenidoProceso } from '../models/registros';
import { elQueDice } from '../use-cases/enElCamino';

export interface PropsIdeasDeTemas {
  /** Sin ninguna dicha, las del principio. */
  readonly etapa: Etapa | null;
  readonly temas: ContenidoProceso['temas'];
  readonly deshabilitado: boolean;
  readonly alAnadir: (tema: string) => void;
  /** Uno que ya está: se lleva a donde se cambia. Sin esto, ya no sale. */
  readonly alVerTemas?: () => void;
}

/** De un toque a lo que trabajan. */
export function IdeasDeTemas({
  etapa,
  temas,
  deshabilitado,
  alAnadir,
  alVerTemas,
}: PropsIdeasDeTemas) {
  const { t } = useTranslation();
  const ideas = ideasDe(etapa).temas.map((clave) => {
    const texto = t(`acompanamiento.etapas.${etapa ?? 'primerContacto'}.temas.${clave}`);
    return { clave, texto, ya: elQueDice(temas, texto) !== undefined };
  });
  return (
    <Fichas>
      {ideas.map(({ clave, texto, ya }) =>
        ya ? (
          alVerTemas === undefined ? null : (
            <Ficha
              key={clave}
              etiqueta={texto}
              nombre={t('acompanamiento.proceso.etapa.yaEsta', { tema: texto })}
              icono="hecho"
              elegida
              alPulsar={alVerTemas}
            />
          )
        ) : (
          <Ficha
            key={clave}
            etiqueta={texto}
            nombre={t('acompanamiento.proceso.etapa.anadir', { tema: texto })}
            icono="anadir"
            accion
            deshabilitada={deshabilitado}
            alPulsar={() => alAnadir(texto)}
          />
        ),
      )}
    </Fichas>
  );
}

export interface PropsIdeasDeLaEtapa extends Omit<PropsIdeasDeTemas, 'etapa' | 'temas'> {
  readonly etapa: Etapa;
  readonly proceso: Pick<ContenidoProceso, 'temas' | 'objetivos'>;
  readonly alVerTemas: () => void;
  readonly alProponer: (texto: string) => void;
  readonly alVerObjetivo: (id: string) => void;
  readonly alLeer: (pasaje: Referencia) => void;
}

export function IdeasDeLaEtapa({
  etapa,
  proceso,
  alProponer,
  alVerObjetivo,
  alLeer,
  ...temas
}: PropsIdeasDeLaEtapa) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const { preguntas, objetivos, pasajes } = ideasDe(etapa);
  return (
    <>
      <Parte
        titulo={t('acompanamiento.proceso.etapa.hablar.titulo')}
        ayuda={t('acompanamiento.proceso.etapa.hablar.ayuda')}
      >
        <IdeasDeTemas etapa={etapa} temas={proceso.temas} {...temas} />
      </Parte>
      <Parte titulo={t('acompanamiento.proceso.etapa.preguntas')}>
        <PunteoDorado>
          <View style={{ gap: espaciado.sm + espaciado.xs }}>
            {preguntas.map((clave) => (
              <Texto key={clave} serif selectable>
                {t(`acompanamiento.etapas.${etapa}.preguntas.${clave}`)}
              </Texto>
            ))}
          </View>
        </PunteoDorado>
      </Parte>
      <Parte titulo={t('acompanamiento.proceso.etapa.proponerse')}>
        <View>
          {objetivos.map((clave) => {
            const texto = t(`acompanamiento.etapas.${etapa}.objetivos.${clave}`);
            const ya = elQueDice(proceso.objetivos, texto);
            return ya === undefined ? (
              <Fila
                key={clave}
                titulo={texto}
                fin={<Icono nombre="anadir" color={colores.acento} tamano={20} />}
                alPulsar={() => alProponer(texto)}
              />
            ) : (
              <Fila
                key={clave}
                titulo={texto}
                detalle={t(`acompanamiento.estados.${ya.estado}`)}
                alPulsar={() => alVerObjetivo(ya.id)}
              />
            );
          })}
        </View>
      </Parte>
      <Parte titulo={t('acompanamiento.proceso.etapa.leer')}>
        <View>
          {pasajes.map((pasaje) => (
            <Fila
              key={claveDeReferencia(pasaje)}
              icono="lectura"
              iconoSuelto
              titulo={referenciaLegible(t, pasaje)}
              alPulsar={() => alLeer(pasaje)}
            />
          ))}
        </View>
      </Parte>
    </>
  );
}

function Parte({
  titulo,
  ayuda,
  children,
}: {
  readonly titulo: string;
  readonly ayuda?: string;
  readonly children: ReactNode;
}) {
  const { espaciado } = useTema();
  return (
    <View style={{ gap: espaciado.sm }}>
      <View>
        <Texto nivel="etiqueta" accessibilityRole="header">
          {titulo}
        </Texto>
        {ayuda === undefined ? null : (
          <Texto nivel="nota" tono="secundario">
            {ayuda}
          </Texto>
        )}
      </View>
      {children}
    </View>
  );
}
