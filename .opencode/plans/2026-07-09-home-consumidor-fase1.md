# Plan: Home del Consumidor — Fase 1

**Fecha:** 9 de julio de 2026
**Estado:** Planificación
**Modelos:** Backend → Qwen 3.7 Plus | Frontend → MiniMax M3
**Alcance:** Login del consumidor, detección de rol, Home con feed, barra inferior de navegación

---

## Objetivo (Fase 1)

1. Detectar el rol del usuario al hacer login (admin, dueño, empleado, consumidor)
2. Redirigir al consumidor a su Home (no al Home de negocio)
3. Mostrar feed de ofertas y publicaciones de negocios afiliados
4. Implementar barra inferior de navegación con 4 tabs: Feed, Mapa, Perfil, Configuración
5. Pantalla de búsqueda de negocios para afiliarse
6. Pantalla de detalle de publicación/oferta
7. Pantalla de detalle de negocio

---

## CHECKPOINT 1 (Backend) — Detección de rol en login

**Modelo:** Qwen 3.7 Plus
**Archivos:** `backend/auth/schemas.py`, `backend/auth/router.py`

### 1.1 Modificar `backend/auth/schemas.py` — `TokenResponse`

Agregar campo `rol`:

```python
class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str
    id_usuario: int
    nombre: str
    es_admin: bool
    rol: str  # 'admin', 'dueno', 'empleado', 'consumidor'
```

### 1.2 Modificar `backend/auth/router.py` — `iniciar_sesion`

Después de verificar la contraseña, calcular el rol:

```python
def calcular_rol(db: Session, usuario: Usuario) -> str:
    if usuario.es_admin_sistema:
        return "admin"
    
    negocio = db.query(negocios_models.Negocio).filter(
        negocios_models.Negocio.id_dueno == usuario.id
    ).first()
    if negocio:
        return "dueno"
    
    empleado = db.query(negocios_models.EmpleadoSucursal).filter(
        negocios_models.EmpleadoSucursal.id_usuario == usuario.id,
        negocios_models.EmpleadoSucursal.estado_invitacion == "aceptada"
    ).first()
    if empleado:
        return "empleado"
    
    return "consumidor"
```

En `iniciar_sesion`:
```python
rol = calcular_rol(db, usuario_db)
return {
    "access_token": access_token,
    "refresh_token": refresh_token,
    "token_type": "bearer",
    "id_usuario": usuario_db.id,
    "nombre": usuario_db.nombre,
    "es_admin": usuario_db.es_admin_sistema,
    "rol": rol
}
```

Hacer lo mismo en `refrescar_tokens`.

### Validación CP1

```bash
# Login con carlos@negocio.com → debe retornar rol: "dueno"
# Login con juan@gmail.com (cons1) → debe retornar rol: "consumidor"
# Login con admin1@circle.com → debe retornar rol: "admin"
# Login con pedro@negocio.com (emp1) → debe retornar rol: "empleado"
```

---

## CHECKPOINT 2 (Frontend) — Store y detección de rol

**Modelo:** MiniMax M3
**Archivos:** `frontend/store/useAuthStore.ts`, `frontend/app/(tabs)/home.tsx`

### 2.1 Modificar `useAuthStore.ts`

Agregar campo `rol`:

```typescript
interface AuthState {
  token: string | null;
  refreshToken: string | null;
  userName: string;
  rol: string;  // NUEVO: 'admin' | 'dueno' | 'empleado' | 'consumidor'
  negocioName: string;
  sucursalName: string;
  negocioId: number | null;
  herramientasActivas: Herramienta[];
  
  setToken: (token: string) => void;
  setRefreshToken: (refreshToken: string) => void;
  setRol: (rol: string) => void;  // NUEVO
  setDashboardData: (user: string, negocio: string, sucursal: string, negocioId: number) => void;
  setHerramientas: (herramientas: Herramienta[]) => void;
  addHerramienta: (herramienta: Herramienta) => void;
  removeHerramienta: (id_solucion: number) => void;
  logout: () => void;
}
```

Inicializar `rol: ''`, agregar `setRol` action, limpiar `rol` en `logout`.

### 2.2 Modificar `home.tsx` — Switch de 3 vías

```tsx
import HomeConsumidor from '../../components/Home/homeConsumidor';

export default function Home() {
  const { userName, token, rol } = useAuthStore();
  
  if (!token) return null;

  if (rol === 'admin') return <HomeAdmin />;
  if (rol === 'consumidor') return <HomeConsumidor />;
  
  // dueno o empleado → Home de negocio
  return <HomeNegocio />;
}
```

### 2.3 Modificar el servicio de login

Buscar dónde se llama al endpoint `/auth/login` y guardar el `rol` en el store:

```typescript
// En el authService o donde se procese la respuesta del login:
const response = await apiClient.post('/auth/login', credenciales);
setToken(response.data.access_token);
setRefreshToken(response.data.refresh_token);
setRol(response.data.rol);  // NUEVO
```

