// Contenedor de la suscripción.
import { useTranslation } from 'react-i18next';

import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';
import { pagosEnUso, type PuertoPagos } from '@shared/services/suscripcion/puertoPagos';
import type { RepositorioSuscripcion } from '@shared/services/suscripcion/repositorioSuscripcion';

import { PantallaSuscripcion } from './PantallaSuscripcion';
import {
  useComprar,
  useProductos,
  useRestaurarCompras,
  useSuscripcionActual,
} from '../hooks/useSuscripcion';

export interface PropsSuscripcionContenedor {
  readonly alVolver: () => void;
  /** Inyectables para las pruebas: evitan depender de la red y de la tienda. */
  readonly pagos?: PuertoPagos;
  readonly repositorio?: RepositorioSuscripcion;
}

export function SuscripcionContenedor({
  alVolver,
  pagos = pagosEnUso,
  repositorio,
}: PropsSuscripcionContenedor) {
  const { t } = useTranslation();
  const suscripcion = useSuscripcionActual(pagos, repositorio);
  const productos = useProductos(pagos);
  const comprar = useComprar(pagos);
  const restaurar = useRestaurarCompras(pagos);

  // A quien está pagando no se le puede decir «no tienes suscripción» porque no
  // haya conexión.
  const sinCargar = cargaFallida(suscripcion);
  if (sinCargar !== null) {
    return (
      <PantallaConError titulo={t('suscripcion.titulo')} carga={sinCargar} alVolver={alVolver} />
    );
  }

  return (
    <PantallaSuscripcion
      suscripcion={suscripcion.data ?? null}
      productos={productos.data ?? []}
      cargando={pagos.disponible && suscripcion.isPending}
      sinProductos={cargaFallida(productos)}
      nadaQueRestaurar={restaurar.data?.length === 0}
      fallo={falloDeLoUltimo(
        [comprar, 'suscripcion.errores.comprar'],
        [restaurar, 'suscripcion.errores.restaurar'],
      )}
      comprando={comprar.isPending}
      restaurando={restaurar.isPending}
      alComprar={(productoId) => comprar.mutate(productoId)}
      alRestaurar={pagos.disponible ? () => restaurar.mutate() : null}
      alVolver={alVolver}
    />
  );
}
