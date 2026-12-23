# AGENTS.md — Proyecto Circle

## Descripción del Proyecto

Circle es un ecosistema SaaS para pequeños y medianos negocios. Los dueños se registran (plan Gratis/Premium), instalan "soluciones" modulares (Agenda, Lealtad, Catálogo, Finanzas) y gestionan sus operaciones. Los consumidores interactúan con los negocios mediante un feed, ofertas, QR de lealtad, reseñas y citas.

**Stack:**
- **Backend:** Python 3.12 + FastAPI + SQLAlchemy + Pydantic v2 + PostgreSQL 5432 (BD `circle_db`)
- **Auth:** JWT HS256 (`python-jose`) con access + refresh; hash con `bcrypt` nativo (no passlib)
- **Frontend:** Expo SDK `~54.0.37`, React Native `0.81.5`, React `19.1.0`, TypeScript `~5.9.2`, Expo Router `~6.0.24` (`typedRoutes` activo), Zustand `^5.0.13`, Axios, Reanimated `~4.1.1`
- **Estructura monorepo:** `backend/` y `frontend/` en la raíz
- **Memoria persistente:** Engram (proyecto `circle`)
- **Repositorio remoto:** `https://github.com/EvoDev-Team/Contacta-me-Mobile.git` (rama `main`; en EvoDev el repo se llama `Contacta-me-Mobile` aunque el proyecto es Circle)

## Arquitectura

### Backend — Diseño Basado en Dominios (DDD)

Cada dominio es un módulo independiente con su propio `models.py`, `router.py` y `schemas.py` (y `service.py` donde aplica):

| Dominio | Ruta | Responsabilidad | Router |
|---|---|---|---|
| **Usuarios** | `backend/usuarios/` | Identidad, suscripciones, CRM | `/api/usuarios` |
| **Negocios** | `backend/negocios/` | Negocios, sucursales, empleados, App Store (instalación de soluciones) | `/api/negocios` |
| **Auth** | `backend/auth/` | Login, JWT, refresh, dependencias `obtener_usuario_actual`, `requiere_rol`, `requiere_acceso_negocio`, `requiere_admin`, `verificar_acceso_negocio` | `/api/auth` |
| **Agenda** | `backend/agenda/` | Citas, empalmes, whitelist, archivos, vinculación de consumidores | `/api/agenda` |
| **Catálogo** | `backend/catalogo/` | Productos, servicios, materiales, recetas (BOM), disponibilidad por sucursal | **solo modelos** |
| **Finanzas** | `backend/finanzas/` | POS, cajas, sesiones, transacciones, movimientos de efectivo | **solo modelos** |
| **Lealtad** | `backend/lealtad/` | Carteras, ofertas NxN multi-sucursal, publicaciones, comentarios, reacciones, canje QR, configuración wallet | `/api/lealtad` |
| **Consumidor** | `backend/consumidor/` | Feed, búsqueda/detalle de negocios, afiliación | `/api/consumidor` |
| **Admin** | `backend/admin/` | Panel global: listado de negocios (sucursales, dueño, plan) y usuarios con rol | `/api/admin` |
| **Core** | `backend/core/` | `DatabaseSingleton`, `get_db`, configuración global (`.env`) | — |
| **Módulos** | `backend/modulos/` | Validadores de límites Gratis vs Premium — **vacío/pendiente** | — |

Total: 45 endpoints en 7 routers.

**Punto de entrada:** `backend/main.py` — Application Factory (`crear_aplicacion()`). Los modelos se importan antes que los routers para construir el grafo de relaciones de SQLAlchemy.

**Base de datos:** `arquitectura_db.dbml` en la raíz es la fuente de verdad del esquema (**35 tablas**). `arquitectura.md` está desactualizado: verificar siempre contra archivos reales y el DBML.

**Roles y autorización:** `auth/dependencies.py:calcular_rol()` devuelve el rol en login/refresh:
- `admin`: `Usuarios.es_admin_sistema = True`
- `dueno`: su `id` es `Negocios.id_dueno`
- `empleado`: fila en `Empleados_Sucursal` con `estado_invitacion = 'aceptada'`
- `consumidor`: por defecto

