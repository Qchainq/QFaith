// Preguntar a un modelo de verdad antes de encender el Acompañante, o de cambiarlo por otro.
//
// Se lanza a mano con `npm run ia:evaluar`, con la clave en el entorno. No forma parte de
// `npm test`: sale a la red, cuesta dinero y lo que da no es un «pasa» o «no pasa», sino algo
// que tiene que leer una persona. Corre en Node, como las de integración, por el `fetch`.
const base = require('./jest.integracion.config');

module.exports = {
  ...base,
  testMatch: ['<rootDir>/src/shared/services/ia/__tests__/modelo.evaluacion.ts'],
  // Son varios cientos de preguntas.
  testTimeout: 3 * 60 * 60 * 1000,
};
