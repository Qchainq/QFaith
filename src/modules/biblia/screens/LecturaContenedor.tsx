// Leer un capítulo: su texto, que es público, y lo que la persona tiene en él, que es
// suyo y está en el teléfono.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import type { Sitio } from '@shared/components/sitio';
import { cargaFallida, falloDeLoUltimo, mensajeDeFallo } from '@shared/errores/fallos';
import { diaDe } from '@shared/i18n/fechas';
import { compartirTexto, copiarTexto } from '@shared/services/compartir/texto';
import { useMientrasSeLee } from '@shared/services/seguridad/lectura';

import { EnOtrasTraducciones } from '../components/EnOtrasTraducciones';
import {
  useCambiarEstilo,
  useCapitulo,
  useMarcadores,
  useMarcar,
  useNotasDelCapitulo,
  useQuitarMarcador,
  useQuitarSubrayado,
  useSubrayadosDelCapitulo,
  useSubrayar,
} from '../hooks/useBiblia';
import { useAnotarLectura } from '../hooks/useLecturas';
import { useLetraAlLeer } from '../hooks/useLetraAlLeer';
import {
  atribucionDe,
  notasDeVersiculo,
  subrayadosDe,
  type EstiloSubrayado,
  type Lugar,
  type NotaBiblica,
  type Traduccion,
  type Versiculo,
} from '../models/biblia';
import { PantallaCapitulo, type OtroCapitulo } from './PantallaCapitulo';

export interface PropsLecturaContenedor {
  readonly lugar: Lugar;
  /** «Salmo 3». */
  readonly titulo: string;
  /** `null` mientras no se sepa. */
  readonly traduccion: Traduccion | null;
  /** Por qué se lee en esta, si se pidió otra. Ya traducido. */
  readonly aviso: string | null;
  /** Lo pedido no está, y se busca en cuál leerlo. */
  readonly mirando: boolean;
  /** Con las que se puede comparar. */
  readonly otras: readonly Traduccion[];
  /** El versículo por el que se abre, si no es por el principio. */
  readonly empezarEn: number | undefined;
  readonly sitio: Sitio;
  readonly anterior: OtroCapitulo | null;
  readonly siguiente: OtroCapitulo | null;
  /** Lo que va al final, si se lee por algo de fuera. Se le dice cómo darlo por leído aquí. */
  readonly alAcabar: {
    readonly rotulo: string;
    readonly pie: (alDarPorLeido: () => Promise<void>) => ReactNode;
  } | null;
  readonly alAbrirNota: (nota: NotaBiblica) => void;
  /** Una que aún no existe: de un versículo, o del capítulo entero. */
  readonly alEscribirNota: (versiculo: number | null) => void;
  readonly alVerCapitulos: (() => void) | null;
  readonly alVerTraducciones: () => void;
  readonly alVolver: () => void;
}