La seguridad real vive en el backend (`backend/auth/dependencies.py`):
- `obtener_usuario_actual`: valida access token y devuelve el `Usuario` (401 si falta/inválido).
- `requiere_rol([...])` / `requiere_admin`: 403 si el rol no está permitido.
- `verificar_acceso_negocio(db, id_negocio, usuario, roles)` / `requiere_acceso_negocio(roles)`: valida dueño, empleado aceptado con `permisos = 'solo_operacion'`, o admin (acceso global). 403 si no corresponde.
- Matriz: operación (agenda, lealtad) → `dueno`, `empleado`, `admin`; gestión (instalar/desinstalar soluciones, configuración del negocio) → `dueno`, `admin`; panel global → `admin` (`es_admin_sistema`).
- `GET /api/usuarios/` y `POST /api/usuarios/` restringidos a admin; `POST` hashea la contraseña con `hash_password` y fuerza `es_admin_sistema = False` (el campo no se acepta en `UsuarioCreate`, solo se devuelve en `UsuarioResponse`). `GET /api/usuarios/me/dashboard` resuelve negocio/sucursal para dueño, empleado (vía `EmpleadoSucursal`) y admin (su "Tienda de Administrador").
- El frontend usa `utils/roles.ts:puede(rol, accion)` solo como UX; nunca es la defensa.

**Tokens:** `ACCESS_TOKEN_EXPIRE_MINUTES = 30` y `REFRESH_TOKEN_EXPIRE_DAYS = 7` por defecto (`backend/core/config.py`). `/auth/refresh` emite un par nuevo (rotación) → sesión deslizante de 7 días de inactividad.

### Frontend — Arquitectura Basada en Funcionalidades

| Capa | Ruta | Responsabilidad |
|---|---|---|
| **Rutas** | `frontend/app/` | Expo Router con guards por rol: `_layout.tsx` (hidratación + splash), `index.tsx`, `+not-found.tsx`, `(auth)/login.tsx`, `(consumidor)/{_layout, feed, mapa, perfil, ajustes, buscarNegocios, oferta/[id], publicacion/[id], negocio/[id]}.tsx`, `(negocio)/{_layout, inicio, soluciones, configuracion, agenda/index, lealtad/index, lealtad/oferta/[id]}.tsx`, `(admin)/{_layout, biblioteca-ui}.tsx` y `(admin)/admin/{index, usuarios, negocios, herramientas, configuracion}.tsx` |
| **Componentes** | `frontend/components/` | Por feature: `Negocio/`, `Admin/`, `Consumidor/`, `Lealtad/`, `Agenda/`, `Config/`, `Catalogo/` |
| **Servicios** | `frontend/features/` | Lógica HTTP pura: `admin/`, `agenda/`, `auth/`, `consumidor/`, `home/`, `lealtad/`, `soluciones/` |
| **UI Library** | `frontend/ui/` | Átomos: Button (5 estilos), RadialMenu, Fondo, DropdownButton, Icons, BuscadorUsuarios (stubs `Input/` y `BottomTabs/` eliminados) |
| **Store** | `frontend/store/useAuthStore.ts` | Estado global Zustand: `token`, `refreshToken`, `userName`, `rol`, `negocioName`, `sucursalName`, `negocioId`, `sucursalId`, `herramientasActivas`, `sesionHidratada` + persistencia con `expo-secure-store` (`sessionStorage.ts`) |
| **Helpers** | `frontend/utils/` | `roles.ts`: `homePorRol`, `puede(rol, accion)` (UX) y tipos de rol. `soluciones.ts`: `RutaSolucion`, `SOLUCIONES_UI`, `esRutaSoportada`, `formatearHerramientasInstaladas` (filtra soluciones por ruta soportada) |
| **API Client** | `frontend/api/apiClient.ts` | Axios con `baseURL` desde `EXPO_PUBLIC_API_URL` (fallback `http://10.0.2.2:8000/api/` para emulador Android; ver `frontend/.env.example`), barra final normalizada, usado también en el refresh; cola de refresh en 401 que actualiza tokens persistidos |
| **Constantes** | `frontend/constants/theme.ts` | Tokens de color y fuentes |
| **Animaciones** | `frontend/animations/` | `loginAnimation` |
| **Identidad** | `frontend/app.json` | `scheme: "frontend"`, `typedRoutes: true`, `reactCompiler: true`, plugin `expo-secure-store` |

