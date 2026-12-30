// Contenedor del módulo: abre lo que se va a ver, y nada más.
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { TextoDelPasaje } from '@modules/biblia/components/TextoDelPasaje';
import { claveDeDia } from '@modules/planes/models/plan';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';
import { diaDe, fechaBreve } from '@shared/i18n/fechas';
import { rotuloDe } from '@shared/services/contenido/describirContenido';
import { fragmento } from '@shared/services/contenido/palabras';
import { referenciaLegible, type Referencia } from '@shared/services/contenido/referencia';
import { claveDeDominio } from '@shared/services/keys/servicioClaves';

import { HojaDeTemas } from '../components/HojaDeTemas';
import type { Linea } from '../components/TarjetaDePieza';
import { useBiblioteca, useCorregirTemas, useNombreDelPlan } from '../hooks/useBiblioteca';
import { TIPO_DEL_ORIGINAL, type Pieza, type Tema, type TipoOriginal } from '../models/biblioteca';
import { abrirPieza, type PiezaAbierta } from '../use-cases/abrirPieza';
import { delTema, pasajesQueVuelven } from '../use-cases/vistas';
import { PantallaBiblioteca, type Vista } from './PantallaBiblioteca';
import { PantallaPasaje } from './PantallaPasaje';
import { PantallaTema } from './PantallaTema';

export interface Original {
  readonly tipo: TipoOriginal;
  readonly clave: string;
}

export interface PropsBibliotecaContenedor {
  /** Abre lo que se escribió, en su sitio. Al cerrarlo se sigue aquí. */
  readonly alAbrir?: (original: Original) => void;
  readonly alBuscar?: () => void;
  /** Lleva a escribir lo primero, cuando aún no hay nada. */
  readonly alEscribir?: () => void;
  /** Lleva a leer un pasaje a la Biblia. */
  readonly alLeer?: (pasaje: Referencia) => void;
}

function originalDe({ id, origen, registro }: Pieza): Original {
  const { user_plan_id: inscripcionId, day_number: numero } = registro.metadatos;
  return {
    tipo: TIPO_DEL_ORIGINAL[origen],
    // Un día de lectura se abre por su plan y su número.
    clave: origen === 'lecturaDePlan' ? claveDeDia(String(inscripcionId), Number(numero)) : id,
  };
}

/** De un capítulo entero, lo justo para acordarse: debajo está lo que uno escribió. */
const VERSICULOS = 2;
const LETRA = 0.9;
const NINGUNA: readonly Pieza[] = [];

const enUnaLinea = (texto: string): string =>
  fragmento(texto, [])
    .map(({ texto: trozo }) => trozo)
    .join('');

