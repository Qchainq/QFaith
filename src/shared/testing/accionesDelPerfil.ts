// Lo que el arranque le da al Perfil, para las pruebas que solo lo pintan.
const nadaQueConfirmar = async () => ({ tipo: 'porConfirmar' }) as const;

export const ACCIONES_DEL_PERFIL = {
  alAbrirProgreso: () => undefined,
  alCambiarContrasena: async () => 'hecho' as const,
  cambioDeCorreo: {
    pedir: nadaQueConfirmar,
    pedirOtro: nadaQueConfirmar,
    confirmar: nadaQueConfirmar,
  },
};
