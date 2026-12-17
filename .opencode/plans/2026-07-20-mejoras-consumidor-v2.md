# Plan: Mejoras Consumidor v2 — Config, Carteras, Mapa y Testing en Dispositivo Físico

**Fecha:** 20 de julio de 2026  
**Estado:** Planificación  
**Modelos:** Backend → Qwen 3.7 Plus | Frontend → MiniMax M3  
**Alcance:** Config del consumidor, pantalla de carteras, mapa con geolocalización, barra inferior persistente, testing en dispositivo físico

---

## Objetivo

1. Crear componente `configConsumidor` con gestión de afiliaciones y acceso al perfil
2. Cambiar tab "Perfil" por "Carteras" con cards de lealtad
3. Implementar mapa con geolocalización y marcadores de negocios
4. Hacer que la barra inferior aparezca en TODAS las pantallas del consumidor
5. Configurar el proyecto para testing en dispositivo físico (celular)

---

## PREGUNTAS RESUELTAS: Mapa y Geolocalización

### ¿Qué va en el backend?

**Nuevo endpoint:** `GET /api/consumidor/negocios/mapa`

Retorna todas las sucursales de negocios con coordenadas geográficas:
```json
[
  {
    "id_sucursal": 1,
    "nombre_sucursal": "Café Centro",
    "nombre_negocio": "Cafetería El Grano",
    "id_negocio": 1,
    "direccion": "Av Hidalgo 10, Centro, CDMX",
    "latitud": 19.4326,
    "longitud": -99.1332,
    "calificacion_promedio": 4.8
  }
]
```

**Problema actual:** La tabla `Sucursales` tiene dirección (calle, número, colonia, ciudad, estado, CP) pero **NO tiene coordenadas lat/lng**.

**Solución:** Agregar campos `latitud` y `longitud` a la tabla `Sucursales`. Se llenarán:
- En el seed data: coordenadas manuales de las sucursales de prueba
- En producción futura: geocodificación automática al crear/editar sucursal (usando Google Maps API o similar)

### ¿Qué va en el frontend?

**Librerías necesarias:**
- `expo-location` — Obtener ubicación GPS del dispositivo
- `react-native-maps` — Renderizar mapa con marcadores

**Componente `mapa.tsx`:**
1. Solicitar permisos de ubicación al usuario
2. Obtener ubicación actual del dispositivo
3. Centrar mapa en ubicación del usuario
4. Renderizar marcadores de todas las sucursales
5. Botón "Negocios lealtad" arriba → dropdown con negocios afiliados
6. Al seleccionar negocio → centrar mapa en primera sucursal del negocio

### ¿Cómo se obtiene la ubicación del dispositivo?

```typescript
import * as Location from 'expo-location';

// 1. Solicitar permisos
const { status } = await Location.requestForegroundPermissionsAsync();
if (status !== 'granted') {
  // Mostrar error: permisos denegados
  return;
}

// 2. Obtener ubicación actual
const location = await Location.getCurrentPositionAsync({
  accuracy: Location.Accuracy.Balanced
});

// 3. Usar coordenadas
const { latitude, longitude } = location.coords;
```

### ¿Cómo se ponen los negocios en el mapa?

```typescript
import MapView, { Marker } from 'react-native-maps';

<MapView
  region={{
    latitude: ubicacionUsuario.latitude,
    longitude: ubicacionUsuario.longitude,
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  }}
>
  {sucursales.map(sucursal => (
    <Marker
      key={sucursal.id}
      coordinate={{ latitude: sucursal.latitud, longitude: sucursal.longitud }}
      title={sucursal.nombre_negocio}
      description={sucursal.nombre_sucursal}
    />
  ))}
</MapView>
```

---

## CHECKPOINT 1 (Backend) — Agregar coordenadas a Sucursales

**Modelo:** Qwen 3.7 Plus  
**Archivos:**
- `arquitectura_db.dbml` (modificar)
- `backend/negocios/models.py` (modificar)
- `backend/datosprueba_BD.py` (modificar)

### 1.1 Modificar `arquitectura_db.dbml`

Agregar a la tabla `Sucursales`:
```dbml
Table Sucursales {
  // ... campos existentes ...
  latitud decimal [note: "Coordenada GPS - Latitud"]
  longitud decimal [note: "Coordenada GPS - Longitud"]
}
```

### 1.2 Modificar `backend/negocios/models.py`

Agregar campos a `Sucursal`:
```python
class Sucursal(Base):
    # ... campos existentes ...
    latitud = Column(Numeric(10, 6), nullable=True)
    longitud = Column(Numeric(10, 6), nullable=True)
```

### 1.3 Modificar `backend/datosprueba_BD.py`

Agregar coordenadas a todas las sucursales del seed:
```python
sucursal_cafe_centro = negocios_models.Sucursal(
    # ... campos existentes ...
    latitud=19.432608, longitud=-99.133209  # Centro CDMX
)
sucursal_cafe_sur = negocios_models.Sucursal(
    # ... campos existentes ...
    latitud=19.381900, longitud=-99.167600  # Del Valle CDMX
)
# ... continuar con todas las sucursales ...
```

