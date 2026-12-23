export type RutaSolucion = '/agenda' | '/lealtad';

export const SOLUCIONES_UI: Record<RutaSolucion, {
  iconName: string;
  watermarkIconName: string;
  gradientColors: readonly [string, string, ...string[]];
  shadowColor: string;
  descripcion: string;
  icono: string;
}> = {
  '/agenda': {
    iconName: 'calendar',
    watermarkIconName: 'calendar-outline',
    gradientColors: ['#1e3a8a', '#3b82f6', '#00d4ff'],
    shadowColor: '#3b82f6',
    descripcion: 'Gestión inteligente de citas y reservas en tiempo real.',
    icono: 'calendar',
  },
  '/lealtad': {
    iconName: 'star',
    watermarkIconName: 'star-outline',
    gradientColors: ['#4c1d95', '#8b5cf6', '#d946ef'],
    shadowColor: '#8b5cf6',
    descripcion: 'Fideliza a tus clientes con puntos, sellos y ofertas dinámicas.',
    icono: 'star',
  },
};

export const esRutaSoportada = (ruta: string | null | undefined): ruta is RutaSolucion =>
  ruta === '/agenda' || ruta === '/lealtad';

export const formatearHerramientasInstaladas = (
  solucionesDb: any[]
): { id: number; nombre: string; ruta: RutaSolucion; icono: string }[] =>
  solucionesDb.reduce<{ id: number; nombre: string; ruta: RutaSolucion; icono: string }[]>((acc, item) => {
    const solucion = item?.solucion;
    const ruta = solucion?.ruta_frontend;
    if (!solucion || !esRutaSoportada(ruta)) return acc;
    acc.push({
      id: solucion.id,
      nombre: solucion.nombre,
      ruta,
      icono: SOLUCIONES_UI[ruta].icono,
    });
    return acc;
  }, []);