**Navegación y roles:**
- `app/index.tsx`: sin token → `/login`; con token → `homePorRol(rol)` (`/feed`, `/inicio`, `/admin`).
- Cada `_layout.tsx` de grupo redirige con `<Redirect>` a `/login` o al home del rol si no corresponde.
- `(consumidor)`: Tabs Feed · Mapa · Perfil · Ajustes (detalle de oferta/publicación/negocio y búsqueda como rutas ocultas sin tab bar). Un único `FondoManager` en el layout del grupo.
- `(negocio)`: Stack compartido por `dueno` y `empleado` (y `admin` para operar el contexto elegido); `inicio` usa `RadialMenuHome`, acciones filtradas con `puede()`. Un único `FondoManager` en el layout del grupo (mismo dibujo).
- `(admin)`: Stack con guard `admin`; `/admin` usa `RadialMenuHome` (Biblioteca UI fija, Usuarios, Negocios, Herramientas, Configuración) + selector de contexto "Administrando: <negocio> · <sucursal>". `/biblioteca-ui` reemplaza a `/sandbox` (contenido actual de la Biblioteca UI).
- Admin guarda `negocioId`, `negocioName`, `sucursalId`, `sucursalName` en Zustand y puede operar `/agenda` y `/lealtad` del negocio elegido.
- URLs `/agenda` y `/lealtad` se conservan; `/sandbox` y `/vistaUnUI` eliminados.
- `/soluciones` (dueño): carga catálogo + instaladas del backend; tarjetas derivadas del catálogo por `ruta_frontend` (`/agenda`, `/lealtad`) con ids reales (sin ids hardcodeados); instala y desinstala con confirmación. `ConfigNegocio` ya no gestiona herramientas. `/admin/herramientas` hace lo mismo para admin.
- Soluciones soportadas: solo `/agenda` y `/lealtad` (`utils/soluciones.ts`). El radial/store se arma con `formatearHerramientasInstaladas`, que ignora soluciones instaladas sin ruta soportada (p. ej. “Catálogo” `/catalogo`, aún sin pantalla). Al implementar una solución nueva: crear su ruta y agregarla a `SOLUCIONES_UI`.
- Fondo: `FondoManager` es único por layout de grupo; los `Stack` anidados dentro de `(negocio)` (Agenda y Lealtad) usan `contentStyle: { backgroundColor: 'transparent' }` para no tapar el fondo. Pantallas fuera del radial (`/soluciones`, `/configuracion`, `/admin/configuracion`, `/biblioteca-ui`) incluyen flecha de volver con fallback a `/inicio` o `/admin`.
- Sesión persistida en `expo-secure-store` y hidratada con splash antes de renderizar rutas (TTL efectivo: ventana deslizante de 7 días del refresh token).
- Navegación tipada con `typedRoutes` (sin `as any` en rutas); `.expo/types/router.d.ts` se regenera al cambiar rutas.

**Patrón SPA:** Agenda y Lealtad mantienen cambio de vistas por estado (master-detail) en lugar de navegación por rutas. `(negocio)/lealtad/index.tsx` renderiza `components/Lealtad/LealtadDashboard`; existe además `/lealtad/oferta/[id]` como acceso directo al workspace de oferta.

## Patrones y Convenciones Clave