**Coordenadas de referencia (CDMX):**
- Café Centro (Av Hidalgo): 19.432608, -99.133209
- Café Sur (Insurgentes Sur): 19.381900, -99.167600
- Café Norte (San Ángel): 19.347400, -99.189600
- Barber Norte (Reforma): 19.428400, -99.167800
- Barber Centro (5 de Mayo): 19.433600, -99.134500
- Spa Polanco: 19.432600, -99.189200
- Spa Coyoacán: 19.346700, -99.161700
- Gym Roma: 19.413800, -99.161000
- Restaurante Centro (Madero): 19.432100, -99.131200
- Restaurante Sur (Copilco): 19.325400, -99.178900

### Validación CP1

```bash
python EjecucionCircle.py  # Opción 1 + Opción 2
# Verificar en BD: SELECT latitud, longitud FROM sucursales;
# Todas deben tener coordenadas
```

---

## CHECKPOINT 2 (Backend) — Endpoint de Mapa y Endpoint de Carteras

**Modelo:** Qwen 3.7 Plus  
**Archivos:**
- `backend/consumidor/schemas.py` (modificar)
- `backend/consumidor/service.py` (modificar)
- `backend/consumidor/router.py` (modificar)

### 2.1 Nuevos schemas en `backend/consumidor/schemas.py`

```python
class SucursalMapaResponse(BaseModel):
    """Sucursal con coordenadas para el mapa."""
    id_sucursal: int
    nombre_sucursal: str
    nombre_negocio: str
    id_negocio: int
    direccion: str
    latitud: float
    longitud: float
    calificacion_promedio: Optional[float] = None

class CarteraLealtadResponse(BaseModel):
    """Cartera de lealtad del consumidor."""
    id: int
    id_negocio: int
    nombre_negocio: str
    saldo_puntos: float
    saldo_sellos: int
    fecha_ultima_acumulacion: Optional[str] = None
```

### 2.2 Nuevas funciones en `backend/consumidor/service.py`

```python
def obtener_negocios_mapa(db: Session):
    """Retorna todas las sucursales con coordenadas para el mapa."""
    sucursales = db.query(Sucursal).filter(
        Sucursal.latitud.isnot(None),
        Sucursal.longitud.isnot(None)
    ).all()
    
    resultados = []
    for s in sucursales:
        negocio = db.query(Negocio).filter(Negocio.id == s.id_negocio).first()
        direccion_completa = f"{s.calle} {s.numero_exterior}, {s.colonia}, {s.ciudad}, {s.estado}"
        resultados.append(schemas.SucursalMapaResponse(
            id_sucursal=s.id,
            nombre_sucursal=s.nombre,
            nombre_negocio=negocio.nombre,
            id_negocio=negocio.id,
            direccion=direccion_completa,
            latitud=float(s.latitud),
            longitud=float(s.longitud),
            calificacion_promedio=float(s.calificacion_promedio) if s.calificacion_promedio else None,
        ))
    return resultados

def obtener_carteras_consumidor(db: Session, usuario_id: int):
    """Retorna todas las carteras de lealtad del consumidor."""
    carteras = db.query(CarteraLealtad).filter(
        CarteraLealtad.id_usuario_consumidor == usuario_id
    ).all()
    
    resultados = []
    for c in carteras:
        negocio = db.query(Negocio).filter(Negocio.id == c.id_negocio).first()
        resultados.append(schemas.CarteraLealtadResponse(
            id=c.id,
            id_negocio=c.id_negocio,
            nombre_negocio=negocio.nombre,
            saldo_puntos=float(c.saldo_puntos),
            saldo_sellos=c.saldo_sellos,
            fecha_ultima_acumulacion=c.fecha_ultima_acumulacion.isoformat() if c.fecha_ultima_acumulacion else None,
        ))
    return resultados
```

### 2.3 Nuevos endpoints en `backend/consumidor/router.py`

```python
@router.get("/negocios/mapa", response_model=List[schemas.SucursalMapaResponse])
def obtener_negocios_mapa(
    db: Session = Depends(get_db),
    usuario_id: int = Depends(obtener_id_desde_token)
):
    """Retorna todas las sucursales con coordenadas para el mapa."""
    return service.obtener_negocios_mapa(db)

@router.get("/carteras", response_model=List[schemas.CarteraLealtadResponse])
def obtener_carteras(
    db: Session = Depends(get_db),
    usuario_id: int = Depends(obtener_id_desde_token)
):
    """Retorna todas las carteras de lealtad del consumidor."""
    return service.obtener_carteras_consumidor(db, usuario_id)
```

### 2.4 Nuevo endpoint para eliminar afiliación

```python
@router.delete("/carteras/{id_cartera}")
def eliminar_afiliacion(
    id_cartera: int,
    db: Session = Depends(get_db),
    usuario_id: int = Depends(obtener_id_desde_token)
):
    """Elimina la afiliación del consumidor a un negocio."""
    try:
        return service.eliminar_afiliacion(db, id_cartera, usuario_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
```

Y en `service.py`:
```python
def eliminar_afiliacion(db: Session, id_cartera: int, usuario_id: int):
    """Elimina la cartera de lealtad (desafiliación)."""
    cartera = db.query(CarteraLealtad).filter(
        CarteraLealtad.id == id_cartera,
        CarteraLealtad.id_usuario_consumidor == usuario_id
    ).first()
    
    if not cartera:
        raise ValueError("Cartera no encontrada o no pertenece al usuario")
    
    db.delete(cartera)
    db.commit()
    return {"mensaje": "Afiliación eliminada correctamente"}
```