export function LecturaContenedor({
  lugar,
  titulo,
  traduccion,
  aviso,
  mirando,
  otras,
  empezarEn,
  sitio,
  anterior,
  siguiente,
  alAcabar,
  alAbrirNota,
  alEscribirNota,
  alVerCapitulos,
  alVerTraducciones,
  alVolver,
}: PropsLecturaContenedor) {
  const { t } = useTranslation();
  const { libro, capitulo } = lugar;
  const versiculos = useCapitulo(lugar);
  const notas = useNotasDelCapitulo(libro, capitulo);
  const subrayados = useSubrayadosDelCapitulo(libro, capitulo);
  const marcadores = useMarcadores();
  const [letra, cambiarLetra] = useLetraAlLeer();
  useMientrasSeLee(true);

  const subrayar = useSubrayar();
  const cambiarEstilo = useCambiarEstilo();
  const quitarSubrayado = useQuitarSubrayado();
  const marcar = useMarcar();
  const quitarMarcador = useQuitarMarcador();
  // Lo que falle al acabar se dice ahí, junto a lo que se pulsó.
  const marcarAlAcabar = useMarcar();

  const anotarLectura = useAnotarLectura(lugar, versiculos.data?.length ?? 0);

  const lasNotas = notas.data ?? [];
  const loSubrayado = subrayados.data ?? [];
  // En cualquier traducción: lo que se guarda es el versículo, no esta forma de decirlo.
  const deAqui = (marcadores.data ?? []).filter(
    (marcador) => marcador.libro === libro && marcador.capitulo === capitulo,
  );
  // De un capítulo hay uno por cada día que se leyó.
  const lecturas = deAqui.filter(({ versiculo }) => versiculo === null);
  const darPorLeido = async (): Promise<void> => {
    anotarLectura();
    const hoy = diaDe(new Date().toISOString());
    if (lecturas.some(({ creadoEn }) => diaDe(creadoEn) === hoy)) return;
    await marcarAlAcabar.mutateAsync({ ...lugar, versiculo: null });
  };
  const alternar = (versiculo: number): void => {
    const puestos = deAqui.filter((marcador) => marcador.versiculo === versiculo);
    if (puestos.length === 0) marcar.mutate({ ...lugar, versiculo });
    else quitarMarcador.mutate(puestos.map(({ id }) => id));
  };

  const alSubrayar = (numero: number, estilo: EstiloSubrayado): void => {
    const encima = subrayadosDe(loSubrayado, numero);
    const iguales = encima.filter((uno) => uno.estilo === estilo);
    if (iguales.length > 0) {
      quitarSubrayado.mutate(iguales.map(({ id }) => id));
      return;
    }
    // Otro color en el mismo versículo es cambiar de color, no pintar dos veces. La raya
    // sí puede ir con un color. Si el que había coge más versículos, se deja como está.
    const elDeAntes = encima
      .filter(
        (uno) =>
          uno.estilo !== 'subrayado' &&
          uno.versiculoInicio === numero &&
          uno.versiculoFin === numero,
      )
      .at(-1);
    if (estilo !== 'subrayado' && elDeAntes !== undefined) {
      cambiarEstilo.mutate({ id: elDeAntes.id, estilo });
      return;
    }
    // Se subraya el versículo entero: seleccionar palabras sueltas en un móvil es un
    // gesto difícil y el resultado se lee peor.
    subrayar.mutate({ ...lugar, versiculoInicio: numero, versiculoFin: numero, estilo });
  };

  // Va con su cita y su traducción: quien lo reciba tiene que saber qué está leyendo, y
  // las licencias piden decirlo.
  const sacar = (como: (texto: string) => Promise<void>) =>
    traduccion === null
      ? null
      : ({ numero, texto }: Versiculo) =>
          como(
            t('biblia.compartir.versiculo', {
              texto,
              cita: `${titulo}:${numero}`,
              traduccion: traduccion.nombre,
            }),
          );

  return (
    <PantallaCapitulo
      titulo={titulo}
      versiculos={versiculos.data ?? []}
      traduccion={
        traduccion === null
          ? null
          : { nombre: traduccion.nombre, atribucion: atribucionDe(traduccion) }
      }
      aviso={aviso}
      empezarEn={empezarEn}
      sitio={sitio}
      notas={lasNotas}
      subrayados={loSubrayado}
      favoritos={
        new Set(deAqui.flatMap(({ versiculo }) => (versiculo === null ? [] : [versiculo])))
      }
      sinLoMio={cargaFallida(notas, subrayados, marcadores)}
      fallo={falloDeLoUltimo(
        [subrayar, 'errores.cambio'],
        [cambiarEstilo, 'errores.cambio'],
        [quitarSubrayado, 'errores.cambio'],
        [marcar, 'errores.cambio'],
        [quitarMarcador, 'errores.cambio'],
      )}
      cargando={versiculos.isPending || mirando}
      error={
        versiculos.isLoadingError
          ? mensajeDeFallo(versiculos.error, 'errores.cargar', 'biblia.sinConexion')
          : null
      }
      letra={letra}
      alCambiarLetra={cambiarLetra}
      alSubrayar={alSubrayar}
      alAlternarFavorito={alternar}
      alAnotar={(versiculo) => {
        // Si ya hay una, se sigue escribiendo en ella.
        const suya =
          versiculo === null
            ? lasNotas.find(({ versiculoInicio }) => versiculoInicio === null)
            : notasDeVersiculo(lasNotas, versiculo)[0];
        if (suya === undefined) alEscribirNota(versiculo);
        else alAbrirNota(suya);
      }}
      alAbrirNota={alAbrirNota}
      alCopiar={sacar(copiarTexto)}
      alCompartir={sacar(compartirTexto)}
      enOtras={
        otras.length === 0
          ? null
          : (versiculo) => <EnOtrasTraducciones lugar={lugar} versiculo={versiculo} otras={otras} />
      }
      leidoEn={lecturas.map(({ creadoEn }) => diaDe(creadoEn))}
      alMarcarLeido={() => {
        anotarLectura();
        marcar.mutate({ ...lugar, versiculo: null });
      }}
      alQuitarLeido={(cual) => {
        const hoy = diaDe(new Date().toISOString());
        const lasQue = lecturas.filter(
          ({ creadoEn }) => cual === 'todo' || diaDe(creadoEn) === hoy,
        );
        quitarMarcador.mutate(lasQue.map(({ id }) => id));
      }}
      anterior={anterior}
      siguiente={siguiente}
      alAcabar={
        alAcabar === null ? null : { rotulo: alAcabar.rotulo, pie: alAcabar.pie(darPorLeido) }
      }
      alVerCapitulos={alVerCapitulos}
      alVerTraducciones={alVerTraducciones}
      alVolver={alVolver}
      alReintentar={() => void versiculos.refetch()}
    />
  );
}