- **Idioma:** Todo el código, variables, comentarios y texto de UI están en **español**
- **Singleton:** Conexión a base de datos (`DatabaseSingleton` en `core/database.py`)
- **Application Factory:** `crear_aplicacion()` en `main.py`
- **Service Layer:** Lealtad delega la lógica a `lealtad/service.py`; Consumidor a `consumidor/service.py`
- **State Machine:** Transiciones de Cita validadas en `agenda/router.py` en minúsculas (`programada → reprogramada/finalizada/cancelada`; `pendiente → programada/finalizada/cancelada`), alineadas con DBML, seed y frontend
- **Soft Delete:** `NegocioSolucion.esta_activa`, `Comentario.esta_oculto`, `Oferta.estado='eliminada'`
- **Exclusive Arc:** `Comentario` apunta a `Publicacion` O a `Oferta`, nunca ambos
- **Vigencia de Puntos:** `verificar_vigencia_puntos()` — caducidad automática por inactividad, resetea saldos y registra movimiento tipo `'caducidad'`
- **Premios QR:** las ofertas pueden otorgar `premio_en_puntos`/`premio_en_sellos` al canjear vía QR
- **Cuotas SaaS:** límites de suscripción validados durante la instalación de soluciones
- **Pydantic v2:** `ConfigDict(from_attributes=True)` para compatibilidad ORM
- **DTOs:** schemas con herencia Base → Create/Response
- **Manejo de errores:** el frontend extrae `error.response.data.detail` de los errores de FastAPI
- **Autorización:** la seguridad real vive en el backend (dependencias que devuelven 403); el frontend solo oculta acciones según el rol
- **Soluciones soportadas:** usar `utils/soluciones.ts` (`esRutaSoportada`, `formatearHerramientasInstaladas`) al construir el radial o el store; no mapear todas las soluciones instaladas sin filtrar
- **Citas y catálogo:** `CitaCreate.id_servicio_disponible` es un `Servicios_Disponibles.id` (no `Servicios_Productos.id`) y debe pertenecer a la sucursal de la cita; el costo se obtiene vía `ServicioDisponible.servicio_producto.costo`. El dropdown `GET /api/agenda/negocios/{id_negocio}/servicios?id_sucursal=...` devuelve esos ids filtrados por sucursal y `tipo_producto = 'servicio'`
- **Warnings RN:** no llamar a `setLayoutAnimationEnabledExperimental` (no-op en New Architecture); importar `SafeAreaView` desde `react-native-safe-area-context`, no desde `react-native`

## Ejecución del Proyecto

### Scripts de Control

| Archivo | Propósito | Uso |
|---|---|---|
| **`EjecucionCircle.py`** | Menú interactivo para gestionar todo el ecosistema | `python EjecucionCircle.py` |
| **`backend/datosprueba_BD.py`** | Crea tablas y llena el seed con datos de prueba | Se ejecuta vía `EjecucionCircle.py` (Opciones 1 y 2) |

**`EjecucionCircle.py`** — Menú con 5 opciones:
1. **Crear/resetear BD** — Borra schema público y recrea todas las tablas (DROP SCHEMA CASCADE + CREATE SCHEMA)
2. **Llenar BD con seed data** — Inserta usuarios de prueba, negocios, sucursales, soluciones, catálogo, finanzas, agenda, lealtad. Verifica que no haya datos previos antes de insertar.
3. **Ejecutar Backend + Frontend** — Levanta uvicorn (puerto 8000) y Expo simultáneamente con limpieza de procesos zombis vía `atexit`
4. **Ejecutar solo Frontend** — Solo `npx expo start`
5. **Salir**

**`backend/datosprueba_BD.py`** — Funciones `crear_base_datos()` y `llenar_base_datos()`. Importado por `EjecucionCircle.py`. Las contraseñas del seed están hasheadas con bcrypt (`hash_password("123")`). Seed actual: 1 admin, 6 negocios (5 negocios de dueños + "Tienda de Administrador" de `admin1`, Premium, 2 sucursales y Agenda/Lealtad/Catálogo instaladas), 3 empleados, 10 consumidores, catálogo, materiales, cajas/sesiones/transacciones, citas, lealtad y ofertas.

> **IMPORTANTE:** Después de cambios en modelos o schema, ejecutar Opción 1 (reset BD) y luego Opción 2 (seed) desde `EjecucionCircle.py`. Las contraseñas de prueba son `123` para todos los usuarios.

### Comandos Directos

```bash
# Solo Backend
backend\venv\Scripts\activate
uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload

# Solo Frontend
# La URL del API se configura en frontend/.env (copiar de frontend/.env.example):
#   EXPO_PUBLIC_API_URL=http://10.0.2.2:8000/api/      (emulador Android)
#   EXPO_PUBLIC_API_URL=http://192.168.1.50:8000/api/  (dispositivo físico en LAN)
# Las variables EXPO_PUBLIC_* se incrustan al compilar el bundle: reiniciar `expo start`
# (con `-c` si no toma el cambio) tras editar `.env`.
cd frontend && npx expo start

# Verificación de tipos del frontend
cd frontend && npx tsc --noEmit
```

