// Cuánto alto queda a la vista con el teclado abierto. Cerrado, `null`.
//
// Para lo que tiene que hacer sitio mientras se escribe. Apartarse del teclado ya lo hace
// `PantallaBase`.
import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

export function useSobreElTeclado(): number | null {
  const [libre, setLibre] = useState<number | null>(null);
  useEffect(() => {
    const oyentes = [
      Keyboard.addListener('keyboardDidShow', ({ endCoordinates }) =>
        setLibre(endCoordinates.screenY),
      ),
      Keyboard.addListener('keyboardDidHide', () => setLibre(null)),
    ];
    return () => oyentes.forEach((oyente) => oyente.remove());
  }, []);
  return libre;
}