### Validación CP2

```bash
# GET /api/consumidor/negocios/mapa → retorna lista de sucursales con coordenadas
# GET /api/consumidor/carteras → retorna carteras del consumidor
# DELETE /api/consumidor/carteras/1 → elimina afiliación
```

---

## CHECKPOINT 3 (Frontend) — Barra inferior persistente en todas las pantallas

**Modelo:** MiniMax M3  
**Archivos:**
- `frontend/app/_layout.tsx` (modificar)
- `frontend/app/(screens)/consumidor/` (reestructurar)

### Problema actual

Las screens en `(screens)/consumidor/` están fuera del grupo `(tabs)`. En Expo Router, la barra de tabs solo aparece dentro del grupo `(tabs)`. Cuando el usuario navega a `detalleFeed`, `buscarNegocios`, o `detalleNegocio`, la barra desaparece.

### Solución: Mover screens del consumidor dentro de (tabs)

**Opción A (Recomendada):** Crear un layout de Stack dentro de cada tab que necesite navegación interna.

Reestructurar la carpeta `(tabs)`:
```
frontend/app/(tabs)/
  _layout.tsx          (barra inferior con 4 tabs)
  home.tsx             (Feed)
  mapa.tsx             (Mapa)
  carteras.tsx         (NUEVO - reemplaza perfil.tsx)
  config.tsx           (Ajustes)
  home/                (NUEVA carpeta para stack interno del home)
    _layout.tsx        (Stack sin header)
    detalleFeed.tsx    (movido desde screens/consumidor/)
    buscarNegocios.tsx (movido desde screens/consumidor/)
    detalleNegocio.tsx (movido desde screens/consumidor/)
```

**Opción B (Más simple):** Usar `presentation: 'card'` en el layout raíz y mantener la barra visible con un componente personalizado.

**Decisión: Usar Opción A** — Es la más limpia y sigue las convenciones de Expo Router.

### 3.1 Crear `frontend/app/(tabs)/home/_layout.tsx`

```typescript
import { Stack } from 'expo-router';

export default function HomeStackLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="detalleFeed" />
      <Stack.Screen name="buscarNegocios" />
      <Stack.Screen name="detalleNegocio" />
    </Stack>
  );
}
```

### 3.2 Renombrar `home.tsx` a `home/index.tsx`

Mover el contenido actual de `home.tsx` a `home/index.tsx`.

### 3.3 Mover screens del consumidor

```
Mover: frontend/app/(screens)/consumidor/detalleFeed.tsx
  → A: frontend/app/(tabs)/home/detalleFeed.tsx

Mover: frontend/app/(screens)/consumidor/buscarNegocios.tsx
  → A: frontend/app/(tabs)/home/buscarNegocios.tsx

Mover: frontend/app/(screens)/consumidor/detalleNegocio.tsx
  → A: frontend/app/(tabs)/home/detalleNegocio.tsx
```

### 3.4 Actualizar rutas de navegación

En todos los archivos que navegan a estas screens, cambiar:
```typescript
// ANTES:
router.push('/(screens)/consumidor/detalleFeed')
router.push('/(screens)/consumidor/buscarNegocios')
router.push('/(screens)/consumidor/detalleNegocio')

// DESPUÉS:
router.push('/(tabs)/home/detalleFeed')
router.push('/(tabs)/home/buscarNegocios')
router.push('/(tabs)/home/detalleNegocio')
```

### 3.5 Eliminar carpeta `(screens)/consumidor/`

Después de mover todos los archivos, eliminar la carpeta vacía.

### Validación CP3

- Navegar a detalleFeed → barra inferior SIGUE visible
- Navegar a buscarNegocios → barra inferior SIGUE visible
- Navegar a detalleNegocio → barra inferior SIGUE visible
- Cambiar de tab → funciona correctamente
- Botón back → regresa a la pantalla anterior dentro del mismo tab

---

## CHECKPOINT 4 (Frontend) — Cambiar tab "Perfil" por "Carteras"

**Modelo:** MiniMax M3  
**Archivos:**
- `frontend/app/(tabs)/_layout.tsx` (modificar)
- `frontend/app/(tabs)/carteras.tsx` (NUEVO)
- `frontend/app/(tabs)/perfil.tsx` (eliminar o renombrar)

### 4.1 Modificar `_layout.tsx`

Cambiar la tercera tab de "Perfil" a "Carteras":
```typescript
<Tabs.Screen
  name="carteras"
  options={{
    tabBarLabel: 'Carteras',
    tabBarIcon: ({ color, size }) => <Ionicons name="wallet-outline" size={size} color={color} />,
  }}
/>
```

### 4.2 Crear `frontend/app/(tabs)/carteras.tsx`

