import { AsyncLocalStorage } from 'node:async_hooks';
export const contexto = new AsyncLocalStorage<any>();
export function actual() {
  const valor = contexto.getStore();
  if (!valor) throw new Error('Solicitud fuera de contexto');
  return valor;
}
