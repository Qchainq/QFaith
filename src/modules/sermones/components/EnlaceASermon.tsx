// De qué sermón habla lo que se escribe, fuera de Sermones: en el diario.
//
// Lo de la iglesia no se pide hasta que se va a elegir: abrir una entrada no es asunto de
// nadie más.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useMisIglesias } from '@modules/iglesia/hooks/useIglesia';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { Cargando } from '@shared/components/Cargando';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { cargaFallida } from '@shared/errores/fallos';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import type { SermonEnlazado } from '@shared/services/contenido/sermonEnlazado';

import { useNotas, useSermonesPublicados } from '../hooks/useSermones';
import { notaDe, sermonesQueEnlazar } from '../use-cases/enlazarSermon';

export interface PropsEnlaceASermon {
  readonly valor: SermonEnlazado | null;
  readonly alCambiar: (valor: SermonEnlazado | null) => void;
  /** Abre la nota que se le diga. `null` es que no hay, y se va a los sermones. */
  readonly alAbrir?: ((notaId: string | null) => void) | undefined;
}

export function EnlaceASermon({ valor, alCambiar, alAbrir }: PropsEnlaceASermon) {
  const { t } = useTranslation();
  const [eligiendo, setEligiendo] = useState(false);

  return (
    <Seccion titulo={t('sermones.enlace.titulo')}>
      {valor !== null ? (
        <Enlazado valor={valor} alAbrir={alAbrir} alQuitar={() => alCambiar(null)} />
      ) : eligiendo ? (
        <Elegir
          alElegir={(elegido) => {
            setEligiendo(false);
            alCambiar(elegido);
          }}
          alCerrar={() => setEligiendo(false)}
        />
      ) : (
        <Boton
          variante="secundario"
          icono="sermones"
          etiqueta={t('sermones.enlace.enlazar')}
          onPress={() => setEligiendo(true)}
        />
      )}
    </Seccion>
  );
}

function Enlazado({
  valor,
  alAbrir,
  alQuitar,
}: Pick<PropsEnlaceASermon, 'alAbrir'> & {
  readonly valor: SermonEnlazado;
  readonly alQuitar: () => void;
}) {
  const { t } = useTranslation();
  const notas = useNotas();
  const nota = notaDe(valor, notas.data?.notas ?? []);

  // Una nota puede haberse borrado. El sermón de la iglesia sigue teniendo su nombre.
  const sinNota = 'notaId' in valor && nota === null;
  const titulo =
    'titulo' in valor
      ? valor.titulo || t('sermones.enlace.sinTitulo')
      : (nota?.rotulo ?? t(notas.isPending ? 'comun.cargando' : 'sermones.enlace.sinNota'));

  return (
    <GrupoFilas>
      <Fila
        icono="sermones"
        titulo={titulo}
        {...(alAbrir === undefined || sinNota ? {} : { alPulsar: () => alAbrir(nota?.id ?? null) })}
        quitar={{ nombre: t('sermones.enlace.quitar'), alPulsar: alQuitar }}
      />
    </GrupoFilas>
  );
}

/** Los últimos, que son de los que se suele escribir. */
const DE_UNA_VEZ = 6;

function Elegir({
  alElegir,
  alCerrar,
}: {
  readonly alElegir: (elegido: SermonEnlazado) => void;
  readonly alCerrar: () => void;
}) {
  const { t } = useTranslation();
  const legible = useFechaLegible();
  const [cuantos, setCuantos] = useState(DE_UNA_VEZ);
  const notas = useNotas();
  const iglesias = useMisIglesias();
  const publicados = useSermonesPublicados();

  // Lo de la iglesia puede no llegar: se elige entre lo que haya, y se dice.
  const faltan = cargaFallida(notas, iglesias, publicados);
  const cargando = notas.isPending || (faltan === null && publicados.isPending);
  const todos = sermonesQueEnlazar(publicados.data ?? [], notas.data?.notas ?? []);

  return (
    <>
      {cargando ? (
        <Cargando mensaje={t('comun.cargando')} />
      ) : todos.length === 0 && faltan === null ? (
        <Texto nivel="nota" tono="secundario">
          {t('sermones.enlace.ninguno')}
        </Texto>
      ) : todos.length === 0 ? null : (
        <GrupoFilas>
          {todos.slice(0, cuantos).map(({ enlace, titulo, de, fecha }) => (
            <Fila
              key={'notaId' in enlace ? enlace.notaId : enlace.sermonId}
              icono={'notaId' in enlace ? 'diario' : 'sermones'}
              titulo={titulo || t('sermones.enlace.sinTitulo')}
              detalle={[de, fecha === null ? null : legible(fecha)].filter(Boolean).join(' · ')}
              alPulsar={() => alElegir(enlace)}
            />
          ))}
        </GrupoFilas>
      )}
      {faltan === null ? null : <AvisoDeCarga carga={faltan} />}
      {todos.length <= cuantos ? null : (
        <Boton
          variante="secundario"
          etiqueta={t('sermones.enlace.verMas')}
          onPress={() => setCuantos(cuantos + DE_UNA_VEZ)}
        />
      )}
      <Boton variante="texto" etiqueta={t('comun.cerrar')} onPress={alCerrar} />
    </>
  );
}