## Reglas (OBLIGATORIAS)

### 1. Cero Suposiciones (No Hallucinations)
Bajo ninguna circunstancia debes asumir, obviar o dar por hecho la existencia de código, archivos, funciones, tablas o importaciones que no se hayan proporcionado explícitamente o que no se hayan construido juntos en el contexto inmediato. No uses frases como "Asumo que...".

### 2. Validación de Incertidumbre
Si para completar una tarea necesitas un archivo, revisar una tabla, o no tienes el 100% de certeza sobre cómo está estructurado un componente, **DETENTE**. Tu respuesta debe ser pedir el archivo o la aclaración necesaria antes de escribir una sola línea de código.

### 3. Contexto Estricto
Siempre verifica que tu solución esté alineada con la arquitectura de la base de datos (DBML) y el flujo de los componentes. Si pierdes el contexto o la memoria de la conversación se fragmenta, aplica inmediatamente la Regla 2.

### 4. Calidad Enterprise y Patrones de Diseño
Queda estrictamente prohibido el código "parche" (hacks/workarounds). Toda solución debe estar justificada bajo buenas prácticas de ingeniería de software. Emplea patrones de diseño (Repository, DTO, Facade, State, Observer, etc.) cuando aplique, asegurando que el sistema sea modular, robusto y altamente escalable.

### 5. Schema-First
Antes de modificar cualquier modelo o endpoint, siempre cruza contra `arquitectura_db.dbml` (fuente de verdad de BD) y `arquitectura.md` (referencia de estructura de archivos, puede estar desactualizada — verificar contra archivos reales).

### 6. Diseño Visual Protegido
No modificar el diseño visual existente (fondos, RadialMenu, login, Agenda, Lealtad, botones, iconos, colores) salvo que el usuario lo pida explícitamente. Los refactors deben conservar la apariencia idéntica.

## Contexto ideal

El proyecto está en **contexto ideal** cuando se cumplen todas estas condiciones antes de escribir código:

1. **Sin decisiones abiertas**: no queda ninguna disyuntiva de producto, UX, permisos o seguridad pendiente de respuesta del usuario.
2. **Alcance acotado**: está claro qué archivos/dominios se tocan y qué NO se toca (p. ej. "solo rutas, sin cambios visuales").
3. **Fuente de verdad revisada**: `arquitectura_db.dbml`, modelos de backend y BD real están alineados; si hay cambios de esquema, están aprobados junto con el reset/seed.
4. **Permisos definidos**: matriz de roles (`admin`, `dueno`, `empleado`, `consumidor`) confirmada y con su contraparte en backend (`requiere_rol` → 403).
5. **Diseño protegido**: cualquier refactor indica explícitamente qué diseños se conservan (fondos, RadialMenu, login, Agenda, Lealtad).
6. **Plan escrito**: el plan vigente vive en `C:\Users\spiqu\.opencode\plan\Plan_Activo.md` (y el prompt en `Prompt_Activo.md`) con decisiones, cambios, validación y política de uso de agentes.
7. **Validación definida**: comandos de verificación (p. ej. `npx tsc --noEmit`, reset + seed, prueba por rol).

Si falta cualquiera de los 7 puntos, **no se implementa**: se pregunta primero.

Al terminar cada implementación, revisar este checklist y reportar si seguimos en contexto ideal o qué falta.

## Paleta de Colores de Referencia

| Nombre | RGB | Uso |
|---|---|---|
| Sapphire | `rgb(15, 82, 186)` | Primario / Citas |
| Forest Green | `rgb(34, 139, 34)` | Eventos |
| Metallic Gold | `rgb(212, 175, 55)` | Completado / Finalizada |
| Matte Red | `rgb(200, 70, 70)` | Cancelado |
| Obsidian | `rgb(11, 11, 11)` | Temas oscuros |
| Cream | `rgb(255, 255, 240)` | Fondos de login |
| Cobalt Blue | `rgb(0, 71, 171)` | Brillos neomórficos |

La paleta completa con todas las tonalidades (lime, emerald, sky, tan, lavender, etc.) está documentada en `Pendientes_InfoImportante.txt`.

## Estado Actual y Pendientes