```typescript
import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { FondoManager } from '../../ui/Fondo';
import { consumidorService, CarteraLealtad } from '../../features/consumidor/consumidorService';

export default function CarterasScreen() {
  const [carteras, setCarteras] = useState<CarteraLealtad[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const cargarCarteras = async () => {
    try {
      setIsLoading(true);
      const data = await consumidorService.obtenerCarteras();
      setCarteras(data);
    } catch (error) {
      console.error('Error cargando carteras:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      cargarCarteras();
    }, [])
  );

  const renderCartera = ({ item }: { item: CarteraLealtad }) => {
    const tienePuntos = item.saldo_puntos > 0;
    const tieneSellos = item.saldo_sellos > 0;
    const tieneAmbos = tienePuntos && tieneSellos;

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Ionicons name="storefront" size={20} color="#0ea5e9" />
          <Text style={styles.negocioNombre}>{item.nombre_negocio}</Text>
        </View>
        
        <View style={styles.saldosRow}>
          {tienePuntos && (
            <View style={styles.saldoBox}>
              <Ionicons name="star" size={16} color="#f59e0b" />
              <Text style={styles.saldoNumero}>{item.saldo_puntos}</Text>
              <Text style={styles.saldoLabel}>puntos</Text>
            </View>
          )}
          {tieneSellos && (
            <View style={styles.saldoBox}>
              <Ionicons name="bookmark" size={16} color="#8b5cf6" />
              <Text style={styles.saldoNumero}>{item.saldo_sellos}</Text>
              <Text style={styles.saldoLabel}>sellos</Text>
            </View>
          )}
          {!tienePuntos && !tieneSellos && (
            <Text style={styles.sinSaldos}>Sin puntos ni sellos aún</Text>
          )}
        </View>

        {item.fecha_ultima_acumulacion && (
          <View style={styles.fechaRow}>
            <Ionicons name="time-outline" size={14} color="#94a3b8" />
            <Text style={styles.fechaText}>
              Última visita: {new Date(item.fecha_ultima_acumulacion).toLocaleDateString('es-ES')}
            </Text>
          </View>
        )}
      </View>
    );
  };

  return (
    <FondoManager tipoFondo="pattern-light">
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Mis Carteras</Text>
          <Text style={styles.headerSubtitle}>Puntos y sellos de tus negocios</Text>
        </View>

        {isLoading ? (
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="large" color="#2563eb" />
          </View>
        ) : (
          <FlatList
            data={carteras}
            keyExtractor={(item) => item.id.toString()}
            renderItem={renderCartera}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Ionicons name="wallet-outline" size={48} color="#cbd5e1" />
                <Text style={styles.emptyText}>No tienes carteras aún</Text>
                <Text style={styles.emptySubtext}>Afíliate a negocios para comenzar a acumular puntos.</Text>
              </View>
            }
          />
        )}
      </View>
    </FondoManager>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 20, backgroundColor: 'rgba(255, 255, 255, 0.95)' },
  headerTitle: { fontSize: 24, fontWeight: 'bold', color: '#0f172a' },
  headerSubtitle: { fontSize: 13, color: '#64748b', marginTop: 4 },
  listContent: { padding: 16, paddingBottom: 100 },
  card: { backgroundColor: '#ffffff', borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#f1f5f9', elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  negocioNombre: { fontSize: 16, fontWeight: '700', color: '#1e293b' },
  saldosRow: { flexDirection: 'row', gap: 16, marginBottom: 8 },
  saldoBox: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#f8fafc', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  saldoNumero: { fontSize: 18, fontWeight: '800', color: '#1e293b' },
  saldoLabel: { fontSize: 12, color: '#64748b', fontWeight: '500' },
  sinSaldos: { fontSize: 13, color: '#94a3b8', fontStyle: 'italic' },
  fechaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  fechaText: { fontSize: 12, color: '#94a3b8' },
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyContainer: { alignItems: 'center', paddingTop: 60, gap: 8 },
  emptyText: { fontSize: 15, fontWeight: '600', color: '#64748b' },
  emptySubtext: { fontSize: 12, color: '#94a3b8', textAlign: 'center' },
});
```

### 4.3 Agregar interfaz y método a `consumidorService.ts`

```typescript
export interface CarteraLealtad {
  id: number;
  id_negocio: number;
  nombre_negocio: string;
  saldo_puntos: number;
  saldo_sellos: number;
  fecha_ultima_acumulacion: string | null;
}

// En consumidorService:
obtenerCarteras: async (): Promise<CarteraLealtad[]> => {
  const response = await apiClient.get('/consumidor/carteras');
  return response.data;
},

eliminarAfiliacion: async (idCartera: number): Promise<{ mensaje: string }> => {
  const response = await apiClient.delete(`/consumidor/carteras/${idCartera}`);
  return response.data;
},
```

### Validación CP4

- Ver tab "Carteras" en barra inferior
- Navegar a Carteras → ver cards con negocios afiliados
- Cada card muestra: nombre negocio, saldo puntos/sellos, fecha última visita
- Si no tiene carteras → empty state

---

## CHECKPOINT 5 (Frontend) — Componente configConsumidor

**Modelo:** MiniMax M3  
**Archivos:**
- `frontend/app/(tabs)/config.tsx` (modificar)
- `frontend/components/Config/configConsumidor.tsx` (NUEVO)

### 5.1 Modificar `config.tsx`

Agregar detección de rol consumidor:
```typescript
import ConfigConsumidor from '../../components/Config/configConsumidor';

export default function ConfigTab() {
  const { userName, token, rol } = useAuthStore();
  
  if (!token) return null;

  if (rol === 'admin') return <ConfigAdmin />;
  if (rol === 'consumidor') return <ConfigConsumidor />;
  
  return <ConfigNegocio />;
}
```

### 5.2 Crear `frontend/components/Config/configConsumidor.tsx`

