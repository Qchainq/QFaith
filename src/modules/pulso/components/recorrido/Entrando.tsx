// Lo que se acaba de tocar, mientras se guarda. Son milésimas: se enseña ya con su cabecera,
// para que de Inicio al pasaje no pase por delante otra pantalla.
import { useTranslation } from 'react-i18next';

import { PantallaBase } from '@shared/components/PantallaBase';
import { ProveedorTono, useTema } from '@shared/theme/ProveedorTema';

import { PASOS_DEL_PULSO } from '../../models/recorrido';
import type { EstadoPulso } from '../../models/pulso';
import { TONO_DE } from '../aspecto';
import { CabeceraDelAnimo } from '../CabeceraDelAnimo';
import { PorDondeSeVa } from './MarcoDelPaso';

export function Entrando({ estado }: { readonly estado: EstadoPulso }) {
  return (
    <ProveedorTono tono={TONO_DE[estado]}>
      <Dentro estado={estado} />
    </ProveedorTono>
  );
}

function Dentro({ estado }: { readonly estado: EstadoPulso }) {
  const { t } = useTranslation();
  const { colores, tono } = useTema();
  const titulo = t(`pulso.hoy.${estado}`);
  return (
    <PantallaBase
      titulo={titulo}
      sinPestanas
      seCierra
      propia={{
        color: colores.tonos[tono].cabecera,
        pintada: (
          <CabeceraDelAnimo
            estado={estado}
            titulo={titulo}
            bajo={<PorDondeSeVa cual={1} de={PASOS_DEL_PULSO.length} />}
          />
        ),
      }}
    />
  );
}
