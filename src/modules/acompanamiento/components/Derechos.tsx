// Lo que puede hacer siempre quien es acompañado, y lo que nadie puede pedirle.
//
// Se lee entero antes de aceptar, y está a un toque mientras dura. Los textos los aprueba quien
// lleva el proyecto: no se cambian de paso.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import type { NombreIcono } from '@shared/components/Icono';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';

import { Puntos } from './Puntos';

const PUEDES = [
  { cual: 'decirNo', icono: 'hecho' },
  { cual: 'parar', icono: 'pausar' },
  { cual: 'ver', icono: 'ver' },
  { cual: 'otra', icono: 'persona' },
  { cual: 'contar', icono: 'conversacion' },
] as const satisfies readonly { cual: string; icono: NombreIcono }[];

const NADIE = ['secreto', 'obediencia', 'dinero', 'intimo'] as const;

export function Derechos() {
  const { t } = useTranslation();
  return (
    <>
      <Superficie>
        <Puntos
          puntos={PUEDES.map(({ cual, icono }) => ({
            icono,
            titulo: t(`miProceso.derechos.${cual}.titulo`),
            texto: t(`miProceso.derechos.${cual}.texto`),
          }))}
        />
      </Superficie>
      <Seccion titulo={t('miProceso.derechos.nadie.titulo')}>
        <Superficie>
          <Puntos
            puntos={NADIE.map((cual) => ({
              icono: 'cerrar',
              texto: t(`miProceso.derechos.nadie.${cual}`),
            }))}
          />
        </Superficie>
      </Seccion>
      <Aviso tinte="arcilla" texto={t('miProceso.derechos.siPasa')} />
    </>
  );
}