```typescript
import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { FondoManager } from '../../ui/Fondo';
import { useAuthStore } from '../../store/useAuthStore';
import { DropdownButton } from '../../ui/DropdownButton';
import { ButtonNeo } from '../../ui/Button';
import { IconPower } from '../../ui/Icons';
import { consumidorService, CarteraLealtad } from '../../features/consumidor/consumidorService';

export default function ConfigConsumidor() {
  const { logout } = useAuthStore();
  const [carteras, setCarteras] = useState<CarteraLealtad[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const cargarCarteras = async () => {
    try {
      setIsLoading(true);
      const data = await consumidorService.obtenerCarteras();
      setCarteras(data);
    } catch (error) {
      console.error('Error cargando carteras:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      cargarCarteras();
    }, [])
  );

  const handleLogout = () => {
    logout();
    router.replace('/(auth)/login');
  };

  const handleEliminarAfiliacion = (cartera: CarteraLealtad) => {
    Alert.alert(
      'Eliminar Afiliación',
      `¿Estás seguro que deseas desafiliarte de ${cartera.nombre_negocio}?\n\nPerderás todos tus puntos y sellos acumulados.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await consumidorService.eliminarAfiliacion(cartera.id);
              setCarteras(carteras.filter(c => c.id !== cartera.id));
              Alert.alert('Éxito', 'Afiliación eliminada correctamente.');
            } catch (error: any) {
              Alert.alert('Error', error.message || 'No se pudo eliminar la afiliación.');
            }
          }
        }
      ]
    );
  };

  return (
    <FondoManager tipoFondo="pattern-light">
      <View style={styles.container}>
        <View style={styles.content}>
          <Text style={styles.title}>Ajustes Generales</Text>

          <View style={styles.dropdownWrapper}>
            <DropdownButton
              title={`Cartera de Lealtad (${carteras.length})`}
              variant="card"
              icon={<Ionicons name="wallet" size={22} color="#8b5cf6" />}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color="#8b5cf6" />
              ) : carteras.length === 0 ? (
                <Text style={styles.emptyText}>No estás afiliado a ningún negocio.</Text>
              ) : (
                <ScrollView style={{ maxHeight: 300 }} showsVerticalScrollIndicator={false}>
                  {carteras.map(cartera => (
                    <View key={cartera.id} style={styles.afiliacionItem}>
                      <View style={styles.afiliacionInfo}>
                        <Ionicons name="storefront" size={18} color="#0ea5e9" />
                        <Text style={styles.afiliacionNombre}>{cartera.nombre_negocio}</Text>
                      </View>
                      <TouchableOpacity
                        style={styles.deleteButton}
                        onPress={() => handleEliminarAfiliacion(cartera)}
                      >
                        <Ionicons name="trash" size={18} color="#ef4444" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </ScrollView>
              )}
            </DropdownButton>
          </View>

          <TouchableOpacity
            style={styles.profileButton}
            onPress={() => router.push('/(tabs)/perfil')}
          >
            <Ionicons name="person-circle" size={22} color="#2563eb" />
            <Text style={styles.profileButtonText}>Mi Perfil</Text>
            <Ionicons name="chevron-forward" size={18} color="#94a3b8" />
          </TouchableOpacity>

        </View>

        <View style={styles.logoutContainer}>
          <ButtonNeo
            title="CERRAR SESIÓN"
            icon={<IconPower size={28} color="#ff003c" />}
            glowColor="#ff003c"
            isRectangular={true}
            onPress={handleLogout}
          />
        </View>
      </View>
    </FondoManager>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'space-between', paddingVertical: 50, paddingHorizontal: 20 },
  content: { flex: 1, alignItems: 'center', marginTop: 20, width: '100%' },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 30, textAlign: 'center', color: '#1e293b' },
  dropdownWrapper: { width: '100%', marginBottom: 16 },
  emptyText: { textAlign: 'center', color: '#94a3b8', fontStyle: 'italic', paddingVertical: 10 },
  afiliacionItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, paddingHorizontal: 4, borderBottomWidth: 0.5, borderBottomColor: '#f1f5f9' },
  afiliacionInfo: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  afiliacionNombre: { fontSize: 14, fontWeight: '600', color: '#1e293b' },
  deleteButton: { padding: 8 },
  profileButton: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#ffffff', borderRadius: 14, padding: 16, width: '100%', gap: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  profileButtonText: { flex: 1, fontSize: 15, fontWeight: '600', color: '#1e293b' },
  logoutContainer: { width: '100%', alignItems: 'center', marginBottom: 20 },
});
```

### Validación CP5

- Login como consumidor → ir a Ajustes
- Ver "Ajustes Generales" con dropdown de Cartera de Lealtad
- Dropdown muestra negocios afiliados con botón rojo de eliminar
- Eliminar afiliación → confirmación → se elimina
- Botón "Mi Perfil" → navega a tab de perfil (placeholder)
- Botón "Cerrar Sesión" → funciona

---

## CHECKPOINT 6 (Frontend) — Implementar Mapa con Geolocalización

**Modelo:** MiniMax M3  
**Archivos:**
- `frontend/app/(tabs)/mapa.tsx` (modificar)
- `frontend/features/consumidor/consumidorService.ts` (modificar)

### 6.1 Instalar dependencias

```bash
cd frontend
npx expo install expo-location react-native-maps
```

### 6.2 Agregar método a `consumidorService.ts`

```typescript
export interface SucursalMapa {
  id_sucursal: number;
  nombre_sucursal: string;
  nombre_negocio: string;
  id_negocio: number;
  direccion: string;
  latitud: number;
  longitud: number;
  calificacion_promedio: number | null;
}

