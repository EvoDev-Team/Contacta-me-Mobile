import { apiClient } from '../../api/apiClient';

export interface PlanAdmin {
  id: number;
  nombre_plan: string;
  limite_soluciones: number;
  limite_sucursales: number;
  limite_empleados: number;
  limite_consumidores: number;
  limite_productos: number;
}

export interface SucursalAdmin {
  id: number;
  nombre: string;
  calle: string;
  numero_exterior: string;
  numero_interior: string | null;
  colonia: string;
  ciudad: string;
  estado: string;
  pais: string;
  codigo_postal: string;
  calificacion_promedio: number | null;
  total_resenas: number;
}

export interface NegocioAdmin {
  id: number;
  nombre: string;
  descripcion: string | null;
  dueno: {
    id: number;
    nombre: string;
    correo: string;
  };
  plan: PlanAdmin;
  sucursales: SucursalAdmin[];
  soluciones_instaladas: number[];
}

export interface UsuarioAdmin {
  id: number;
  nombre: string;
  correo: string;
  rol: string;
  es_admin_sistema: boolean;
  nombre_negocio: string | null;
  nombre_sucursal: string | null;
  id_negocio: number | null;
  id_sucursal: number | null;
}

export const adminService = {
  obtenerNegocios: async (): Promise<NegocioAdmin[]> => {
    try {
      const response = await apiClient.get<NegocioAdmin[]>('/admin/negocios');
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.detail || 'Error al cargar los negocios.');
    }
  },

  obtenerUsuarios: async (): Promise<UsuarioAdmin[]> => {
    try {
      const response = await apiClient.get<UsuarioAdmin[]>('/admin/usuarios');
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.detail || 'Error al cargar los usuarios.');
    }
  },
};
