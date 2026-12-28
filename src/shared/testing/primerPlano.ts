// La aplicación delante, que es cuando se puede pedir a alguien que se identifique.
// En las pruebas React Native no dice en qué estado está.
import { AppState } from 'react-native';

export function ponerEnPrimerPlano(): void {
  Object.assign(AppState, { currentState: 'active' });
}