// En consumidorService:
obtenerNegociosMapa: async (): Promise<SucursalMapa[]> => {
  const response = await apiClient.get('/consumidor/negocios/mapa');
  return response.data;
},
```

### 6.3 Reescribir `frontend/app/(tabs)/mapa.tsx`

```typescript
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import MapView, { Marker, PROVIDER_DEFAULT } from 'react-native-maps';
import * as Location from 'expo-location';

import { FondoManager } from '../../ui/Fondo';
import { consumidorService, SucursalMapa, CarteraLealtad } from '../../features/consumidor/consumidorService';

export default function MapaScreen() {
  const mapRef = useRef<MapView>(null);
  const [ubicacion, setUbicacion] = useState<{ latitude: number; longitude: number } | null>(null);
  const [sucursales, setSucursales] = useState<SucursalMapa[]>([]);
  const [carteras, setCarteras] = useState<CarteraLealtad[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [permisoDenegado, setPermisoDenegado] = useState(false);
  const [dropdownVisible, setDropdownVisible] = useState(false);

  const cargarDatos = async () => {
    try {
      const [sucursalesData, carterasData] = await Promise.all([
        consumidorService.obtenerNegociosMapa(),
        consumidorService.obtenerCarteras(),
      ]);
      setSucursales(sucursalesData);
      setCarteras(carterasData);
    } catch (error) {
      console.error('Error cargando datos del mapa:', error);
    }
  };

  const obtenerUbicacion = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      setPermisoDenegado(true);
      return;
    }
    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    setUbicacion({
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
    });
  };

  useFocusEffect(
    useCallback(() => {
      const init = async () => {
        setIsLoading(true);
        await Promise.all([obtenerUbicacion(), cargarDatos()]);
        setIsLoading(false);
      };
      init();
    }, [])
  );

  const centrarEnNegocio = (idNegocio: number) => {
    const sucursalesNegocio = sucursales.filter(s => s.id_negocio === idNegocio);
    if (sucursalesNegocio.length > 0) {
      const primera = sucursalesNegocio[0];
      mapRef.current?.animateToRegion({
        latitude: primera.latitud,
        longitude: primera.longitud,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      }, 500);
    }
    setDropdownVisible(false);
  };

  // Obtener negocios únicos de las carteras
  const negociosAfiliados = Array.from(
    new Map(carteras.map(c => [c.id_negocio, c.nombre_negocio])).entries()
  ).map(([id, nombre]) => ({ id, nombre }));

  if (isLoading) {
    return (
      <FondoManager tipoFondo="pattern-light">
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color="#2563eb" />
          <Text style={styles.loaderText}>Cargando mapa...</Text>
        </View>
      </FondoManager>
    );
  }

  if (permisoDenegado) {
    return (
      <FondoManager tipoFondo="pattern-light">
        <View style={styles.loaderContainer}>
          <Ionicons name="location-outline" size={48} color="#ef4444" />
          <Text style={styles.errorText}>Permiso de ubicación denegado</Text>
          <Text style={styles.errorSubtext}>Activa los permisos de ubicación para ver el mapa.</Text>
        </View>
      </FondoManager>
    );
  }

  const regionInicial = ubicacion
    ? { latitude: ubicacion.latitude, longitude: ubicacion.longitude, latitudeDelta: 0.05, longitudeDelta: 0.05 }
    : { latitude: 19.4326, longitude: -99.1332, latitudeDelta: 0.1, longitudeDelta: 0.1 };

  return (
    <FondoManager tipoFondo="pattern-light">
      <View style={styles.container}>
        <MapView
          ref={mapRef}
          style={styles.map}
          provider={PROVIDER_DEFAULT}
          initialRegion={regionInicial}
          showsUserLocation={true}
          showsMyLocationButton={true}
        >
          {sucursales.map(sucursal => (
            <Marker
              key={sucursal.id_sucursal}
              coordinate={{ latitude: sucursal.latitud, longitude: sucursal.longitud }}
              title={sucursal.nombre_negocio}
              description={`${sucursal.nombre_sucursal} — ${sucursal.direccion}`}
            />
          ))}
        </MapView>

        {/* Botón Negocios Lealtad */}
        <View style={styles.topButtonContainer}>
          <TouchableOpacity
            style={styles.topButton}
            onPress={() => setDropdownVisible(!dropdownVisible)}
            activeOpacity={0.8}
          >
            <Ionicons name="heart" size={18} color="#ffffff" />
            <Text style={styles.topButtonText}>Negocios lealtad</Text>
            <Ionicons name={dropdownVisible ? 'chevron-up' : 'chevron-down'} size={16} color="#ffffff" />
          </TouchableOpacity>

          {dropdownVisible && (
            <View style={styles.dropdown}>
              {negociosAfiliados.length === 0 ? (
                <Text style={styles.dropdownEmpty}>No estás afiliado a ningún negocio</Text>
              ) : (
                negociosAfiliados.map(negocio => (
                  <TouchableOpacity
                    key={negocio.id}
                    style={styles.dropdownItem}
                    onPress={() => centrarEnNegocio(negocio.id)}
                  >
                    <Ionicons name="storefront" size={16} color="#0ea5e9" />
                    <Text style={styles.dropdownItemText}>{negocio.nombre}</Text>
                  </TouchableOpacity>
                ))
              )}
            </View>
          )}
        </View>
      </View>
    </FondoManager>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  loaderText: { fontSize: 14, color: '#64748b' },
  errorText: { fontSize: 16, fontWeight: '700', color: '#ef4444' },
  errorSubtext: { fontSize: 13, color: '#64748b', marginTop: 4 },
  topButtonContainer: { position: 'absolute', top: 60, left: 16, right: 16, zIndex: 10 },
  topButton: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#2563eb', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, gap: 8, justifyContent: 'center', elevation: 4, shadowColor: '#2563eb', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 4 },
  topButtonText: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
  dropdown: { backgroundColor: '#ffffff', borderRadius: 12, marginTop: 8, padding: 8, elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4 },
  dropdownEmpty: { textAlign: 'center', color: '#94a3b8', fontStyle: 'italic', paddingVertical: 10 },
  dropdownItem: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 8, borderBottomWidth: 0.5, borderBottomColor: '#f1f5f9' },
  dropdownItemText: { fontSize: 14, fontWeight: '600', color: '#1e293b' },
});
```

### 6.4 Agregar plugin de expo-location en `app.json`

```json
"plugins": [
  "expo-router",
  [
    "expo-location",
    {
      "locationAlwaysAndWhenInUsePermission": "Circle necesita tu ubicación para mostrar negocios cercanos en el mapa."
    }
  ]
]
```

### Validación CP6

- Abrir tab Mapa → solicitar permisos de ubicación
- Ver mapa centrado en ubicación del usuario
- Ver marcadores de todas las sucursales
- Clic en marcador → muestra nombre del negocio y sucursal
- Botón "Negocios lealtad" → dropdown con negocios afiliados
- Seleccionar negocio → mapa se centra en la sucursal del negocio

---

## CHECKPOINT 7 (Configuración) — Testing en Dispositivo Físico

**Modelo:** No aplica (configuración manual)

### 7.1 Requisitos previos

1. **Expo Go** instalado en el celular (iOS o Android)
2. **Celular y computadora en la misma red WiFi**
3. **Backend accesible desde el celular**

### 7.2 Configurar URL del backend para dispositivo físico

El `apiClient.ts` probablemente usa `localhost` o `127.0.0.1`. Esto no funciona en el celular.

**Solución:** Usar la IP local de la computadora.

En `frontend/api/apiClient.ts`, cambiar la URL base:
```typescript
// ANTES:
const API_BASE_URL = 'http://localhost:8000/api';

