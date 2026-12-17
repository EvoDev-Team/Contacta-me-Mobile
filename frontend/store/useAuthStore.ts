import { create } from 'zustand';
import { borrarSesion, guardarSesion, leerSesion } from './sessionStorage';

// 🌟 Definimos la estructura de una herramienta instalada
export interface Herramienta {
  id: number; // 🌟 AÑADIDO: Vital para poder decirle al backend cuál borrar
  nombre: string;
  ruta: string;
  icono: string;
}

interface AuthState {
  token: string | null;
  refreshToken: string | null;
  userName: string;
  rol: string;
  negocioName: string;
  sucursalName: string;
  negocioId: number | null;
  sucursalId: number | null;
  herramientasActivas: Herramienta[];
  sesionHidratada: boolean;

  setToken: (token: string) => void;
  setRefreshToken: (refreshToken: string) => void;
  setRol: (rol: string) => void;
  iniciarSesion: (data: { token: string; refreshToken: string; userName: string; rol: string }) => void;
  actualizarTokens: (token: string, refreshToken: string) => void;
  setUsuarioBasico: (userName: string, rol: string) => void;
  setDashboardData: (
    user: string,
    negocio: string,
    sucursal: string,
    negocioId: number | null,
    sucursalId?: number | null
  ) => void;
  setContextoAdmin: (
    negocioId: number,
    negocioName: string,
    sucursalId: number,
    sucursalName: string
  ) => void;
  setHerramientas: (herramientas: Herramienta[]) => void;
  addHerramienta: (herramienta: Herramienta) => void;
  removeHerramienta: (id_solucion: number) => void;
  hidratarSesion: () => Promise<void>;
  logout: () => void;
}

const persistirSesion = (get: () => AuthState) => {
  const state = get();
  void guardarSesion({
    token: state.token,
    refreshToken: state.refreshToken,
    userName: state.userName,
    rol: state.rol,
    negocioName: state.negocioName,
    sucursalName: state.sucursalName,
    negocioId: state.negocioId,
    sucursalId: state.sucursalId,
  });
};

export const useAuthStore = create<AuthState>((set, get) => ({
  token: null,
  refreshToken: null,
  userName: 'Cargando...',
  rol: '',
  negocioName: 'Cargando...',
  sucursalName: '...',
  negocioId: null,
  sucursalId: null,
  herramientasActivas: [],
  sesionHidratada: false,

  setToken: (token) => {
    set({ token });
    persistirSesion(get);
  },

  setRefreshToken: (refreshToken) => {
    set({ refreshToken });
    persistirSesion(get);
  },

  setRol: (rol) => {
    set({ rol });
    persistirSesion(get);
  },

  iniciarSesion: ({ token, refreshToken, userName, rol }) => {
    set({
      token,
      refreshToken,
      userName,
      rol,
      negocioName: '',
      sucursalName: '',
      negocioId: null,
      sucursalId: null,
      herramientasActivas: [],
    });
    persistirSesion(get);
  },

  actualizarTokens: (token, refreshToken) => {
    set({ token, refreshToken });
    persistirSesion(get);
  },

  setUsuarioBasico: (userName, rol) => {
    set({ userName, rol });
    persistirSesion(get);
  },

  setDashboardData: (userName, negocioName, sucursalName, negocioId, sucursalId) => {
    set({
      userName,
      negocioName,
      sucursalName,
      negocioId,
      sucursalId: sucursalId !== undefined ? sucursalId : get().sucursalId,
    });
    persistirSesion(get);
  },

  setContextoAdmin: (negocioId, negocioName, sucursalId, sucursalName) => {
    set({ negocioId, negocioName, sucursalId, sucursalName });
    persistirSesion(get);
  },

  setHerramientas: (herramientas) => set({ herramientasActivas: herramientas }),

  addHerramienta: (herramienta) => set((state) => {
    const yaExiste = state.herramientasActivas.some(h => h.id === herramienta.id);
    if (yaExiste) return state;
    return { herramientasActivas: [...state.herramientasActivas, herramienta] };
  }),

  removeHerramienta: (id_solucion) => set((state) => ({
    herramientasActivas: state.herramientasActivas.filter(h => h.id !== id_solucion)
  })),

  hidratarSesion: async () => {
    try {
      const datos = await leerSesion();
      if (datos) {
        set({
          token: datos.token,
          refreshToken: datos.refreshToken,
          userName: datos.userName || 'Cargando...',
          rol: datos.rol || '',
          negocioName: datos.negocioName || '',
          sucursalName: datos.sucursalName || '',
          negocioId: datos.negocioId ?? null,
          sucursalId: datos.sucursalId ?? null,
        });
      }
    } catch (error) {
      console.warn('Error al hidratar la sesión:', error);
    } finally {
      set({ sesionHidratada: true });
    }
  },

  logout: () => {
    set({
      token: null,
      refreshToken: null,
      userName: '',
      rol: '',
      negocioName: '',
      sucursalName: '',
      negocioId: null,
      sucursalId: null,
      herramientasActivas: []
    });
    void borrarSesion();
  },
}));
