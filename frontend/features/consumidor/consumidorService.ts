import { apiClient } from '../../api/apiClient';

export interface FeedItem {
  id: string;
  id_real: number;
  type: 'oferta' | 'publicacion';
  id_negocio: number;
  nombre_negocio: string;
  titulo: string;
  descripcion: string;
  url_imagen: string | null;
  fecha: string;
  estado?: string;
  es_publica?: boolean;
  costo_en_puntos?: number | null;
  premio_en_puntos?: number | null;
  premio_en_sellos?: number | null;
  limite_existencias?: number | null;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
  id_oferta?: number | null;
  habilitar_comentarios?: boolean;
  nombre_sucursal?: string | null;
  likes?: number | null;
  dislikes?: number | null;
  reaccion_usuario?: string | null;
}

export interface NegocioBusqueda {
  id: number;
  nombre: string;
  descripcion: string | null;
  total_sucursales: number;
  calificacion_promedio: number | null;
}

export interface SucursalInfo {
  id: number;
  nombre: string;
  calle: string;
  numero_exterior: string;
  colonia: string;
  ciudad: string;
  estado: string;
  codigo_postal: string;
  calificacion_promedio: number | null;
  total_resenas: number;
}

export interface NegocioDetalle {
  id: number;
  nombre: string;
  descripcion: string | null;
  sucursales: SucursalInfo[];
}

export const consumidorService = {
  obtenerFeedConsumidor: async (): Promise<{ feed_items: FeedItem[] }> => {
    try {
      const response = await apiClient.get('/consumidor/feed');
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.detail || 'Error al cargar el feed.');
    }
  },

  buscarNegocios: async (query: string = ''): Promise<NegocioBusqueda[]> => {
    const response = await apiClient.get(`/consumidor/negocios/buscar?query=${encodeURIComponent(query)}`);
    return response.data;
  },

  obtenerDetalleNegocio: async (idNegocio: number): Promise<NegocioDetalle> => {
    const response = await apiClient.get(`/consumidor/negocios/${idNegocio}/detalle`);
    return response.data;
  },

  afiliarseNegocio: async (idNegocio: number, idsSucursales: number[] = []): Promise<{ mensaje: string; id_cartera?: number }> => {
    const response = await apiClient.post(`/consumidor/negocios/${idNegocio}/afiliarse`, {
      ids_sucursales: idsSucursales,
    });
    return response.data;
  },

  reaccionarPublicacion: async (idPublicacion: number, tipoReaccion: 'like' | 'dislike') => {
    const response = await apiClient.post(`/lealtad/publicaciones/${idPublicacion}/reaccionar`, {
      tipo_reaccion: tipoReaccion,
    });
    return response.data;
  },
};
