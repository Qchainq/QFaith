// Pestaña de Biblia. El módulo vive en su contenedor; esta pantalla existe
// solo como punto de entrada de la pestaña (Documento 10).
import { BibliaContenedor, type PropsBibliaContenedor } from './BibliaContenedor';

export function PantallaBiblia({ porSeguir }: PropsBibliaContenedor) {
  return <BibliaContenedor porSeguir={porSeguir} />;
}
