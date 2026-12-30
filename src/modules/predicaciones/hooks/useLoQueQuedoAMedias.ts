// Al abrir una que se dejó a medio cambiar en el formulario de antes, lo escrito se pone en
// el taller.
//
// Si no se puede guardar, el borrador se queda donde está y se intenta la próxima vez.
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useRepositorioBorradores } from '@modules/borradores/hooks/useBorradores';

import { esquemaFormularioDeAntes } from '../models/formularioDeAntes';
import { TIPO_PREDICACION } from '../repositories/repositorioPredicaciones';
import { loQueCambio } from '../use-cases/loQueQuedoAMedias';
import { useCambiarPredicacion } from './usePredicaciones';

/** Devuelve si se acaba de traer algo, para decirlo. */
export function useLoQueQuedoAMedias(id: string): boolean {
  const { t } = useTranslation();
  const borradores = useRepositorioBorradores();
  const { mutateAsync: cambiar } = useCambiarPredicacion();
  const [traido, setTraido] = useState(false);
  const mirado = useRef<string | null>(null);

  useEffect(() => {
    if (mirado.current === id) return;
    mirado.current = id;
    const lugar = { tipo: TIPO_PREDICACION, clave: id } as const;
    void (async () => {
      const { contenido } = await borradores.leer(lugar, esquemaFormularioDeAntes);
      if (contenido === null) return;
      await cambiar({ id, ...loQueCambio(t, contenido) });
      await borradores.quitar(lugar);
      setTraido(true);
    })().catch(() => undefined);
  }, [borradores, cambiar, id, t]);

  return traido;
}
