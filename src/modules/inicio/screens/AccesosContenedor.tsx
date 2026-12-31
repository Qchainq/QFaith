// Contenedor de los accesos rápidos. Lo que se elige va con la persona a sus otros teléfonos,
// cifrado: también lo que alguien tiene a mano dice cosas de él.
import { useMiExperiencia } from '../hooks/useMiExperiencia';
import { PantallaAccesos } from './PantallaAccesos';

export function AccesosContenedor() {
  const { accesos, hay, rapidos, seApunta, llevaCuentas, inicio, ...mia } = useMiExperiencia();
  return (
    <PantallaAccesos
      accesos={accesos}
      hay={hay}
      rapidos={rapidos}
      seApunta={seApunta}
      llevaCuentas={llevaCuentas}
      suyos={inicio.accesos !== null || inicio.rapidos !== null}
      cargando={mia.cargando}
      sinCargar={mia.sinCargar}
      fallo={mia.fallo}
      alCambiar={mia.cambiar}
    />
  );
}
