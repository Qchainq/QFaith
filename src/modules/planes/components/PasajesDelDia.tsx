// Lo que se lee en un día. Tocar uno lo abre en la Biblia, y al volver se sigue aquí.
//
// Con varios, cada uno se marca según se lee, que un día largo se lee a ratos. Con uno solo no
// hay casilla: marcarlo y marcar la lectura serían lo mismo.
import { useTranslation } from 'react-i18next';

import { FilasDePasajes } from '@modules/biblia/components/FilasDePasajes';
import { Casilla } from '@shared/components/Casilla';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { referenciaLegible, type Referencia } from '@shared/services/contenido/referencia';

import { minutosDe } from '../models/lectura';
import { claveDePasaje, comoReferencia, type DiaPlan } from '../models/plan';

export interface PropsPasajesDelDia {
  readonly dia: DiaPlan;
  /** Cuando es uno solo, lo que dice debajo. Ya traducido por quien llama. */
  readonly detalle: string;
  /** Los que ya se han leído, por su clave. */
  readonly hechos: ReadonlySet<string>;
  /** Sin ello solo se abren: el día ya está leído, o lo que hay apuntado no se puede tocar. */
  readonly alMarcar?: ((pasaje: string, leido: boolean) => void) | undefined;
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
}

export function PasajesDelDia({ dia, detalle, hechos, alMarcar, alLeer }: PropsPasajesDelDia) {
  const { t } = useTranslation();
  const { referencias, lectura } = dia;
  const deCadaUno = (clave: string, i: number): string =>
    lectura === undefined
      ? // Las dos de un mismo día no pueden llamarse igual.
        t('planes.propio.lectura.posicion', { numero: i + 1, total: referencias.length })
      : t('planes.propio.lectura.minutos', { count: minutosDe([clave]) });

  const [primera] = referencias;
  if (primera === undefined) return null;
  if (referencias.length === 1) {
    return <FilasDePasajes pasajes={[comoReferencia(primera)]} detalle={detalle} alLeer={alLeer} />;
  }
  return (
    <GrupoFilas>
      {referencias.map((referencia, i) => {
        const clave = claveDePasaje(referencia);
        const pasaje = comoReferencia(referencia);
        const marcada = hechos.has(clave);
        const nombre = referenciaLegible(t, pasaje);
        return alMarcar === undefined ? (
          <Fila
            key={clave}
            icono="biblia"
            tinte="azul"
            titulo={nombre}
            detalle={deCadaUno(clave, i)}
            {...(alLeer === undefined ? {} : { alPulsar: () => alLeer(pasaje) })}
          />
        ) : (
          <Casilla
            key={clave}
            etiqueta={nombre}
            detalle={deCadaUno(clave, i)}
            marcada={marcada}
            alCambiar={() => alMarcar(clave, !marcada)}
            {...(alLeer === undefined ? {} : { alAbrir: () => alLeer(pasaje) })}
          />
        );
      })}
    </GrupoFilas>
  );
}