### Implementado (resumen)
- **Auth JWT completa** (HS256, bcrypt nativo, refresh con rotación, interceptor frontend con cola).
- **Seguridad de usuarios**: `GET/POST /api/usuarios/` solo admin; `POST` hashea la contraseña y no permite setear `es_admin_sistema`.
- **Roles, seguridad real y panel admin**: dependencias de autorización en backend (`requiere_rol`, `requiere_acceso_negocio`, `requiere_admin` → 401/403), protección de `negocios`, `agenda`, `lealtad`, `GET /api/usuarios/`, nuevos endpoints `/api/admin/negocios` y `/api/admin/usuarios`, dashboard resuelto para empleado/admin, seed "Tienda de Administrador", frontend reorganizado en `(auth)`, `(consumidor)`, `(negocio)`, `(admin)` con guards, `puede(rol, accion)`, persistencia SecureStore, `/biblioteca-ui`, CRUD de herramientas admin y correcciones DBML/modelos (`CheckConstraint` de arco exclusivo, not null, nombres, estados de citas en minúsculas).
- **Lealtad v2**: ofertas NxN multi-producto/multi-sucursal, publicaciones, comentarios con arco exclusivo, reacciones, canje QR con premios, configuración wallet con productos estrella, soft delete de ofertas, vigencia de puntos.
- **Agenda**: citas, detección de empalmes, vinculación de consumidores y servicios. `CrearCita` envía `id_sucursal` y el id real de `ServicioDisponible`; `crear_cita` valida que el servicio exista, sea tipo `servicio` y pertenezca a la sucursal, y congela el costo real en `CitaServicio.costo_actual`. Relaciones `ServicioProducto.servicios_disponibles` ↔ `ServicioDisponible.servicio_producto` en `catalogo/models.py`.
- **Correcciones UI frontend**: fondo visible en Agenda/Lealtad (nested stacks transparentes), botones de volver en soluciones/configuraciones/biblioteca-ui, filtro de soluciones soportadas (`utils/soluciones.ts`, oculta Catálogo del radial), eliminación de warnings de `LayoutAnimation` y `SafeAreaView`.
- **Módulo consumidor**: backend (`consumidor/`) y pantallas (feed, búsqueda, detalle de negocio/oferta/publicación); `mapa` y `perfil` son placeholders.
- **Catálogo y Finanzas**: solo modelos (sin endpoints).
- Historial detallado de cambios: git y `.opencode/plans/`.

### Pendientes
- [ ] Implementar `backend/modulos/` — validadores de límites Gratis vs Premium.
- [ ] Migrar/actualizar `arquitectura.md`.
- [ ] Rate limiting en middlewares de `main.py`.
- [ ] Revisar opción de `ignore scripts` para seguridad (npm).

### Deuda técnica / riesgos conocidos
- **CORS** `allow_origins=["*"]` con `allow_credentials=True` en `main.py`.
- **Secretos con fallback en código** (`SECRET_KEY` en `core/config.py`; claves de QR en `lealtad/config.py`).
- **Sin tests automatizados** en el repo.
- **Logout local**: borra tokens del SecureStore pero no hay revocación server-side del refresh token.
- **Regeneración de rutas tipadas**: tras cambiar archivos en `frontend/app/` ejecutar `npx expo start` (o regenerar `.expo/types/router.d.ts`) antes de `npx tsc --noEmit`.
- **Logs `GET /health 404`**: no vienen de Circle; OpenCode (`opencode.exe serve --service`) sondea proveedores locales con `/health` en `127.0.0.1:8000` (vLLM), `1234` (LM Studio) y `11434` (Ollama). Como el backend de Circle usa 8000, aparece el 404. Se decidió no agregar `/health`; si molesta, mover el backend a otro puerto (p. ej. 8001/8100) actualizando `EjecucionCircle.py`, `apiClient.ts`, `frontend/.env.example` y docs.

## Notas Importantes

- **Cuentas de prueba (contraseña `123`):**
  - Admin: `admin1@circle.com`
  - Dueños: `carlos@negocio.com` (dueno1, Cafetería El Grano), `ana@negocio.com`, `luis@negocio.com`, `maria@negocio.com`, `roberto@negocio.com`
  - Empleados: `pedro@negocio.com`, `laura@negocio.com`, `miguel@negocio.com`
  - Consumidores: `juan@gmail.com` … `sofia.vargas@gmail.com` (cons1–cons10)