### Validación CP2

- Login con consumidor → `rol` en store es `"consumidor"` → renderiza `HomeConsumidor`
- Login con dueño → `rol` en store es `"dueno"` → renderiza `HomeNegocio`
- Login con admin → `rol` en store es `"admin"` → renderiza `HomeAdmin`

---

## CHECKPOINT 3 (Backend) — Crear dominio consumidor + Endpoint de feed

**Modelo:** Qwen 3.7 Plus
**Archivos:** 
- `backend/consumidor/__init__.py` (NUEVO)
- `backend/consumidor/models.py` (NUEVO)
- `backend/consumidor/router.py` (NUEVO)
- `backend/consumidor/schemas.py` (NUEVO)
- `backend/consumidor/service.py` (NUEVO)
- `backend/main.py` (modificar para registrar router)

### 3.1 Crear estructura del dominio consumidor

```bash
mkdir backend/consumidor
```

**`backend/consumidor/__init__.py`** (vacío)

**`backend/consumidor/models.py`** (imports de modelos de otros dominios que usaremos):
```python
# El dominio consumidor no tiene tablas propias
# Usa tablas de otros dominios: Carteras_Lealtad, Ofertas, Publicaciones, etc.
from backend.lealtad.models import CarteraLealtad, Oferta, OfertaWhitelist, Publicacion
from backend.negocios.models import Negocio, Sucursal
```

### 3.2 Crear schemas del consumidor

**`backend/consumidor/schemas.py`**:

```python
from pydantic import BaseModel, ConfigDict
from typing import Optional, List

class FeedItemConsumidor(BaseModel):
    id: str
    id_real: int
    type: str  # 'oferta' o 'publicacion'
    id_negocio: int
    nombre_negocio: str
    titulo: str
    descripcion: str
    url_imagen: Optional[str] = None
    fecha: str
    # Campos específicos de oferta
    estado: Optional[str] = None
    es_publica: Optional[bool] = None
    costo_en_puntos: Optional[float] = None
    premio_en_puntos: Optional[float] = None
    premio_en_sellos: Optional[int] = None
    limite_existencias: Optional[int] = None
    fecha_inicio: Optional[str] = None
    fecha_fin: Optional[str] = None
    # Campos específicos de publicación
    id_oferta: Optional[int] = None
    habilitar_comentarios: Optional[bool] = None

class FeedConsumidorResponse(BaseModel):
    feed_items: List[FeedItemConsumidor]

class NegocioBusquedaResponse(BaseModel):
    id: int
    nombre: str
    descripcion: Optional[str] = None
    total_sucursales: int
    calificacion_promedio: Optional[float] = None
    model_config = ConfigDict(from_attributes=True)

class SucursalResponse(BaseModel):
    id: int
    nombre: str
    calle: str
    numero_exterior: str
    colonia: str
    ciudad: str
    estado: str
    codigo_postal: str
    calificacion_promedio: Optional[float] = None
    total_resenas: int = 0
    model_config = ConfigDict(from_attributes=True)

class NegocioDetalleResponse(BaseModel):
    id: int
    nombre: str
    descripcion: Optional[str] = None
    sucursales: List[SucursalResponse]
    model_config = ConfigDict(from_attributes=True)

class AfiliarseRequest(BaseModel):
    ids_sucursales: List[int] = []  # Vacío = todas las sucursales
```

### 3.3 Crear service del consumidor

**`backend/consumidor/service.py`**:

```python
from sqlalchemy.orm import Session
from sqlalchemy import func
from backend.consumidor import models, schemas
from backend.lealtad.models import CarteraLealtad, Oferta, OfertaWhitelist, Publicacion
from backend.negocios.models import Negocio, Sucursal

def obtener_feed_consumidor(db: Session, usuario_id: int):
    """
    Obtiene ofertas y publicaciones de los negocios a los que el consumidor
    está afiliado (tiene cartera de lealtad).
    Ordenado por fecha descendente (más reciente primero).
    """
    # 1. Obtener negocios afiliados (vía Carteras_Lealtad)
    carteras = db.query(CarteraLealtad).filter(
        CarteraLealtad.id_usuario_consumidor == usuario_id
    ).all()
    
    if not carteras:
        return schemas.FeedConsumidorResponse(feed_items=[])
    
    ids_negocios = [c.id_negocio for c in carteras]
    
    # 2. Obtener todas las sucursales de esos negocios
    sucursales = db.query(Sucursal).filter(
        Sucursal.id_negocio.in_(ids_negocios)
    ).all()
    ids_sucursales = [s.id for s in sucursales]
    
    # 3. Obtener ofertas activas (no eliminadas, públicas o en whitelist del usuario)
    ofertas = db.query(Oferta).filter(
        Oferta.id_sucursales.in_(ids_sucursales),
        Oferta.estado.in_(['activa', 'pausada'])
    ).all()
    
    # Filtrar: públicas + VIP donde el usuario está en whitelist
    ofertas_filtradas = []
    for of in ofertas:
        if of.es_publica:
            ofertas_filtradas.append(of)
        else:
            en_whitelist = db.query(OfertaWhitelist).filter(
                OfertaWhitelist.id_oferta == of.id,
                OfertaWhitelist.id_usuario_consumidor == usuario_id
            ).first()
            if en_whitelist:
                ofertas_filtradas.append(of)
    
    # 4. Obtener publicaciones de esos negocios
    publicaciones = db.query(Publicacion).filter(
        Publicacion.id_negocio.in_(ids_negocios)
    ).all()
    
    # 5. Serializar y combinar
    feed_items = []
    
    for of in ofertas_filtradas:
        sucursal = db.query(Sucursal).filter(Sucursal.id == of.id_sucursales).first()
        negocio = db.query(Negocio).filter(Negocio.id == sucursal.id_negocio).first()
        
        fecha_display = of.fecha_inicio.strftime("%d %b %Y") if of.fecha_inicio else "Sin fecha"
        
        feed_items.append(schemas.FeedItemConsumidor(
            id=f"o-{of.id}",
            id_real=of.id,
            type="oferta",
            id_negocio=negocio.id,
            nombre_negocio=negocio.nombre,
            titulo=of.titulo,
            descripcion=of.descripcion or "",
            url_imagen=None,
            fecha=fecha_display,
            estado=of.estado,
            es_publica=of.es_publica,
            costo_en_puntos=float(of.costo_en_puntos) if of.costo_en_puntos else None,
            premio_en_puntos=float(of.premio_en_puntos) if of.premio_en_puntos else None,
            premio_en_sellos=of.premio_en_sellos,
            limite_existencias=of.limite_existencias,
            fecha_inicio=of.fecha_inicio.isoformat() if of.fecha_inicio else None,
            fecha_fin=of.fecha_fin.isoformat() if of.fecha_fin else None,
        ))
    
    for pub in publicaciones:
        negocio = db.query(Negocio).filter(Negocio.id == pub.id_negocio).first()
        
        feed_items.append(schemas.FeedItemConsumidor(
            id=f"p-{pub.id}",
            id_real=pub.id,
            type="publicacion",
            id_negocio=negocio.id,
            nombre_negocio=negocio.nombre,
            titulo=pub.titulo,
            descripcion=pub.descripcion,
            url_imagen=pub.url_imagen,
            fecha=pub.fecha_publicacion.strftime("%d %b %Y"),
            id_oferta=pub.id_oferta,
            habilitar_comentarios=pub.habilitar_comentarios,
        ))
    
    # 6. Ordenar por fecha descendente
    feed_items.sort(key=lambda x: x.fecha, reverse=True)
    
    return schemas.FeedConsumidorResponse(feed_items=feed_items)

def buscar_negocios(db: Session, query: str = ""):
    """Buscar negocios por nombre. Si query está vacío, retorna todos."""
    negocios = db.query(Negocio).filter(
        Negocio.nombre.ilike(f"%{query}%")
    ).all()
    
    resultados = []
    for negocio in negocios:
        total_sucursales = db.query(func.count(Sucursal.id)).filter(
            Sucursal.id_negocio == negocio.id
        ).scalar() or 0
        
        calificacion_promedio = db.query(func.avg(Sucursal.calificacion_promedio)).filter(
            Sucursal.id_negocio == negocio.id
        ).scalar()
        
        resultados.append(schemas.NegocioBusquedaResponse(
            id=negocio.id,
            nombre=negocio.nombre,
            descripcion=negocio.descripcion,
            total_sucursales=total_sucursales,
            calificacion_promedio=float(calificacion_promedio) if calificacion_promedio else None,
        ))
    
    return resultados

def obtener_detalle_negocio(db: Session, id_negocio: int):
    """Detalle de un negocio con todas sus sucursales."""
    negocio = db.query(Negocio).filter(Negocio.id == id_negocio).first()
    if not negocio:
        raise ValueError("Negocio no encontrado")
    
    sucursales = db.query(Sucursal).filter(Sucursal.id_negocio == id_negocio).all()
    
    sucursales_response = [
        schemas.SucursalResponse(
            id=s.id,
            nombre=s.nombre,
            calle=s.calle,
            numero_exterior=s.numero_exterior,
            colonia=s.colonia,
            ciudad=s.ciudad,
            estado=s.estado,
            codigo_postal=s.codigo_postal,
            calificacion_promedio=float(s.calificacion_promedio) if s.calificacion_promedio else None,
            total_resenas=s.total_resenas or 0,
        )
        for s in sucursales
    ]
    
    return schemas.NegocioDetalleResponse(
        id=negocio.id,
        nombre=negocio.nombre,
        descripcion=negocio.descripcion,
        sucursales=sucursales_response,
    )

def afiliarse_negocio(db: Session, id_negocio: int, ids_sucursales: list[int], usuario_id: int):
    """El consumidor se afilia a un negocio creando CarteraLealtad."""
    negocio = db.query(Negocio).filter(Negocio.id == id_negocio).first()
    if not negocio:
        raise ValueError("Negocio no encontrado")
    
    # Si no se especifican sucursales, afiliar a todas
    if not ids_sucursales:
        sucursales = db.query(Sucursal).filter(Sucursal.id_negocio == id_negocio).all()
        ids_sucursales = [s.id for s in sucursales]
    
    # Verificar que no esté ya afiliado
    cartera_existente = db.query(CarteraLealtad).filter(
        CarteraLealtad.id_usuario_consumidor == usuario_id,
        CarteraLealtad.id_negocio == id_negocio
    ).first()
    
    if cartera_existente:
        return {"mensaje": "Ya estás afiliado a este negocio"}
    
    # Crear cartera de lealtad (una por negocio, no por sucursal)
    nueva_cartera = CarteraLealtad(
        id_usuario_consumidor=usuario_id,
        id_negocio=id_negocio,
        saldo_puntos=0.0,
        saldo_sellos=0,
    )
    db.add(nueva_cartera)
    db.commit()
    
    return {"mensaje": "Afiliación exitosa", "id_cartera": nueva_cartera.id}
```