// DESPUÉS (usar IP local):
const API_BASE_URL = 'http://192.168.1.XXX:8000/api';
```

**O mejor:** Usar variable de entorno:
```typescript
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000/api';
```

Y crear `frontend/.env`:
```
EXPO_PUBLIC_API_URL=http://192.168.1.XXX:8000/api
```

### 7.3 Encontrar la IP local

```bash
# Windows:
ipconfig
# Buscar "Dirección IPv4" en la interfaz WiFi

# macOS/Linux:
ifconfig | grep inet
```

### 7.4 Ejecutar en dispositivo físico

```bash
cd frontend
npx expo start
```

Esto mostrará un código QR. Escanear con:
- **iOS:** App de Cámara → abre Expo Go
- **Android:** Expo Go → "Scan QR code"

### 7.5 Verificar que el backend sea accesible

Desde el celular, abrir el navegador y visitar:
```
http://192.168.1.XXX:8000/
```

Si no carga, verificar:
- Firewall de Windows: permitir conexiones entrantes al puerto 8000
- Misma red WiFi en ambos dispositivos

### 7.6 Configurar firewall de Windows

```powershell
# Permitir conexiones al puerto 8000
New-NetFirewallRule -DisplayName "Circle Backend" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow
```

### Validación CP7

- `npx expo start` → aparece QR
- Escanear QR con celular → app carga en Expo Go
- Login funciona desde el celular
- Backend responde correctamente
- Mapa muestra ubicación real del dispositivo

---

## Orden de Ejecución

```
CP1 (BE: coordenadas en sucursales) → CP2 (BE: endpoints mapa y carteras)
    ↓ Backend completo ↓
CP3 (FE: barra inferior persistente) → CP4 (FE: tab Carteras) → CP5 (FE: configConsumidor) → CP6 (FE: mapa)
    ↓ Frontend completo ↓