- **Carpeta Tools/:** contiene solo assets de diseño (mockups, paletas). Excluir del análisis de código.
- **Dimensiones de imágenes:** relación 9:16 (vertical), 1080x1920 px para slideshow de login.
- **PostgreSQL:** puerto 5432, BD `circle_db`.
- **Activar venv:** `backend\venv\Scripts\activate`
- **Variables de entorno (`backend/.env`, gitignoreado):** `DB_PASSWORD`, `SECRET_KEY`, `ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES`, `REFRESH_TOKEN_EXPIRE_DAYS`, `QR_SECRET_KEY`, `QR_EXPIRATION_MINUTES`.

## Archivos de Trabajo (Plan Activo / Prompt Activo / Respaldo)

En `C:\Users\spiqu\.opencode\plan\` existen **solo 3 archivos**:

1. **`Plan_Activo.md`**: plan de la tanda actual del ejecutor (decisiones cerradas, alcance, archivos, validación y política de agentes). Se sobrescribe en cada nueva tanda.
2. **`Prompt_Activo.md`**: prompt detallado de la tanda actual. Se sobrescribe igual.
3. **`Respaldo.md`**: notas temporales mientras termina un plan o se actualiza `AGENTS.md`. No es fuente de verdad; se vacía al integrar.

Reglas:
- El conocimiento durable del proyecto vive en `AGENTS.md`; los archivos activos contienen solo información del momento.
- El **texto iniciador** es corto y apunta a `Plan_Activo.md` y `Prompt_Activo.md`.
- No crear planes históricos sueltos en esa carpeta; los históricos del proyecto están en `.opencode/plans/`.
- Al terminar una tanda: integrar resultados en `AGENTS.md`, dejar los activos como plantilla "sin plan activo" y limpiar `Respaldo.md`.

### Uso de agentes (subagentes)

Todo plan y prompt de ejecución debe indicar explícitamente si el ejecutor puede usar subagentes y para qué tareas. Regla general:

- **Permitido** para trabajo independiente y paralelizable: explorar o buscar en el código, analizar repos/archivos largos, investigación aislada, verificar hipótesis.
- **Responsabilidad del agente principal**: decisiones de arquitectura, integración de cambios, edición de archivos compartidos, validación final y reporte al usuario.
- **No delegar** tareas que escriban sobre los mismos archivos en paralelo ni la validación final.
- Cada subagente debe recibir contexto suficiente (rutas, objetivo, reglas y formato de salida) e instrucción explícita de solo lectura cuando no se le pida editar.
- El prompt debe incluir una sección **"Agentes permitidos"** (sí/no y para qué) para evitar ambigüedad.

## Agent Skills

El proyecto utiliza **Agent Skills** instaladas en `.agents/skills/` para mejorar la calidad del código generado. Las skills son instrucciones especializadas que se cargan bajo demanda según el contexto de la tarea. OpenCode descubre `.agents/skills/` de forma nativa (también lee `.opencode/skills/` y `.claude/skills/`).

Se gestionan con el CLI de vercel-labs (`npx skills`), que registra cada skill en `skills-lock.json` (versión 2) con su commit de origen y hash SHA-256.

### Skills Instaladas

| Skill | Fuente | Propósito |
|---|---|---|
| **expo-router** | expo/skills | Rutas file-based, grupos, rutas dinámicas, Stack, modales y form sheets, NativeTabs, headers |
| **expo-native-ui** | expo/skills | UI nativa: HIG, colores semánticos, controles, SF Symbols, efectos visuales, layout |
| **expo-animation** | expo/skills | Animaciones y gestos con Reanimated, transiciones, feedback táctil y haptics |
| **expo-data-fetching** | expo/skills | Fetch, React Query, auth tokens, caché, reintentos, offline y data loaders |
| **expo-design-system** | expo/skills | Tokens de diseño, tema y convenciones de componentes reutilizables |
| **vercel-react-native-skills** | vercel-labs/agent-skills | Performance de listas, Reanimated, navegación nativa, Pressable, expo-image |
| **fastapi** | fastapi/fastapi | Convenciones FastAPI, modelos Pydantic, dependencias, streaming/SSE |
| **supabase-postgres-best-practices** | supabase/agent-skills | Queries PostgreSQL, índices, pooling, schema design, constraints, locking |
| **stripe-best-practices** | stripe/ai | Checkout vs PaymentIntents, suscripciones, webhooks, manejo seguro de claves |
| **systematic-debugging** | obra/superpowers | Debugging por causa raíz antes de proponer fixes |
| **writing-plans** | obra/superpowers | Planes de implementación en tareas pequeñas, TDD y commits frecuentes |
| **improve-codebase-architecture** | mattpocock/skills | Detección de fricción arquitectónica, deepening opportunities, deep modules |

### Gestión de Skills

```bash
npx skills list                 # skills instaladas y su estado
npx skills check                # busca actualizaciones disponibles
npx skills update -p -y         # actualiza las skills del proyecto
npx skills install              # restaura desde skills-lock.json
npx skills add <owner/repo> --skill <nombre> -a opencode -y
```

- **No editar a mano** los archivos de `.agents/skills/`: `npx skills update` los sobrescribe. Si un cambio local es necesario, documentarlo aquí.
- **Parche local vigente:** en `improve-codebase-architecture/SKILL.md` se eliminó `disable-model-invocation: true` para que OpenCode anuncie la skill. Reaplicar después de cada `npx skills update`.
- Las fuentes quedan fijadas por commit en `skills-lock.json`; revisar el diff antes de aceptar una actualización.

### Cómo Funcionan

Las skills se descubren automáticamente desde `.agents/skills/<nombre>/SKILL.md`. Cada skill tiene:
- **Metadata** (siempre cargada): nombre y descripción para que el agente sepa cuándo usarla
- **Instrucciones** (cargadas bajo demanda): guía detallada que se inyecta al contexto cuando la tarea lo requiere
- **Referencias** (cargadas según necesidad): archivos adicionales con ejemplos y patrones

Las skills aplican principios de **progressive disclosure** — solo consumen tokens del contexto cuando son relevantes para la tarea actual.

## Engram (Memoria Persistente)

- **Engram v3.7.2** instalado globalmente (`C:\Users\spiqu\bin\engram.exe`). Proyecto `circle` configurado en `.engram/config.json`.
- Herramientas MCP disponibles: `mem_context`, `mem_search`, `mem_save`, `mem_get_observation`, `mem_session_summary`, `mem_judge`.
- Al trabajar desde la raíz del repo (`Circle/`) la detección de proyecto es automática (`project: circle`) y el hook de compactación guarda e inyecta contexto de sesión.
- `.engram/config.json` está sin trackear en git (pendiente decidir si se commitea o se ignora).

## Modelos de IA y OpenCode

- `opencode.json` configura el provider local **Ollama** en `http://localhost:11434/v1` con el modelo `qwen3:8b-optimized` (usado como `model` y `small_model`).
- Requisitos del modelo local: Ollama instalado (`winget install Ollama.Ollama`), `ollama pull qwen3:8b` y creación del modelo optimizado con `ollama create qwen3:8b-optimized -f Modelfile` (el `Modelfile` no está en el repo).
- Cambiar de modelo en OpenCode con `/models` (local vs cloud).

| Modelo | Uso recomendado | Costo |
|---|---|---|
| **Qwen3:8b-optimized (local)** | Edición diaria, bugs simples, documentación, iteración rápida | Gratis, ilimitado |
| **Modelo cloud (p. ej. Qwen 3.7 Max)** | Arquitectura compleja, debugging difícil, decisiones críticas | Según proveedor |

**Limitaciones del modelo local:** ~60-65% de la calidad de un modelo cloud grande; contexto ~64K; ideal para tareas repetitivas/boilerplate y evitar en refactors complejos o decisiones arquitectónicas.

**Hardware de referencia:** GPU RTX 5070 (12GB VRAM) o superior; ~10.7GB de VRAM en uso con contexto 64K; ~25-35 tokens/s.

```bash
# Comandos útiles
ollama list
ollama serve          # si falla; en Windows también desde el system tray
# Logs: %LOCALAPPDATA%\Ollama\logs\
```