### 3.4 Crear router del consumidor

**`backend/consumidor/router.py`**:

```python
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from backend.core.database import get_db
from backend.auth.router import obtener_id_desde_token
from backend.consumidor import schemas, service

router = APIRouter(
    prefix="/api/consumidor",
    tags=["Consumidor"]
)

@router.get("/feed", response_model=schemas.FeedConsumidorResponse)
def obtener_feed(
    db: Session = Depends(get_db),
    usuario_id: int = Depends(obtener_id_desde_token)
):
    """Feed de ofertas y publicaciones de negocios afiliados para el consumidor."""
    return service.obtener_feed_consumidor(db, usuario_id)

@router.get("/negocios/buscar", response_model=List[schemas.NegocioBusquedaResponse])
def buscar_negocios(
    query: str = "",
    db: Session = Depends(get_db),
    usuario_id: int = Depends(obtener_id_desde_token)
):
    """Buscar negocios por nombre. Si query está vacío, retorna todos."""
    return service.buscar_negocios(db, query)

@router.get("/negocios/{id_negocio}/detalle", response_model=schemas.NegocioDetalleResponse)
def obtener_detalle_negocio(
    id_negocio: int,
    db: Session = Depends(get_db),
    usuario_id: int = Depends(obtener_id_desde_token)
):
    """Detalle de un negocio con todas sus sucursales."""
    try:
        return service.obtener_detalle_negocio(db, id_negocio)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

@router.post("/negocios/{id_negocio}/afiliarse")
def afiliarse_negocio(
    id_negocio: int,
    request: schemas.AfiliarseRequest,
    db: Session = Depends(get_db),
    usuario_id: int = Depends(obtener_id_desde_token)
):
    """El consumidor se afilia a un negocio creando CarteraLealtad."""
    try:
        return service.afiliarse_negocio(db, id_negocio, request.ids_sucursales, usuario_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
```

### 3.5 Registrar router en main.py

**`backend/main.py`** — Agregar import y registro:

```python
# En la sección de imports de routers
from backend.consumidor import router as consumidor_router

# En la función crear_aplicacion(), después de los otros include_router
app.include_router(consumidor_router.router)
```

### Validación CP3

```bash
# Login como cons1 (juan@gmail.com) → tiene cartera en negocio1 y negocio2
# GET /api/consumidor/feed → debe retornar ofertas+publicaciones de ambos negocios
# GET /api/consumidor/negocios/buscar?query=café → retorna "Cafetería El Grano"
# GET /api/consumidor/negocios/1/detalle → retorna negocio + 3 sucursales
# POST /api/consumidor/negocios/1/afiliarse body: {"ids_sucursales": []} → crea cartera
```

---

## CHECKPOINT 4 (Frontend) — Barra inferior de navegación

**Modelo:** MiniMax M3
**Archivos:** `frontend/app/(tabs)/_layout.tsx`, nuevos archivos de tabs

### 4.1 Crear nuevas pantallas de tabs

```
frontend/app/(tabs)/
  _layout.tsx          (modificar)
  home.tsx             (existe — Feed del consumidor)
  mapa.tsx             (NUEVO — placeholder)
  perfil.tsx           (NUEVO — placeholder)
  config.tsx           (existe)
```

### 4.2 Modificar `_layout.tsx`

