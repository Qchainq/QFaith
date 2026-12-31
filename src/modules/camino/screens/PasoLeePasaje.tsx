// Leer el pasaje de hoy aquí mismo, sin salir del camino.
import { useTranslation } from 'react-i18next';

import { TextoDelPasaje } from '@modules/biblia/components/TextoDelPasaje';
import { useMarcadores, useMarcar } from '@modules/biblia/hooks/useBiblia';
import { useAnotarLectura } from '@modules/biblia/hooks/useLecturas';
import { useTextoDelPasaje } from '@modules/biblia/hooks/useTextoDelPasaje';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { Tramos } from '@shared/components/Tramos';
import { useIntento } from '@shared/errores/fallos';
import { diaDe } from '@shared/i18n/fechas';
import type { Referencia } from '@shared/services/contenido/referencia';

import { citaDe } from '../components/dichoDelPaso';
import type { EnElRecorrido } from '@shared/components/DeNoche';
import type { LeeUnPasaje } from '../models/camino';

export interface PropsPasoLeePasaje extends EnElRecorrido {
  readonly paso: LeeUnPasaje;
  readonly alSeguir: () => void;
  readonly alSaltar: () => void;
  /** Lo abre en la Biblia. */
  readonly alLeer: (pasaje: Referencia) => void;
}

/**
 * Un capítulo entero leído aquí consta igual que leído en la Biblia. De unos versículos no se
 * dice: el capítulo no se ha leído.
 */
function useDarPorLeido(pasaje: Referencia): () => Promise<void> {
  const { libro, capitulo, versiculoInicio } = pasaje;
  const { versiculos, traduccion } = useTextoDelPasaje(pasaje);
  const lugar = { traduccionId: traduccion?.id ?? '', libro, capitulo };
  const cuantos = versiculoInicio === null && traduccion !== null ? versiculos.length : 0;
  const anotar = useAnotarLectura(lugar, cuantos);
  const marcadores = useMarcadores();
  const marcar = useMarcar();
  return async () => {
    // Sin poder traer el texto, se habrá leído en papel: no se sabe en qué traducción.
    if (cuantos === 0) return;
    anotar();
    const hoy = diaDe(new Date().toISOString());
    const yaConsta = (marcadores.data ?? []).some(
      (uno) =>
        uno.libro === libro &&
        uno.capitulo === capitulo &&
        uno.versiculo === null &&
        diaDe(uno.creadoEn) === hoy,
    );
    if (!yaConsta) await marcar.mutateAsync({ ...lugar, versiculo: null });
  };
}

export function PasoLeePasaje({
  paso: { pasaje },
  numero,
  total,
  alSeguir,
  alSaltar,
  alLeer,
  alAtras,
  alCerrar,
}: PropsPasoLeePasaje) {
  const { t } = useTranslation();
  const darPorLeido = useDarPorLeido(pasaje);
  const { error, enMarcha, intentar } = useIntento();
  return (
    <PantallaBase
      titulo={t('camino.pasos.lee')}
      forma="formulario"
      seCierra={alAtras === null}
      alVolver={alAtras ?? alCerrar}
      fallo={error}
      bajoElTitulo={
        <Tramos
          etiqueta={t('camino.recorrido.paso', { numero, total })}
          total={total}
          hechos={numero - 1}
          actual={numero}
        />
      }
      pie={
        <>
          <Boton
            etiqueta={t('camino.recorrido.yaLoLei')}
            cargando={enMarcha}
            onPress={() =>
              void intentar(darPorLeido, 'errores.cambio').then((bien) => {
                if (bien) alSeguir();
              })
            }
          />
          <Boton
            variante="texto"
            compacto
            etiqueta={t('camino.recorrido.saltar')}
            onPress={alSaltar}
          />
        </>
      }
    >
      <Desplazable>
        <Texto nivel="tituloSecundario" serif accessibilityRole="header">
          {citaDe(t, pasaje)}
        </Texto>
        <TextoDelPasaje pasaje={pasaje} />
        <Boton
          variante="secundario"
          compacto
          icono="biblia"
          etiqueta={t('camino.recorrido.enLaBiblia')}
          onPress={() => alLeer(pasaje)}
          estilo={{ alignSelf: 'flex-start' }}
        />
      </Desplazable>
    </PantallaBase>
  );
}
