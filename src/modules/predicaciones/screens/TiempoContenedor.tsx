// El tiempo para preparar una: verlo entero, y apartar más. Reúne lo que necesitan sus dos
// pantallas y espera a tenerlo: con media agenda se propondrían horas ya cogidas.
import { useTranslation } from 'react-i18next';

import { elDiaDe } from '@modules/agenda/hooks/useAhora';
import type { AvisosDelFormulario } from '@modules/notificaciones/components/SeccionRecordatorio';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
import type { RecordatorioPedido } from '@shared/services/notificaciones/servicioNotificaciones';

import {
  conDiaPorDelante,
  useApartarTiempo,
  useDondePreparar,
  useTiempoApartado,
  type RatosApartados,
} from '../hooks/useTiempoParaPreparar';
import type { Predicacion } from '../models/predicacion';
import { PantallaApartarTiempo } from './PantallaApartarTiempo';
import { PantallaTiempoApartado } from './PantallaTiempoApartado';

interface Comunes {
  readonly predicacion: Predicacion;
  readonly ahora: Date;
  readonly alVolver: () => void;
}

export function TiempoApartadoContenedor({
  recien,
  alApartarse,
  alApartar,
  alAbrirRato,
  ...comunes
}: Comunes & {
  readonly recien: RatosApartados | undefined;
  readonly alApartarse: (recien: RatosApartados | undefined) => void;
  readonly alApartar: () => void;
  readonly alAbrirRato: ((id: string) => void) | undefined;
}) {
  const { t } = useTranslation();
  const { predicacion, ahora, alVolver } = comunes;
  const tiempo = useTiempoApartado(predicacion, ahora);
  const { quitar, devolver, deshacer } = useApartarTiempo(predicacion, ahora);
  if (tiempo === null) {
    return (
      <PantallaBase
        titulo={t('predicaciones.preparar.titulo')}
        forma="centrada"
        alVolver={alVolver}
        mensajeCargando={t('agenda.cargando')}
      />
    );
  }
  return (
    <PantallaTiempoApartado
      predicacion={predicacion}
      tiempo={tiempo}
      hoy={elDiaDe(ahora)}
      recien={recien}
      quitar={quitar}
      devolver={devolver}
      alDeshacer={async (hecho) => {
        await deshacer(hecho);
        alApartarse(undefined);
      }}
      alApartar={conDiaPorDelante(predicacion, ahora) ? alApartar : undefined}
      alAbrirRato={alAbrirRato}
      alVolver={alVolver}
    />
  );
}

export function ApartarTiempoContenedor({
  predicacion,
  ahora,
  avisos,
  alApartarse,
  alVolver,
}: Comunes & {
  readonly avisos: AvisosDelFormulario;
  readonly alApartarse: (
    recien: RatosApartados,
    pedido: RecordatorioPedido | undefined,
  ) => Promise<void>;
}) {
  const { t } = useTranslation();
  const { fecha } = predicacion;
  const tiempo = useTiempoApartado(predicacion, ahora);
  const { donde, preparacion, cargando, sinCargar } = useDondePreparar(
    fecha ?? elDiaDe(ahora),
    ahora,
  );
  const { apartar } = useApartarTiempo(predicacion, ahora);
  const titulo = t('predicaciones.preparar.titulo');

  if (sinCargar !== null) {
    return <PantallaConError titulo={titulo} carga={sinCargar} alVolver={alVolver} />;
  }
  if (cargando || tiempo === null) {
    return (
      <PantallaBase
        titulo={titulo}
        forma="centrada"
        alVolver={alVolver}
        mensajeCargando={t('agenda.cargando')}
      />
    );
  }
  // Se le quitó el día en otro teléfono mientras se miraba.
  if (fecha === null || !conDiaPorDelante(predicacion, ahora)) {
    return (
      <PantallaBase titulo={titulo} forma="centrada" alVolver={alVolver}>
        <EstadoVacio
          icono="duracion"
          tinte="azul"
          mensaje={t('predicaciones.preparar.sinDiaPorDelante')}
        />
      </PantallaBase>
    );
  }
  return (
    <PantallaApartarTiempo
      key={predicacion.id}
      predicacion={{ ...predicacion, fecha }}
      donde={donde}
      preparacion={preparacion}
      yaHay={tiempo.minutos}
      porMover={tiempo.fuera}
      ahora={ahora}
      avisos={avisos}
      alApartar={async (que, pedido) => alApartarse(await apartar(que), pedido)}
      alCancelar={alVolver}
    />
  );
}