CP7 (Configuración: testing en dispositivo físico)
```

CP1→CP2 en secuencia (backend).
CP3→CP4→CP5→CP6 en secuencia (frontend, CP3 es prerrequisito para los demás).
CP7 es configuración manual, se puede hacer en cualquier momento.

---

## Archivos Totales

| # | Archivo | Tipo | Modelo | CP |
|---|---------|------|--------|-----|
| 1 | `arquitectura_db.dbml` | Modificar | Qwen 3.7 Plus | 1 |
| 2 | `backend/negocios/models.py` | Modificar | Qwen 3.7 Plus | 1 |
| 3 | `backend/datosprueba_BD.py` | Modificar | Qwen 3.7 Plus | 1 |
| 4 | `backend/consumidor/schemas.py` | Modificar | Qwen 3.7 Plus | 2 |
| 5 | `backend/consumidor/service.py` | Modificar | Qwen 3.7 Plus | 2 |
| 6 | `backend/consumidor/router.py` | Modificar | Qwen 3.7 Plus | 2 |
| 7 | `frontend/app/_layout.tsx` | Modificar | MiniMax M3 | 3 |
| 8 | `frontend/app/(tabs)/_layout.tsx` | Modificar | MiniMax M3 | 3, 4 |
| 9 | `frontend/app/(tabs)/home/index.tsx` | **NUEVO** (renombrar) | MiniMax M3 | 3 |
| 10 | `frontend/app/(tabs)/home/_layout.tsx` | **NUEVO** | MiniMax M3 | 3 |
| 11 | `frontend/app/(tabs)/home/detalleFeed.tsx` | Mover | MiniMax M3 | 3 |
| 12 | `frontend/app/(tabs)/home/buscarNegocios.tsx` | Mover | MiniMax M3 | 3 |
| 13 | `frontend/app/(tabs)/home/detalleNegocio.tsx` | Mover | MiniMax M3 | 3 |
| 14 | `frontend/app/(tabs)/carteras.tsx` | **NUEVO** | MiniMax M3 | 4 |
| 15 | `frontend/components/Config/configConsumidor.tsx` | **NUEVO** | MiniMax M3 | 5 |
| 16 | `frontend/app/(tabs)/config.tsx` | Modificar | MiniMax M3 | 5 |
| 17 | `frontend/app/(tabs)/mapa.tsx` | Modificar | MiniMax M3 | 6 |
| 18 | `frontend/features/consumidor/consumidorService.ts` | Modificar | MiniMax M3 | 4, 6 |
| 19 | `frontend/app.json` | Modificar | MiniMax M3 | 6 |
| 20 | `frontend/api/apiClient.ts` | Modificar | MiniMax M3 | 7 |

**Total:** 20 archivos (6 backend + 14 frontend)

---

## Edge Cases

1. **Permisos de ubicación denegados:** Mostrar mensaje de error con opción de abrir ajustes
2. **Sin carteras:** Empty state en tab Carteras y en configConsumidor
3. **Sucursales sin coordenadas:** No mostrar en el mapa (filtrar en backend)
4. **Eliminar última afiliación:** Actualizar UI inmediatamente, mostrar empty state
5. **Mapa sin ubicación:** Centrar en CDMX por defecto (coordenadas hardcoded)
6. **Backend inaccesible desde celular:** Verificar firewall y red WiFi
7. **Carteras con 0 puntos y 0 sellos:** Mostrar "Sin puntos ni sellos aún"
8. **Negocio con múltiples sucursales en mapa:** Centrar en la primera sucursal al seleccionar desde dropdown

---

## Prompt para Backend (Qwen 3.7 Plus)

```
# EJECUCIÓN: Mejoras Consumidor v2 — Backend

Lee y ejecuta los checkpoints de BACKEND del plan:
`.opencode/plans/2026-07-20-mejoras-consumidor-v2.md`

Ejecuta en orden:
- Checkpoint 1 (coordenadas en sucursales — dbml + models + seed)
- Checkpoint 2 (endpoints de mapa, carteras y eliminar afiliación)

IMPORTANTE:
- El CP1 modifica arquitectura_db.dbml y models.py. Después ejecuta: python EjecucionCircle.py (Opción 1 + Opción 2)
- El CP2 agrega endpoints al dominio consumidor existente (backend/consumidor/)
- Las coordenadas del seed deben ser decimales con 6 dígitos de precisión
- El endpoint DELETE /carteras/{id} debe validar que la cartera pertenezca al usuario autenticado

Lee `AGENTS.md` para reglas. Lee cada archivo antes de modificarlo. Valida cada checkpoint antes de avanzar.
```

---

## Prompt para Frontend (MiniMax M3)

```
# EJECUCIÓN: Mejoras Consumidor v2 — Frontend

Lee y ejecuta los checkpoints de FRONTEND del plan:
`.opencode/plans/2026-07-20-mejoras-consumidor-v2.md`

Ejecuta en orden:
- Checkpoint 3 (barra inferior persistente — reestructurar carpetas)
- Checkpoint 4 (tab Carteras — nueva pantalla)
- Checkpoint 5 (configConsumidor — nuevo componente)
- Checkpoint 6 (mapa con geolocalización)

IMPORTANTE:
- El CP3 es CRÍTICO: reestructura las carpetas de (screens)/consumidor/ a (tabs)/home/
  - Mover archivos, NO copiarlos
  - Actualizar TODAS las rutas de navegación en el código
  - Crear _layout.tsx dentro de (tabs)/home/ para el Stack interno
- El CP6 requiere instalar dependencias: npx expo install expo-location react-native-maps
- Agregar plugin de expo-location en app.json
- Usa `FondoManager` con `tipoFondo="pattern-light"` para todos los componentes
- Usa íconos de `frontend/ui/Icons.tsx` (Ionicons)
- El componente `DropdownButton` ya existe en `frontend/ui/DropdownButton/`

Lee `AGENTS.md` para reglas. Lee cada archivo antes de modificarlo. Valida cada checkpoint antes de avanzar.
```
