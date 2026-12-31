// Los objetivos del grupo, semana a semana: para ver qué viene y volver a los de antes, y para que
// quien organiza ponga los suyos. Pantalla pura.
//
// Empieza por la semana en que va el grupo. Las de antes, debajo: ahí nadie llega tarde.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Lista } from '@shared/components/Lista';
import { PantallaBase, type PropsPantallaBase } from '@shared/components/PantallaBase';
import { Rotulo } from '@shared/components/Rotulo';
import type { Sitio } from '@shared/components/sitio';
import { useTema } from '@shared/theme/ProveedorTema';

import { useFrasesDelGrupo } from '../hooks/useFrasesDelGrupo';
import { diaDeLaLectura } from '../models/grupo';
import { diasDeLaSemana } from '../models/guia';
import type { LecturaDelGrupo } from '../models/loDelGrupo';
import {
  cuantasSemanasTiene,
  lecturasPorSemana,
  semanaDelGrupo,
  type SemanaDelGrupo,
} from '../use-cases/guiaDelGrupo';

export interface PropsPantallaObjetivosDelGrupo {
  readonly lectura: LecturaDelGrupo;
  readonly hoy: string;
  /** La semana en que va el grupo. */
  readonly ahora: number;
  /** Puede ponerlos y cambiarlos. */
  readonly organizo: boolean;
  /** Las que ha cumplido quien mira. */
  readonly cumplidos: readonly number[];
  /** Lo que se acaba de hacer, ya traducido. */
  readonly hecho: string | null;
  /** Clave de i18n de lo último que no salió. */
  readonly fallo: string | null;
  readonly hoja?: PropsPantallaBase['pie'];
  readonly sitio?: Sitio;
  readonly alAbrir: (semana: SemanaDelGrupo) => void;
  readonly alVolver: () => void;
}

/** Con `null`, el rótulo que separa las de antes. */
type Renglon = SemanaDelGrupo | null;

export function PantallaObjetivosDelGrupo({
  lectura,
  hoy,
  ahora,
  organizo,
  cumplidos,
  hecho,
  fallo,
  hoja,
  sitio,
  alAbrir,
  alVolver,
}: PropsPantallaObjetivosDelGrupo) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const frases = useFrasesDelGrupo(hoy);
  const idioma = i18n.language;
  const renglones = useMemo((): readonly Renglon[] => {
    const todas = Array.from(
      { length: cuantasSemanasTiene(lectura) },
      (_, i) => semanaDelGrupo(lectura, i + 1, idioma),
      // A quien no los pone, una semana vacía no le dice nada.
    ).filter(({ objetivo }) => organizo || objetivo !== null);
    const antes = todas.filter(({ cual }) => cual < ahora);
    return [
      ...todas.filter(({ cual }) => cual >= ahora),
      ...(antes.length === 0 ? [] : [null, ...antes]),
    ];
  }, [lectura, idioma, organizo, ahora]);

  return (
    <PantallaBase
      titulo={t('planes.grupo.objetivos.titulo')}
      descripcion={t(`planes.grupo.objetivos.${organizo ? 'organizas' : 'participas'}`)}
      cabeceraSeVa
      alVolver={alVolver}
      fallo={fallo}
      sinPestanas={hoja !== undefined}
      pie={hoja}
    >
      <Lista<Renglon>
        data={renglones}
        separacion="sm"
        sitio={sitio}
        keyExtractor={(renglon) => (renglon === null ? 'antes' : `${renglon.cual}`)}
        alPrincipio={hecho === null ? null : <Aviso clase="hecho" texto={hecho} />}
        renderItem={({ item }) => {
          if (item === null) {
            return (
              <View style={{ paddingTop: espaciado.md }}>
                <Rotulo texto={t('planes.grupo.objetivos.antes')} />
              </View>
            );
          }
          const { cual, titulo, objetivo } = item;
          const { desde } = diasDeLaSemana(
            cual,
            lectura.lecturas.length,
            lecturasPorSemana(lectura),
          );
          const cumplida = cumplidos.includes(cual);
          return (
            <GrupoFilas>
              <Fila
                icono={cumplida ? 'hecho' : objetivo === null ? 'anadir' : 'bandera'}
                tinte={cumplida ? 'oliva' : cual === ahora ? 'dorado' : 'neutro'}
                titulo={objetivo?.texto ?? t('planes.grupo.objetivos.sin')}
                detalle={[
                  titulo === null
                    ? t('planes.grupo.objetivo.soloSemana', { cual })
                    : t('planes.grupo.objetivo.semanaConTitulo', { cual, titulo }),
                  cual === ahora
                    ? t('planes.grupo.objetivos.ahora')
                    : frases.enLista(diaDeLaLectura(lectura, desde)),
                  ...(cumplida ? [t('planes.grupo.objetivos.hecho')] : []),
                ].join(' · ')}
                // Sin él, el título es «Sin objetivo», y no se sabe de qué semana.
                detalleEnElNombre
                // El del plan, de una semana a la que no se ha llegado, no tiene nada que hacer.
                {...(organizo || cual <= ahora || (objetivo?.id ?? null) !== null
                  ? { alPulsar: () => alAbrir(item) }
                  : {})}
              />
            </GrupoFilas>
          );
        }}
      />
    </PantallaBase>
  );
}