export function BibliotecaContenedor({
  alAbrir,
  alBuscar,
  alEscribir,
  alLeer,
}: PropsBibliotecaContenedor = {}) {
  const { t, i18n } = useTranslation();
  const { usuarioId } = useSincronizacion();
  const planDe = useNombreDelPlan();
  const [vista, setVista] = useState<Vista>('temas');
  const [tema, setTema] = useState<Tema | null>(null);
  const [pasaje, setPasaje] = useState<string | null>(null);
  const [corrigiendo, setCorrigiendo] = useState<string | null>(null);
  const sitio = useRef(0);
  const sitioDelTema = useRef(0);
  const sitioDelPasaje = useRef(0);
  const consulta = useBiblioteca();
  const corregir = useCorregirTemas();

  // Lo abierto se queda mientras no cambie: al pintar otra vez no se vuelve a descifrar.
  const { abierta, lineaDe } = useMemo(() => {
    const abiertas = new WeakMap<Pieza, PiezaAbierta>();
    const abrir = (pieza: Pieza): PiezaAbierta => {
      const ya = abiertas.get(pieza) ?? abrirPieza({ usuarioId, claveDeDominio }, pieza);
      abiertas.set(pieza, ya);
      return ya;
    };
    const lineas = (pieza: Pieza): Linea => {
      const { origen, dia, registro } = pieza;
      const { titulo, texto, referencia } = abrir(pieza);
      const deDonde = t(
        origen === 'oracion' && typeof registro.metadatos.answered_at === 'string'
          ? 'biblioteca.origenes.oracionRespondida'
          : `biblioteca.origenes.${origen}`,
      );
      const suyo =
        referencia !== null
          ? referenciaLegible(t, referencia)
          : origen === 'lecturaDePlan'
            ? (planDe(registro.metadatos.user_plan_id) ?? '')
            : titulo;
      const [, ...debajo] = texto.trim().split('\n');
      return {
        titulo:
          suyo ||
          (rotuloDe({ titulo: '', texto, protegida: false }) ??
            t(`contenido.tipos.${registro.tipoEntidad}`)),
        // Sin título hace de él la primera línea, y no se repite.
        fragmento: enUnaLinea(suyo === '' ? debajo.join('\n') : texto),
        donde:
          dia === null
            ? deDonde
            : t('biblioteca.deDonde', {
                origen: deDonde,
                fecha: fechaBreve(dia, i18n.language, diaDe(new Date().toISOString())),
              }),
      };
    };
    return { abierta: abrir, lineaDe: lineas };
  }, [usuarioId, t, i18n.language, planDe]);

  const piezas = consulta.data?.piezas ?? NINGUNA;
  const delElegido = useMemo(
    () => (tema === null ? NINGUNA : delTema(piezas, tema)),
    [piezas, tema],
  );
  const elPasaje = useMemo(
    () =>
      pasaje === null ? undefined : pasajesQueVuelven(piezas).find(({ clave }) => clave === pasaje),
    [piezas, pasaje],
  );

  const sinCargar = cargaFallida(consulta);
  if (sinCargar !== null) {
    return <PantallaConError titulo={t('biblioteca.titulo')} carga={sinCargar} />;
  }

  const pieza = piezas.find(({ id }) => id === corrigiendo);
  const comunes = {
    lineaDe,
    alAbrir: alAbrir === undefined ? undefined : (una: Pieza) => alAbrir(originalDe(una)),
    alCorregir: ({ id }: Pieza): void => {
      corregir.reset();
      setCorrigiendo(id);
    },
    fallo: falloDeLoUltimo([corregir, 'biblioteca.corregir.sinGuardar']),
    pie:
      pieza === undefined ? undefined : (
        <HojaDeTemas
          key={pieza.id}
          titulo={lineaDe(pieza).titulo}
          temas={pieza.temas}
          aMano={pieza.aMano}
          guardando={corregir.isPending}
          alGuardar={(temas) =>
            corregir.mutate({ pieza, temas }, { onSuccess: () => setCorrigiendo(null) })
          }
          alCerrar={() => {
            corregir.reset();
            setCorrigiendo(null);
          }}
        />
      ),
  };

  const verPasaje = (clave: string): void => {
    sitioDelPasaje.current = 0;
    setCorrigiendo(null);
    setPasaje(clave);
  };
  // Si lo que lo citaba se ha borrado, se vuelve a la lista. Lo mismo con un tema.
  if (elPasaje !== undefined) {
    return (
      <PantallaPasaje
        {...comunes}
        cual={elPasaje}
        texto={
          <TextoDelPasaje
            key={elPasaje.clave}
            pasaje={elPasaje.pasaje}
            letra={LETRA}
            comoMucho={VERSICULOS}
          />
        }
        sitio={sitioDelPasaje}
        alLeer={alLeer}
        alVolver={() => {
          setCorrigiendo(null);
          setPasaje(null);
        }}
      />
    );
  }

  if (tema !== null && delElegido.length > 0) {
    return (
      <PantallaTema
        {...comunes}
        tema={tema}
        piezas={delElegido}
        sitio={sitioDelTema}
        alVerPasaje={verPasaje}
        alVolver={() => {
          setCorrigiendo(null);
          setTema(null);
        }}
      />
    );
  }

  return (
    <PantallaBiblioteca
      {...comunes}
      piezas={piezas}
      deHoy={consulta.data?.deHoy ?? NINGUNA}
      paraVolver={consulta.data?.paraVolver ?? null}
      vista={vista}
      ilegibles={consulta.data?.ilegibles ?? 0}
      cargando={consulta.isPending}
      sitio={sitio}
      loUltimoDe={(una) => enUnaLinea(abierta(una).avances.at(-1) ?? '')}
      alCambiarVista={(otra) => {
        // Lo de una vista no está a la misma altura en otra.
        sitio.current = 0;
        setCorrigiendo(null);
        setVista(otra);
      }}
      alVerTema={(cual) => {
        sitioDelTema.current = 0;
        setCorrigiendo(null);
        setTema(cual);
      }}
      alVerPasaje={verPasaje}
      alEscribir={alEscribir}
      alBuscar={alBuscar}
    />
  );
}
