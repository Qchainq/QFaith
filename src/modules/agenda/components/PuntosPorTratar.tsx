// Los puntos de una reunión. No hay que guardarlos: al dejar una línea ya está.
//
// Lo que se lleva escrito se ve aquí hasta que se guarda, y sigue a la vista si no sale. Irse
// de la pantalla, o de la aplicación, con el cursor puesto también cuenta como dejarla.
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';

import { ListaPorMarcar, sinVacios } from '@shared/components/ListaPorMarcar';
import type { Paso } from '@shared/services/contenido/lider';

/** Qué había cuando se empezó a tocar, y cómo ha quedado. */
export interface CambioDeLista {
  readonly antes: readonly Paso[];
  readonly ahora: readonly Paso[];
}

/** Lo que puede pedir quien está a punto de hacer otra cosa con la cita. */
export interface ListaQueSeAsienta {
  /** Guarda lo que falte. Devuelve si está todo a salvo; nunca lanza. */
  readonly asentar: () => Promise<boolean>;
}

export interface PropsPuntosPorTratar {
  readonly ref?: Ref<ListaQueSeAsienta> | undefined;
  /** Los que hay guardados. */
  readonly puntos: readonly Paso[];
  /** Falla si no se ha guardado. De decirlo se ocupa quien lo pone. */
  readonly alGuardar: (cambio: CambioDeLista) => Promise<unknown>;
}

const iguales = (unos: readonly Paso[], otros: readonly Paso[]): boolean =>
  JSON.stringify(unos) === JSON.stringify(otros);

export function PuntosPorTratar({ ref, puntos, alGuardar }: PropsPuntosPorTratar) {
  const { t } = useTranslation();
  /** Lo que se está tocando. Sin nada, se ve lo guardado. */
  const [visto, setVisto] = useState<CambioDeLista | null>(null);
  const enCurso = useRef<CambioDeLista | null>(null);
  const guardando = useRef(false);
  const otraVez = useRef(false);
  const salida = useRef<Promise<boolean>>(Promise.resolve(true));

  const poner = (cambio: CambioDeLista | null): void => {
    enCurso.current = cambio;
    setVisto(cambio);
  };

  // De uno en uno. Marcar y desmarcar deprisa son dos cambios: el segundo no puede partir de
  // lo de antes del primero, o parecería que no ha cambiado nada.
  const guardar = (): Promise<boolean> => {
    if (guardando.current) otraVez.current = true;
    else salida.current = guardarYa();
    return salida.current;
  };
  const guardarYa = async (): Promise<boolean> => {
    if (enCurso.current === null) return true;
    const { antes, ahora } = enCurso.current;
    const limpios = sinVacios(ahora);
    // La línea recién abierta todavía no dice nada, y no se puede cerrar bajo el cursor.
    const conHueco = limpios.length !== ahora.length;
    if (iguales(antes, limpios)) {
      if (!conHueco) poner(null);
      return true;
    }
    guardando.current = true;
    const bien = await alGuardar({ antes, ahora: limpios }).then(
      () => true,
      () => false,
    );
    guardando.current = false;
    // Si no ha salido se queda escrito, y se vuelve a intentar con lo siguiente que se toque.
    if (bien) {
      const sigue = enCurso.current;
      poner(
        sigue === null || (sigue.ahora === ahora && !conHueco)
          ? null
          : { antes: limpios, ahora: sigue.ahora },
      );
    }
    if (!otraVez.current) return bien;
    otraVez.current = false;
    return guardarYa();
  };

  const alIrse = useRef(guardar);
  useEffect(() => {
    alIrse.current = guardar;
  });
  useEffect(() => {
    const suscripcion = AppState.addEventListener('change', (estado) => {
      if (estado !== 'active') void alIrse.current();
    });
    return () => {
      suscripcion.remove();
      void alIrse.current();
    };
  }, []);

  useImperativeHandle(ref, () => ({ asentar: () => alIrse.current() }), []);

  return (
    <ListaPorMarcar
      pasos={visto?.ahora ?? puntos}
      alCambiar={(ahora) => poner({ antes: enCurso.current?.antes ?? puntos, ahora })}
      alTerminar={() => void guardar()}
      campo={t('agenda.encuentro.punto')}
      anadir={t('agenda.encuentro.anadirPunto')}
      quitar={(texto) => t('agenda.encuentro.quitarPunto', { texto })}
    />
  );
}