```tsx
import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/useAuthStore';

export default function TabsLayout() {
  const { rol } = useAuthStore();
  const isConsumidor = rol === 'consumidor';

  if (!isConsumidor) {
    // Dueños/admin: tabs ocultos (mantener comportamiento actual)
    return (
      <Tabs screenOptions={{ headerShown: false, tabBarStyle: { display: 'none' } }}>
        <Tabs.Screen name="home" />
        <Tabs.Screen name="config" />
      </Tabs>
    );
  }

  // Consumidor: barra inferior visible con 4 tabs
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#2563eb',
        tabBarInactiveTintColor: '#94a3b8',
        tabBarStyle: {
          backgroundColor: '#ffffff',
          borderTopWidth: 1,
          borderTopColor: '#e2e8f0',
          height: 60,
          paddingBottom: 8,
          paddingTop: 4,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          tabBarLabel: 'Feed',
          tabBarIcon: ({ color, size }) => <Ionicons name="newspaper-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="mapa"
        options={{
          tabBarLabel: 'Mapa',
          tabBarIcon: ({ color, size }) => <Ionicons name="map-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{
          tabBarLabel: 'Perfil',
          tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="config"
        options={{
          tabBarLabel: 'Ajustes',
          tabBarIcon: ({ color, size }) => <Ionicons name="settings-outline" size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
```

### 4.3 Crear `mapa.tsx` y `perfil.tsx` (placeholders)

```tsx
// mapa.tsx
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { FondoManager } from '../../ui/Fondo';

export default function MapaScreen() {
  return (
    <FondoManager tipoFondo="pattern-light">
      <View style={styles.container}>
        <Text style={styles.title}>Mapa</Text>
        <Text style={styles.subtitle}>Próximamente: tiendas cercanas</Text>
      </View>
    </FondoManager>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 24, fontWeight: 'bold', color: '#1e293b' },
  subtitle: { fontSize: 14, color: '#64748b', marginTop: 8 },
});
```

(Similar para `perfil.tsx`)

### Validación CP4

- Login como consumidor → ver barra inferior con 4 tabs
- Navegar entre tabs → Feed, Mapa (placeholder), Perfil (placeholder), Ajustes
- Login como dueño → barra inferior oculta (comportamiento actual)

---

## CHECKPOINT 5 (Frontend) — HomeConsumidor con feed

**Modelo:** MiniMax M3
**Archivo:** `frontend/components/Consumidor/homeConsumidor.tsx` (NUEVO — crear carpeta `Consumidor/`)

### 5.1 Componente HomeConsumidor

```tsx
import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { FondoManager } from '../../ui/Fondo';
import { useAuthStore } from '../../store/useAuthStore';
import lealtadService from '../../features/lealtad/lealtadService';

interface FeedItem {
  id: string;
  id_real: number;
  type: 'oferta' | 'publicacion';
  id_negocio: number;
  nombre_negocio: string;
  titulo: string;
  descripcion: string;
  url_imagen: string | null;
  fecha: string;
  // Oferta-specific
  estado?: string;
  es_publica?: boolean;
  costo_en_puntos?: number | null;
  premio_en_puntos?: number | null;
  premio_en_sellos?: number | null;
  limite_existencias?: number | null;
  // Publicacion-specific
  id_oferta?: number | null;
  habilitar_comentarios?: boolean;
}

export default function HomeConsumidor() {
  const { userName } = useAuthStore();
  const [feedItems, setFeedItems] = useState<FeedItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchFeed = async () => {
    try {
      setIsLoading(true);
      const data = await lealtadService.obtenerFeedConsumidor();
      setFeedItems(data.feed_items || []);
    } catch (error) {
      console.error('Error cargando feed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchFeed();
    }, [])
  );

  const renderFeedItem = ({ item }: { item: FeedItem }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => router.push({
        pathname: '/(screens)/detalleFeed',
        params: { id: item.id_real, type: item.type }
      })}
      activeOpacity={0.8}
    >
      {/* Header: nombre del negocio */}
      <View style={styles.cardHeader}>
        <Text style={styles.negocioNombre}>{item.nombre_negocio}</Text>
        <Text style={styles.fecha}>{item.fecha}</Text>
      </View>

      {/* Badge de tipo */}
      <View style={[styles.badge, item.type === 'oferta' ? styles.badgeOferta : styles.badgePublicacion]}>
        <Ionicons name={item.type === 'oferta' ? 'gift' : 'megaphone'} size={12} color="#fff" />
        <Text style={styles.badgeText}>
          {item.type === 'oferta' ? 'OFERTA' : 'PUBLICACIÓN'}
        </Text>
      </View>

      {/* Contenido */}
      <Text style={styles.titulo}>{item.titulo}</Text>
      <Text style={styles.descripcion} numberOfLines={2}>{item.descripcion}</Text>

      {/* Footer: info específica */}
      {item.type === 'oferta' && (
        <View style={styles.footer}>
          {!item.es_publica && (
            <View style={styles.vipBadge}>
              <Ionicons name="star" size={12} color="#d4af37" />
              <Text style={styles.vipText}>VIP</Text>
            </View>
          )}
          {item.costo_en_puntos ? (
            <Text style={styles.costo}>{item.costo_en_puntos} pts</Text>
          ) : (
            <Text style={styles.gratis}>Gratis</Text>
          )}
          {(item.premio_en_puntos || item.premio_en_sellos) && (
            <Text style={styles.premio}>
              {item.premio_en_puntos ? `+${item.premio_en_puntos}pts` : ''}
              {item.premio_en_sellos ? ` +${item.premio_en_sellos}sel` : ''}
            </Text>
          )}
        </View>
      )}
    </TouchableOpacity>
  );

  return (
    <FondoManager tipoFondo="pattern-light">
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Hola, {userName}</Text>
          <Text style={styles.headerSubtitle}>Descubre ofertas y novedades</Text>
        </View>

        {/* Feed */}
        {isLoading ? (
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="large" color="#2563eb" />
          </View>
        ) : (
          <FlatList
            data={feedItems}
            keyExtractor={(item) => item.id}
            renderItem={renderFeedItem}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Ionicons name="storefront-outline" size={48} color="#cbd5e1" />
                <Text style={styles.emptyText}>No hay publicaciones aún.</Text>
                <Text style={styles.emptySubtext}>Afíliate a negocios para ver su contenido.</Text>
              </View>
            }
          />
        )}

        {/* FAB: Buscar negocios */}
        <TouchableOpacity
          style={styles.fab}
          onPress={() => router.push('/(screens)/buscarNegocios')}
          activeOpacity={0.8}
        >
          <Ionicons name="storefront" size={24} color="#ffffff" />
        </TouchableOpacity>
      </View>
    </FondoManager>
  );
}
```

