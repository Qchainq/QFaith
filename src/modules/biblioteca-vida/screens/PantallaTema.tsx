// Todo lo escrito de un tema, de lo último o desde el principio. Pantalla pura.
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Desplazable } from '@shared/components/Desplazable';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import type { Sitio } from '@shared/components/sitio';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { referenciaLegible } from '@shared/services/contenido/referencia';

import { ListaDePiezas, type ConPiezas } from '../components/ListaDePiezas';
import type { Pieza, Tema } from '../models/biblioteca';
import { desdeElPrincipio, pasajesQueVuelven } from '../use-cases/vistas';

const PASAJES = 4;
/** Con dos se ven los dos: no hay por dónde empezar. */
const SE_RECORREN = 3;

export interface PropsPantallaTema extends ConPiezas {
  readonly tema: Tema;
  /** Lo escrito de él, de lo último a lo primero. */
  readonly piezas: readonly Pieza[];
  readonly fallo?: string | null;
  readonly sitio?: Sitio;
  readonly pie?: ReactNode;
  /** Con la clave de `pasajesQueVuelven`. */
  readonly alVerPasaje: (clave: string) => void;
  readonly alVolver: () => void;
}

export function PantallaTema({
  tema,
  piezas,
  fallo = null,
  sitio,
  pie,
  alVerPasaje,
  alVolver,
  ...conPiezas
}: PropsPantallaTema) {
  const { t } = useTranslation();
  const legible = useFechaLegible();
  const [delReves, setDelReves] = useState(false);
  const enOrden = useMemo(() => (delReves ? desdeElPrincipio(piezas) : piezas), [delReves, piezas]);
  const pasajes = useMemo(() => pasajesQueVuelven(piezas).slice(0, PASAJES), [piezas]);
  const primero = piezas.flatMap(({ dia }) => dia ?? []).at(-1);
  const cuantos = t('biblioteca.textos', { count: piezas.length });
  return (
    <PantallaBase
      titulo={t(`biblioteca.temas.${tema}`)}
      descripcion={
        primero === undefined
          ? cuantos
          : t('biblioteca.tema.desde', { cuantos, dia: legible(primero) })
      }
      fallo={fallo}
      alVolver={alVolver}
      pie={pie}
    >
      <Desplazable separacion="lg" sitio={sitio}>
        {pasajes.length === 0 ? null : (
          <Seccion titulo={t('biblioteca.tema.pasajes')}>
            <Fichas>
              {pasajes.map(({ clave, pasaje }) => (
                <Ficha
                  key={clave}
                  icono="biblia"
                  accion
                  etiqueta={referenciaLegible(t, pasaje)}
                  alPulsar={() => alVerPasaje(clave)}
                />
              ))}
            </Fichas>
          </Seccion>
        )}
        {piezas.length < SE_RECORREN ? null : (
          <Fichas>
            {[false, true].map((cual) => (
              <Ficha
                key={String(cual)}
                etiqueta={t(cual ? 'biblioteca.tema.elPrincipio' : 'biblioteca.tema.loUltimo')}
                elegida={cual === delReves}
                alPulsar={() => setDelReves(cual)}
              />
            ))}
          </Fichas>
        )}
        <ListaDePiezas
          // En el otro orden se empieza otra vez por arriba.
          key={String(delReves)}
          piezas={enOrden}
          tramoDe={({ dia }) => dia?.slice(0, 4) ?? t('biblioteca.fechas.sinFecha')}
          {...conPiezas}
        />
      </Desplazable>
    </PantallaBase>
  );
}
