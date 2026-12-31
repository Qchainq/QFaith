// Contenedor de Explorar: sabe qué puertas llevan hoy a alguna parte.
import { useModulosQueHay } from '../hooks/useModulosQueHay';
import { PantallaExplorar, type PropsPantallaExplorar } from './PantallaExplorar';

export type PropsExplorarContenedor = Omit<PropsPantallaExplorar, 'hay'>;

export function ExplorarContenedor(acciones: PropsExplorarContenedor) {
  return <PantallaExplorar hay={useModulosQueHay()} {...acciones} />;
}
