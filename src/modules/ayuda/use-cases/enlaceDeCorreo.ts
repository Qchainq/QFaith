/** Abre la aplicación de correo con el mensaje empezado. Lo envía la persona, si quiere. */
export function enlaceDeCorreo(mensaje: {
  readonly para: string;
  readonly asunto: string;
  readonly cuerpo: string;
}): string {
  const { para, asunto, cuerpo } = mensaje;
  // `URLSearchParams` escribiría los espacios como «+», y hay correos que los dejan así.
  return `mailto:${para}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
}