### 5.2 Agregar método `obtenerFeedConsumidor` a nuevo servicio `consumidorService.ts`

**Archivo NUEVO:** `frontend/features/consumidor/consumidorService.ts`

```typescript
import apiClient from '../../api/apiClient';

export const consumidorService = {
  obtenerFeedConsumidor: async () => {
    try {
      const response = await apiClient.get('/consumidor/feed');
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.detail || 'Error al cargar el feed.');
    }
  },

  buscarNegocios: async (query: string = '') => {
    const response = await apiClient.get(`/consumidor/negocios/buscar?query=${query}`);
    return response.data;
  },

  obtenerDetalleNegocio: async (idNegocio: number) => {
    const response = await apiClient.get(`/consumidor/negocios/${idNegocio}/detalle`);
    return response.data;
  },

  afiliarseNegocio: async (idNegocio: number, idsSucursales: number[] = []) => {
    const response = await apiClient.post(`/consumidor/negocios/${idNegocio}/afiliarse`, { ids_sucursales: idsSucursales });
    return response.data;
  },
};
```

Actualizar import en `homeConsumidor.tsx`:
```typescript
import { consumidorService } from '../../features/consumidor/consumidorService';
// Y cambiar la llamada:
const data = await consumidorService.obtenerFeedConsumidor();
```

También actualizar las rutas de navegación en `homeConsumidor.tsx`:
```typescript
// FAB: Buscar negocios
onPress={() => router.push('/(screens)/consumidor/buscarNegocios')}

// Navegar a detalle de feed
pathname: '/(screens)/consumidor/detalleFeed',
```

### Validación CP5

- Login como consumidor → ver feed con ofertas y publicaciones
- Items ordenados por fecha descendente
- Cards muestran: nombre negocio, tipo, título, descripción, badges
- FAB visible abajo a la derecha
- Empty state si no hay negocios afiliados

---

## CHECKPOINT 6 (Frontend) — Pantalla de búsqueda de negocios

**Modelo:** MiniMax M3
**Archivo NUEVO:** `frontend/app/(screens)/consumidor/buscarNegocios.tsx` (crear carpeta `consumidor/` dentro de `(screens)/`)

### 6.1 Componente BuscarNegocios

```
Layout:
┌─────────────────────────────────┐
│ ← Buscar Negocios               │
├─────────────────────────────────┤
│ 🔍 [Input de búsqueda...]       │
├─────────────────────────────────┤
│ ┌─────────────────────────────┐ │
│ │ Cafetería El Grano          │ │
│ │ El mejor café colombiano    │ │
│ │ 3 sucursales · ⭐ 4.8       │ │
│ └─────────────────────────────┘ │
│ ┌─────────────────────────────┐ │
│ │ Barbería Classic            │ │
│ │ Cortes tradicionales        │ │
│ │ 2 sucursales · ⭐ 4.6       │ │
│ └─────────────────────────────┘ │
│ ...                             │
└─────────────────────────────────┘
```

- Input de búsqueda con filtrado en tiempo real (mínimo 0 caracteres = muestra todos)
- Al hacer clic en un negocio → modal de selección de sucursales
- Si el negocio tiene 1 sola sucursal → afiliarse directamente sin mostrar selector
- Si tiene múltiples sucursales → mostrar selector "Todas" + lista de sucursales
- Al confirmar → llamar `POST /negocios/{id}/afiliarse` y navegar de vuelta

### 6.2 Servicio para búsqueda

Usar `consumidorService.ts` (creado en CP5):

