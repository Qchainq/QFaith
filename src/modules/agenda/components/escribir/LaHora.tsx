// A qué hora es, y cuánto dura lo que dura.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { CampoHora } from '@shared/components/CampoHora';
import { Opciones } from '@shared/components/Opciones';

import { horaMas, type FormularioApunte } from '../../use-cases/formularioApunte';

const DURACIONES = [30, 60, 90, 120] as const;

export function LaHora({
  valores,
  alCambiar,
  buscar,
}: {
  readonly valores: FormularioApunte;
  readonly alCambiar: (cambio: Partial<Pick<FormularioApunte, 'hora' | 'horaFin'>>) => void;
  /** Cómo buscar un hueco, para quien no sabe a qué hora. */
  readonly buscar: ReactNode;
}) {
  const { t } = useTranslation();
  const { clase, hora, horaFin, dura } = valores;
  const esCita = clase === 'cita';
  return (
    <>
      <CampoHora
        conAyuda
        etiqueta={t(esCita ? 'agenda.escribir.empieza' : 'agenda.escribir.aLas')}
        valor={hora}
        alCambiar={(escrita) => alCambiar({ hora: escrita })}
      />
      {hora === '' || !esCita ? null : (
        <>
          <Opciones
            titulo={t('agenda.escribir.dura')}
            opciones={DURACIONES.map((minutos) => ({
              valor: minutos as number,
              etiqueta: t(`agenda.escribir.duraciones.${minutos}`),
            }))}
            valor={horaFin === '' ? 0 : (dura ?? 0)}
            alElegir={(minutos) => alCambiar({ horaFin: horaMas(hora, minutos) })}
          />
          <CampoHora
            etiqueta={t('agenda.escribir.acaba')}
            valor={horaFin}
            alCambiar={(escrita) => alCambiar({ horaFin: escrita })}
          />
        </>
      )}
      {buscar}
      {hora === '' ? null : (
        <Boton
          variante="texto"
          etiqueta={t(esCita ? 'agenda.todoElDia' : 'agenda.sinHora')}
          onPress={() => alCambiar({ hora: '' })}
        />
      )}
    </>
  );
}
