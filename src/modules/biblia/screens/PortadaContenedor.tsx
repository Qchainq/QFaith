import { useTranslation } from 'react-i18next';

import type { Sitio } from '@shared/components/sitio';
import { cargaFallida } from '@shared/errores/fallos';
import { diaDe } from '@shared/i18n/fechas';

import { useMarcadores } from '../hooks/useBiblia';
import { useBibliasEnElTelefono } from '../hooks/useBibliaGuardada';
import { useLecturas } from '../hooks/useLecturas';
import { useNombreDelDia } from '../hooks/useNombreDelDia';
import type { EnQueSeLee } from '../hooks/useTraduccionPreferida';
import { porDondeEmpezar, type Capitulo, type Libro } from '../models/biblia';
import { ultimasSinRepetir } from '../models/lecturas';
import { useLoGuardado } from './GuardadoContenedor';
import { PantallaPortada, type Propuesta } from './PantallaPortada';

/** Las que caben sin que haya que bajar a buscar lo demás. Las otras están en «Ver todas». */
const LECTURAS_A_LA_VISTA = 2;

export interface PropsPortadaContenedor {
  readonly enQueSeLee: EnQueSeLee;
  readonly libros: readonly Libro[];
  /** Por dónde se iba. `null` si no se ha leído nada de lo que trae. */
  readonly seguir: Capitulo | null;
  /** «Salmo 23». */
  readonly nombreDe: (capitulo: Capitulo) => string;
  readonly sitio: Sitio;
  readonly cargando: boolean;
  readonly error: string | null;
  /** En la traducción elegida. En la que se leyó, solo si no hay otra. */
  readonly alLeer: (capitulo: Capitulo, enLaQueSeLeyo?: string) => void;
  readonly alElegirTestamento: (testamento: Libro['testamento']) => void;
  readonly alVerTraducciones: () => void;
  readonly alVerHistorial: () => void;
  readonly alVerLoGuardado: () => void;
  readonly alBuscar: (() => void) | undefined;
  readonly alReintentar: () => void;
}

export function PortadaContenedor({
  enQueSeLee: { traducciones, enCual },
  libros,
  seguir,
  nombreDe,
  alLeer,
  ...pantalla
}: PropsPortadaContenedor) {
  const { t } = useTranslation();
  const nombreDelDia = useNombreDelDia();
  const enElTelefono = useBibliasEnElTelefono();
  const lecturas = useLecturas();
  const marcadores = useMarcadores();
  const guardado = useLoGuardado('todo');
  const activa = enCual?.enOrden[0]?.traduccion ?? null;

  // La que se usa mientras tanto está a la vista, arriba. Falta decir por qué es esa.
  const avisoDeOtra = (): string | null => {
    const pedida = enCual?.enVezDe ?? null;
    if (pedida === null || activa === null) return null;
    return traducciones.some(({ id }) => id === pedida.id)
      ? t('biblia.enVezDe.enLaPortada', { pedida: pedida.nombre })
      : t('biblia.enVezDe.yaNoSePublica', { pedida: pedida.nombre, nombre: activa.nombre });
  };

  const propuesta = (): Propuesta | null => {
    if (seguir !== null) {
      const { capitulo } = seguir;
      return {
        es: 'seguir',
        nombre: nombreDe(seguir),
        capitulo,
        capitulos: libros.find(({ codigo }) => codigo === seguir.libro)?.capitulos ?? capitulo,
        alAbrir: () => alLeer(seguir),
      };
    }
    // Sin poder mirar lo leído no se sabe si es la primera vez, y no se dice que lo sea.
    if (lecturas.data === undefined || marcadores.data === undefined) return null;
    const primero = porDondeEmpezar(libros);
    if (primero === null) return null;
    const { porque, ...capitulo } = primero;
    return {
      es: 'empezar',
      nombre: nombreDe(capitulo),
      porque,
      alAbrir: () => alLeer(capitulo),
    };
  };

  const delTestamento = (cual: Libro['testamento']): number =>
    libros.filter(({ testamento }) => testamento === cual).length;

  return (
    <PantallaPortada
      {...pantalla}
      traduccion={activa?.nombre ?? null}
      aviso={avisoDeOtra()}
      propuesta={propuesta()}
      testamentos={(['antiguo', 'nuevo'] as const)
        .map((testamento) => ({ testamento, libros: delTestamento(testamento) }))
        .filter(({ libros: cuantos }) => cuantos > 0)}
      lecturas={ultimasSinRepetir(lecturas.data ?? [], seguir)
        .slice(0, LECTURAS_A_LA_VISTA)
        .map(({ traduccionId, libro, capitulo, leidaEn }) => ({
          id: `${libro}:${capitulo}`,
          nombre: nombreDe({ libro, capitulo }),
          dia: nombreDelDia(diaDe(leidaEn)),
          alAbrir: () => alLeer({ libro, capitulo }, traduccionId),
        }))}
      guardados={guardado.pasajes.length}
      sinLoMio={cargaFallida(marcadores, lecturas) ?? guardado.sinLeer}
      fallo={enElTelefono.fallo}
      retiradas={enElTelefono.guardadas
        .filter(({ retirada }) => retirada)
        .map(({ traduccion: { id, nombre } }) => ({
          id,
          nombre,
          alEnterarse: () => enElTelefono.quitar(id),
        }))}
    />
  );
}