```typescript
// Ya definido en consumidorService.ts:
// buscarNegocios, obtenerDetalleNegocio, afiliarseNegocio
```

### Validación CP6

- Abrir búsqueda → ver todos los negocios
- Escribir "caf" → filtrar a "Cafetería El Grano"
- Clic en negocio con 1 sucursal → afiliación directa + toast de éxito
- Clic en negocio con 3 sucursales → modal de selección → confirmar → afiliación

---

## CHECKPOINT 7 (Frontend) — Pantalla de detalle de feed

**Modelo:** MiniMax M3
**Archivo NUEVO:** `frontend/app/(screens)/consumidor/detalleFeed.tsx`

### 7.1 Detalle de Publicación

```
Layout:
┌─────────────────────────────────┐
│ ← Publicación                   │
├─────────────────────────────────┤
│ [Nombre del Negocio] (clickeable)│
│                                 │
│ Título de la publicación        │
│                                 │
│ Descripción completa...         │
│                                 │
│ [url_imagen si existe]          │
│                                 │
│ ┌─────────────────────────────┐ │
│ │ 🎁 Ver oferta: "50% Off..." │ │
│ └─────────────────────────────┘ │
│ (solo si tiene oferta vinculada)│
│                                 │
│ ─── Comentarios ───             │
│ [Input para comentar]           │
│ Juan: ¡Excelente oferta!        │
│ María: ¿Hasta cuándo?           │
│ (o "Comentarios desactivados")  │
└─────────────────────────────────┘
```

### 7.2 Detalle de Oferta

```
Layout:
┌─────────────────────────────────┐
│ ← Oferta                        │
├─────────────────────────────────┤
│ [Nombre del Negocio] (clickeable)│
│                                 │
│ Título de la oferta             │
│                                 │
│ Descripción completa...         │
│                                 │
│ Vigencia: 15 Jun - 15 Jul 2026  │
│ (o "Limitado a existencias")    │
│                                 │
│ ⭐ VIP (solo si es VIP)         │
│ Costo: 500 puntos / No cuesta  │
│ Premio: +30 pts, +1 sello       │
│                                 │
│ [Botón: CANJEAR QR]             │
│ (abre modal con MostrarQR)      │
└─────────────────────────────────┘
```

### Validación CP7

- Clic en publicación del feed → ver detalle con comentarios
- Clic en oferta del feed → ver detalle con botón QR
- Clic en nombre del negocio → navegar a detalleNegocio
- Botón de oferta vinculada → navegar a detalle de la oferta

---

## CHECKPOINT 8 (Frontend) — Pantalla de detalle de negocio

**Modelo:** MiniMax M3
**Archivo NUEVO:** `frontend/app/(screens)/consumidor/detalleNegocio.tsx`

### Layout

```
┌─────────────────────────────────┐
│ ← Negocio                       │
├─────────────────────────────────┤
│                                 │
│ Cafetería El Grano              │
│                                 │
│ El mejor café colombiano de     │
│ la ciudad.                      │
│                                 │
│ ─── Sucursales ───              │
│                                 │
│ 📍 Café Centro                  │
│    Av Hidalgo 10, Centro, CDMX  │
│    ⭐ 4.8 (15 reseñas)          │
│                                 │
│ 📍 Café Sur                     │
│    Av Insurgentes 250, Del Valle│
│    ⭐ 4.5 (8 reseñas)           │
│                                 │
│ 📍 Café Norte                   │
│    Av Revolución 500, San Ángel │
│    ⭐ 4.9 (22 reseñas)          │
│                                 │
└─────────────────────────────────┘
```

### Validación CP8

- Navegar desde detalle de publicación → ver nombre, descripción, sucursales
- Cada sucursal muestra dirección completa y calificación

---

## Orden de Ejecución

```
CP1 (BE: rol en login) → CP2 (FE: store + home switch)
    ↓
CP3 (BE: dominio consumidor completo — feed, búsqueda, afiliación)
    ↓
CP4 (FE: barra inferior) → CP5 (FE: HomeConsumidor)
    ↓
CP6 (FE: buscar negocios) → CP7 (FE: detalle feed) → CP8 (FE: detalle negocio)
```

CP1+CP2 en secuencia (el FE depende del BE).
CP3 es independiente del frontend.
CP4+CP5 en secuencia.
CP6→CP7→CP8 en secuencia.

---

## Archivos Totales

