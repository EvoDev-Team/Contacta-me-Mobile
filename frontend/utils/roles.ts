import { Href } from 'expo-router';

export type Rol = 'admin' | 'dueno' | 'empleado' | 'consumidor';

export type Accion =
  | 'ver_inicio'
  | 'agenda'
  | 'lealtad_operar'
  | 'lealtad_gestionar'
  | 'instalar_soluciones'
  | 'configuracion_negocio'
  | 'ver_todos_usuarios'
  | 'panel_admin';

const PERMISOS: Record<Accion, Rol[]> = {
  ver_inicio: ['dueno', 'empleado', 'admin'],
  agenda: ['dueno', 'empleado', 'admin'],
  lealtad_operar: ['dueno', 'empleado', 'admin'],
  lealtad_gestionar: ['dueno', 'empleado', 'admin'],
  instalar_soluciones: ['dueno', 'admin'],
  configuracion_negocio: ['dueno', 'admin'],
  ver_todos_usuarios: ['admin'],
  panel_admin: ['admin'],
};

export const esRolValido = (rol: string): rol is Rol => {
  return ['admin', 'dueno', 'empleado', 'consumidor'].includes(rol);
};

/**
 * Helper de UX (solo oculta/muestra acciones). La seguridad real está en el
 * backend mediante dependencias que devuelven 403.
 */
export const puede = (rol: string, accion: Accion): boolean => {
  if (!esRolValido(rol)) return false;
  return PERMISOS[accion].includes(rol);
};

/**
 * Devuelve el home correspondiente al rol:
 * consumidor -> /feed, dueno|empleado -> /inicio, admin -> /admin
 */
export const homePorRol = (rol: string): Href => {
  if (rol === 'consumidor') return '/feed';
  if (rol === 'admin') return '/admin';
  return '/inicio';
};
