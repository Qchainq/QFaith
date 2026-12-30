// Lo que se puede organizar de una iglesia, cada cosa en su sitio. Pantalla pura.
//
// Quien solo lleva un grupo ve lo de sus grupos y nada más.
import { useTranslation } from 'react-i18next';

import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { NombreIcono } from '@shared/components/Icono';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import type { CargaFallida } from '@shared/errores/fallos';
import type { NombreTinte } from '@shared/theme/tokens';

import { CodigoDeIglesia } from '../components/CodigoDeIglesia';

export type ParteDeOrganizar =
  'solicitudes' | 'personas' | 'grupos' | 'eventos' | 'sermones' | 'datos';

const ASPECTO: Readonly<Record<ParteDeOrganizar, { icono: NombreIcono; tinte: NombreTinte }>> = {
  solicitudes: { icono: 'hecho', tinte: 'oliva' },
  personas: { icono: 'persona', tinte: 'arcilla' },
  grupos: { icono: 'reunion', tinte: 'azul' },
  eventos: { icono: 'calendario', tinte: 'dorado' },
  sermones: { icono: 'sermones', tinte: 'oliva' },
  datos: { icono: 'configuracion', tinte: 'neutro' },
};

export interface PropsPantallaOrganizar {
  readonly nombre: string;
  readonly codigo: string;
  /** Las que le tocan a esta persona. */
  readonly partes: readonly ParteDeOrganizar[];
  /** Cuántas personas esperan respuesta. */
  readonly solicitudes: number;
  readonly sinCargar: CargaFallida | null;
  readonly alAbrir: (parte: ParteDeOrganizar) => void;
  readonly alCerrar: () => void;
}

export function PantallaOrganizar({
  nombre,
  codigo,
  partes,
  solicitudes,
  sinCargar,
  alAbrir,
  alCerrar,
}: PropsPantallaOrganizar) {
  const { t } = useTranslation();
  return (
    <PantallaBase titulo={t('iglesia.organizar.titulo')} descripcion={nombre} alVolver={alCerrar}>
      <Desplazable>
        <AvisoDeCarga carga={sinCargar} />
        <GrupoFilas>
          {partes.map((parte) => (
            <Fila
              key={parte}
              {...ASPECTO[parte]}
              titulo={t(`iglesia.organizar.partes.${parte}.titulo`)}
              detalle={
                parte === 'solicitudes' && solicitudes > 0
                  ? t('iglesia.organizar.esperan', { count: solicitudes })
                  : t(`iglesia.organizar.partes.${parte}.detalle`)
              }
              alPulsar={() => alAbrir(parte)}
            />
          ))}
        </GrupoFilas>
        <CodigoDeIglesia nombre={nombre} codigo={codigo} />
        <NotaPrivada texto={t('iglesia.organizar.nuncaSeVe')} />
      </Desplazable>
    </PantallaBase>
  );
}
