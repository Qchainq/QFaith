// Lo que hay guardado de alguien, cuando ya se sabe: mientras llega, si no se puede abrir y si
// todavía no se ha empezado nada.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida } from '@shared/errores/fallos';

import { useLosAcompanamientos, useRegistros } from '../../hooks/useRegistros';
import type { Proceso } from '../../models/registros';
import type { LoDeUnaPersona } from '../../use-cases/reunir';
import type { PropsVista } from '../vista';

interface DeQuien extends Pick<PropsVista, 'persona' | 'alVolver'> {
  /** Ya traducido: el de la pantalla que se va a ver. */
  readonly titulo: string;
}

export function ConLoSuyo({
  persona,
  titulo,
  alVolver,
  children,
}: DeQuien & { readonly children: (lo: LoDeUnaPersona) => ReactNode }) {
  const { t } = useTranslation();
  const registros = useRegistros();
  const { de } = useLosAcompanamientos();
  const sinCargar = cargaFallida(registros);
  if (sinCargar !== null) {
    return <PantallaConError titulo={titulo} carga={sinCargar} alVolver={alVolver} />;
  }
  if (registros.data === undefined) {
    return (
      <PantallaBase
        titulo={titulo}
        alVolver={alVolver}
        mensajeCargando={t('acompanamiento.proceso.cargando')}
      />
    );
  }
  return <>{children(de(persona.id))}</>;
}

/** Con el que está en marcha. Sin ninguno, invita a empezar. */
export function ConSuProceso({
  alAbrir,
  children,
  ...deQuien
}: DeQuien &
  Pick<PropsVista, 'alAbrir'> & {
    readonly children: (proceso: Proceso, lo: LoDeUnaPersona) => ReactNode;
  }) {
  return (
    <ConLoSuyo {...deQuien}>
      {(lo) =>
        lo.proceso === null ? (
          <SinProceso {...deQuien} alAbrir={alAbrir} />
        ) : (
          children(lo.proceso, lo)
        )
      }
    </ConLoSuyo>
  );
}

export function SinProceso({
  persona,
  titulo,
  alAbrir,
  alVolver,
}: DeQuien & Pick<PropsVista, 'alAbrir'>) {
  const { t } = useTranslation();
  return (
    <PantallaBase titulo={titulo} alVolver={alVolver}>
      <EstadoVacio
        icono="hoja"
        tinte="arcilla"
        titulo={t('acompanamiento.proceso.sinProceso.titulo')}
        mensaje={t('acompanamiento.proceso.sinProceso.mensaje', { nombre: persona.nombre })}
        loTuyo
      >
        <Boton
          etiqueta={t('acompanamiento.proceso.sinProceso.empezar')}
          onPress={() => alAbrir({ que: 'empezar' })}
        />
      </EstadoVacio>
    </PantallaBase>
  );
}

/** Se quitó en otro teléfono, y quien lo abre no lo sabe. */
export function YaNoEsta({ titulo, alVolver }: Pick<DeQuien, 'titulo' | 'alVolver'>) {
  const { t } = useTranslation();
  return (
    <PantallaBase titulo={titulo} alVolver={alVolver}>
      <EstadoVacio icono="hoja" tinte="arcilla" mensaje={t('notificaciones.apertura.noExiste')} />
    </PantallaBase>
  );
}
