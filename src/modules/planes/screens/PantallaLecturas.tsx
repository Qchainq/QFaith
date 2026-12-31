// Todas las lecturas de un plan, por libro o por mes. Pantalla pura.
//
// Se abre por donde se va. Se puede abrir cualquiera, también las que aún no tocan: es un plan,
// no un examen.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Desplazable } from '@shared/components/Desplazable';
import { FilaDesplegable } from '@shared/components/FilaDesplegable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Segmentos } from '@shared/components/Segmentos';
import type { Sitio } from '@shared/components/sitio';
import { escrituraDelCalendario, mesDe } from '@shared/i18n/calendario';
import { enumerar } from '@shared/i18n/enumerar';
import { nombreDeLibro } from '@shared/services/contenido/referencia';

import { FilaDeLectura } from '../components/FilaDeLectura';
import { useFrasesDelPlan } from '../hooks/useFrasesDelPlan';
import type { PlanPorDentro } from '../hooks/usePlanes';
import { nombreDeLectura } from '../models/nombreDeLectura';
import { aMedida } from '../models/planPropio';
import { lecturasPorLibro, lecturasPorMes } from '../use-cases/recorrido';

type Manera = 'porLibro' | 'porMes';

/** Cómo se dejó, para que al volver de una lectura siga igual. */
export interface ComoSeMiraban {
  readonly manera: Manera;
  /** Cuál está abierto. `null` es ninguno; sin decirlo, el de por donde se va. */
  readonly abierto?: string | null;
}

export interface PropsPantallaLecturas {
  readonly plan: PlanPorDentro;
  readonly hoy: string;
  readonly como: ComoSeMiraban;
  readonly alMirar: (como: ComoSeMiraban) => void;
  readonly sitio?: Sitio;
  readonly alAbrir: (numero: number) => void;
  readonly alVolver: () => void;
}

interface Grupo {
  readonly clave: string;
  readonly nombre: string;
  readonly numeros: readonly number[];
}

export function PantallaLecturas({
  plan,
  hoy,
  como: { manera, abierto },
  alMirar,
  sitio,
  alAbrir,
  alVolver,
}: PropsPantallaLecturas) {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language;
  const frases = useFrasesDelPlan(hoy);
  const [escritura] = useState(() => escrituraDelCalendario(idioma));
  const { inscripcion, dias, recorrido } = plan;
  const propio = aMedida(inscripcion);
  const porNumero = new Map(dias.map((dia) => [dia.numero, dia]));
  const cuando = new Map(recorrido.enSuDia.map(({ numero, dia }) => [numero, dia]));

  const fila = (numero: number) => {
    const dia = porNumero.get(numero);
    const enSuDia = cuando.get(numero);
    return dia === undefined ? null : (
      <FilaDeLectura
        key={numero}
        nombre={nombreDeLectura(t, idioma, dia)}
        detalle={enSuDia === undefined ? undefined : frases.enLista(enSuDia)}
        leida={recorrido.leidas.has(numero)}
        ahora={numero === recorrido.actual}
        alAbrir={() => alAbrir(numero)}
      />
    );
  };

  // Los que vienen escritos son cortos: se ven seguidos, sin plegar nada.
  const porLibro = manera === 'porLibro';
  const grupos: readonly Grupo[] =
    propio === null
      ? []
      : porLibro
        ? lecturasPorLibro(propio).map(({ clave, numeros, libros }, i) => ({
            // Un libro puede salir dos veces, si en medio se lee otro.
            clave: `${clave}/${i}`,
            nombre: enumerar(
              libros.map((libro) => nombreDeLibro(t, libro)),
              idioma,
            ),
            numeros,
          }))
        : lecturasPorMes(recorrido).map(({ clave, numeros }) => ({
            clave: clave ?? '',
            nombre:
              clave === null
                ? t('planes.propio.lecturas.cuandoQuieras')
                : escritura.mes(mesDe(`${clave}-01`)),
            numeros,
          }));
  const deAhora = grupos.find(({ numeros }) =>
    recorrido.actual === null ? false : numeros.includes(recorrido.actual),
  );
  const elAbierto = abierto === undefined ? (deAhora ?? grupos[0])?.clave : abierto;

  return (
    <PantallaBase
      titulo={t('planes.propio.plan.todas')}
      tituloEnLaFila="pequeno"
      alVolver={alVolver}
      {...(propio === null
        ? {}
        : {
            bajoLaCabecera: (
              <Segmentos
                nombre={t('planes.propio.lecturas.verlas')}
                opciones={(['porLibro', 'porMes'] as const).map((valor) => ({
                  valor,
                  etiqueta: t(`planes.propio.lecturas.${valor}`),
                }))}
                valor={manera}
                alElegir={(cual) => alMirar({ manera: cual })}
              />
            ),
          })}
    >
      <Desplazable separacion="lg" sitio={sitio}>
        <GrupoFilas>
          {propio === null ? dias.map(({ numero }) => fila(numero)) : null}
          {grupos.map(({ clave, nombre, numeros }) => {
            const leidas = numeros.filter((numero) => recorrido.leidas.has(numero)).length;
            return (
              <FilaDesplegable
                key={clave}
                icono={leidas === numeros.length ? 'hecho' : porLibro ? 'biblia' : 'calendario'}
                nombre={nombre}
                valor={
                  // Lo leído, nunca lo que falta.
                  leidas === 0
                    ? nombre
                    : `${nombre} · ${t('planes.propio.lecturas.leidas', { count: leidas })}`
                }
                abierta={clave === elAbierto}
                alAlternar={() => alMirar({ manera, abierto: clave === elAbierto ? null : clave })}
              >
                <View>{numeros.map(fila)}</View>
              </FilaDesplegable>
            );
          })}
        </GrupoFilas>
      </Desplazable>
    </PantallaBase>
  );
}