| # | Archivo | Tipo | Modelo | CP |
|---|---------|------|--------|-----|
| 1 | `backend/auth/schemas.py` | Modificar | Qwen 3.7 Plus | 1 |
| 2 | `backend/auth/router.py` | Modificar | Qwen 3.7 Plus | 1 |
| 3 | `frontend/store/useAuthStore.ts` | Modificar | MiniMax M3 | 2 |
| 4 | `frontend/app/(tabs)/home.tsx` | Modificar | MiniMax M3 | 2 |
| 5 | `backend/consumidor/__init__.py` | **NUEVO** | Qwen 3.7 Plus | 3 |
| 6 | `backend/consumidor/models.py` | **NUEVO** | Qwen 3.7 Plus | 3 |
| 7 | `backend/consumidor/schemas.py` | **NUEVO** | Qwen 3.7 Plus | 3 |
| 8 | `backend/consumidor/service.py` | **NUEVO** | Qwen 3.7 Plus | 3 |
| 9 | `backend/consumidor/router.py` | **NUEVO** | Qwen 3.7 Plus | 3 |
| 10 | `backend/main.py` | Modificar | Qwen 3.7 Plus | 3 |
| 11 | `frontend/app/(tabs)/_layout.tsx` | Modificar | MiniMax M3 | 4 |
| 12 | `frontend/app/(tabs)/mapa.tsx` | **NUEVO** | MiniMax M3 | 4 |
| 13 | `frontend/app/(tabs)/perfil.tsx` | **NUEVO** | MiniMax M3 | 4 |
| 14 | `frontend/components/Consumidor/homeConsumidor.tsx` | **NUEVO** | MiniMax M3 | 5 |
| 15 | `frontend/features/consumidor/consumidorService.ts` | **NUEVO** | MiniMax M3 | 5 |
| 16 | `frontend/app/(screens)/consumidor/buscarNegocios.tsx` | **NUEVO** | MiniMax M3 | 6 |
| 17 | `frontend/app/(screens)/consumidor/detalleFeed.tsx` | **NUEVO** | MiniMax M3 | 7 |
| 18 | `frontend/app/(screens)/consumidor/detalleNegocio.tsx` | **NUEVO** | MiniMax M3 | 8 |

**Total:** 18 archivos (6 backend + 12 frontend, de los cuales 13 son nuevos)

---

## Edge Cases

1. **Consumidor sin afiliaciones:** Feed vacío con mensaje "Afíliate a negocios para ver su contenido"
2. **Oferta VIP no en whitelist:** No aparece en el feed del consumidor
3. **Negocio con 1 sucursal:** Al afiliarse, no mostrar selector de sucursales
4. **Publicación sin oferta vinculada:** No mostrar botón de oferta
5. **Oferta con limite_existencias:** Mostrar "Limitado a existencias" en lugar de fechas
6. **Comentarios desactivados:** Mostrar texto "Comentarios desactivados por el negocio"
7. **Empleado haciendo login:** Se trata como dueño (ve HomeNegocio)
8. **Usuario que es dueño Y consumidor:** Prioridad: dueño (si tiene negocio, ve HomeNegocio)

---

## Prompt para Backend (Qwen 3.7 Plus)

```
# EJECUCIÓN: Home Consumidor Fase 1 — Backend

Lee y ejecuta los checkpoints de BACKEND del plan:
`.opencode/plans/2026-07-09-home-consumidor-fase1.md`

Ejecuta en orden:
- Checkpoint 1 (rol en login — auth/schemas.py + auth/router.py)
- Checkpoint 3 (crear dominio backend/consumidor/ con feed, búsqueda y afiliación)

IMPORTANTE: El CP3 crea un NUEVO dominio `backend/consumidor/` con su propia estructura
(models.py, router.py, schemas.py, service.py). No modificar backend/lealtad/ ni backend/negocios/.
Registra el nuevo router en backend/main.py.

Lee `AGENTS.md` para reglas. Lee cada archivo antes de modificarlo. Valida cada checkpoint antes de avanzar.
```

---

## Prompt para Frontend (MiniMax M3)

```
# EJECUCIÓN: Home Consumidor Fase 1 — Frontend

Lee y ejecuta los checkpoints de FRONTEND del plan:
`.opencode/plans/2026-07-09-home-consumidor-fase1.md`

Ejecuta en orden:
- Checkpoint 2 (store + home switch) — DEPENDS de CP1 backend completado
- Checkpoint 4 (barra inferior de navegación)
- Checkpoint 5 (HomeConsumidor con feed)
- Checkpoint 6 (pantalla buscar negocios)
- Checkpoint 7 (pantalla detalle feed)
- Checkpoint 8 (pantalla detalle negocio)

IMPORTANTE: 
- El CP2 requiere que el backend ya retorne el campo `rol` en el login.
- Crear carpeta `frontend/components/Consumidor/` para homeConsumidor.tsx
- Crear carpeta `frontend/app/(screens)/consumidor/` para las nuevas pantallas
- Crear `frontend/features/consumidor/consumidorService.ts` para los servicios
- Los endpoints del backend están en `/api/consumidor/` (no en /api/lealtad/ ni /api/negocios/)
- Usa `FondoManager` con `tipoFondo="pattern-light"` para todos los componentes.
- Usa íconos de `frontend/ui/Icons.tsx` (Ionicons).

Lee `AGENTS.md` para reglas. Lee cada archivo antes de modificarlo. Valida cada checkpoint antes de avanzar.
```
