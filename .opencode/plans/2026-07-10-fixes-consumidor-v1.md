# Plan: Correcciones y Mejoras en Vistas del Consumidor

**Fecha:** 10 de julio de 2026  
**Estado:** Planificación  
**Modelos:** Backend → Qwen 3.7 Plus | Frontend → MiniMax M3  
**Alcance:** Correcciones de UI, sistema de likes/dislikes, mejoras en feed, integración QR

---

## Objetivo

Corregir detalles de visualización en las vistas del consumidor, implementar sistema de likes/dislikes para publicaciones, mejorar el sistema de filtros del feed, y preparar la integración del flujo QR para el POS.

---

## CHECKPOINT 1 (Backend) — Sistema de Likes/Dislikes en Publicaciones

**Modelo:** Qwen 3.7 Plus  
**Archivos:**
- `arquitectura_db.dbml` (modificar)
- `backend/lealtad/models.py` (modificar)
- `backend/lealtad/schemas.py` (modificar)
- `backend/lealtad/service.py` (modificar)
- `backend/lealtad/router.py` (modificar)

### 1.1 Modificar `arquitectura_db.dbml`

Agregar a la tabla `Publicaciones`:
```dbml
Table Publicaciones {
  // ... campos existentes ...
  likes int [default: 0, note: "Conteo de likes"]
  dislikes int [default: 0, note: "Conteo de dislikes"]
}
```

Crear nueva tabla intermedia:
```dbml
Table Publicaciones_Reacciones {
  id int [pk, increment]
  id_publicacion int [not null, ref: > Publicaciones.id]
  id_usuario int [not null, ref: > Usuarios.id]
  tipo_reaccion varchar [not null, note: "'like' o 'dislike'"]
  fecha_reaccion timestamp [not null]
  
  Indexes {
    (id_publicacion, id_usuario) [unique, name: 'idx_reaccion_unica']
  }
}
```

### 1.2 Modificar `backend/lealtad/models.py`

Agregar campos a `Publicacion`:
```python
class Publicacion(Base):
    # ... campos existentes ...
    likes = Column(Integer, default=0, nullable=False)
    dislikes = Column(Integer, default=0, nullable=False)
```

Crear nuevo modelo:
```python
class PublicacionReaccion(Base):
    __tablename__ = "publicaciones_reacciones"
    
    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    id_publicacion = Column(Integer, ForeignKey("publicaciones.id"), nullable=False)
    id_usuario = Column(Integer, ForeignKey("usuarios.id"), nullable=False)
    tipo_reaccion = Column(String, nullable=False)  # 'like' o 'dislike'
    fecha_reaccion = Column(DateTime, default=datetime.utcnow, nullable=False)
    
    __table_args__ = (
        UniqueConstraint('id_publicacion', 'id_usuario', name='idx_reaccion_unica'),
    )
    
    publicacion = relationship("Publicacion", back_populates="reacciones")
```

Agregar relationship a `Publicacion`:
```python
reacciones = relationship("PublicacionReaccion", back_populates="publicacion", cascade="all, delete-orphan")
```

### 1.3 Modificar `backend/lealtad/schemas.py`

Agregar schemas:
```python
class ReaccionRequest(BaseModel):
    tipo_reaccion: str  # 'like' o 'dislike'

class ReaccionResponse(BaseModel):
    likes: int
    dislikes: int
    reaccion_usuario: Optional[str] = None  # 'like', 'dislike', o None
```

Modificar `FeedItemConsumidor`:
```python
class FeedItemConsumidor(BaseModel):
    # ... campos existentes ...
    likes: Optional[int] = None
    dislikes: Optional[int] = None
    reaccion_usuario: Optional[str] = None  # Para publicaciones
```

### 1.4 Modificar `backend/lealtad/service.py`

Crear función:
```python
def reaccionar_publicacion(db: Session, id_publicacion: int, id_usuario: int, tipo_reaccion: str):
    """Registra o actualiza la reacción de un usuario a una publicación."""
    if tipo_reaccion not in ['like', 'dislike']:
        raise ValueError("Tipo de reacción inválido")
    
    publicacion = db.query(Publicacion).filter(Publicacion.id == id_publicacion).first()
    if not publicacion:
        raise ValueError("Publicación no encontrada")
    
    # Buscar reacción existente
    reaccion_existente = db.query(PublicacionReaccion).filter(
        PublicacionReaccion.id_publicacion == id_publicacion,
        PublicacionReaccion.id_usuario == id_usuario
    ).first()
    
    if reaccion_existente:
        # Si es la misma reacción, eliminarla (toggle)
        if reaccion_existente.tipo_reaccion == tipo_reaccion:
            if tipo_reaccion == 'like':
                publicacion.likes = max(0, publicacion.likes - 1)
            else:
                publicacion.dislikes = max(0, publicacion.dislikes - 1)
            db.delete(reaccion_existente)
            db.commit()
            return {
                "likes": publicacion.likes,
                "dislikes": publicacion.dislikes,
                "reaccion_usuario": None
            }
        else:
            # Cambiar de reacción
            if reaccion_existente.tipo_reaccion == 'like':
                publicacion.likes = max(0, publicacion.likes - 1)
                publicacion.dislikes += 1
            else:
                publicacion.dislikes = max(0, publicacion.dislikes - 1)
                publicacion.likes += 1
            reaccion_existente.tipo_reaccion = tipo_reaccion
            db.commit()
            return {
                "likes": publicacion.likes,
                "dislikes": publicacion.dislikes,
                "reaccion_usuario": tipo_reaccion
            }
    else:
        # Nueva reacción
        nueva_reaccion = PublicacionReaccion(
            id_publicacion=id_publicacion,
            id_usuario=id_usuario,
            tipo_reaccion=tipo_reaccion
        )
        if tipo_reaccion == 'like':
            publicacion.likes += 1
        else:
            publicacion.dislikes += 1
        db.add(nueva_reaccion)
        db.commit()
        return {
            "likes": publicacion.likes,
            "dislikes": publicacion.dislikes,
            "reaccion_usuario": tipo_reaccion
        }
```

### 1.5 Modificar `backend/lealtad/router.py`

Agregar endpoint:
```python
@router.post("/publicaciones/{id_publicacion}/reaccionar")
def reaccionar(
    id_publicacion: int,
    request: schemas.ReaccionRequest,
    db: Session = Depends(get_db),
    usuario_id: int = Depends(obtener_id_desde_token)
):
    """Registra o actualiza la reacción del usuario a una publicación."""
    try:
        result = service.reaccionar_publicacion(
            db, id_publicacion, usuario_id, request.tipo_reaccion
        )
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
```

### Validación CP1

```bash
# Reset BD + Seed
python EjecucionCircle.py  # Opción 1 + Opción 2

# Probar endpoint de reacción
POST /api/lealtad/publicaciones/1/reaccionar
Body: { "tipo_reaccion": "like" }
# Debe retornar: { "likes": 1, "dislikes": 0, "reaccion_usuario": "like" }

# Probar toggle
POST /api/lealtad/publicaciones/1/reaccionar
Body: { "tipo_reaccion": "like" }
# Debe retornar: { "likes": 0, "dislikes": 0, "reaccion_usuario": null }
```

---

## CHECKPOINT 2 (Backend) — Mejoras en Feed del Consumidor

**Modelo:** Qwen 3.7 Plus  
**Archivos:**
- `backend/consumidor/service.py` (modificar)
- `backend/consumidor/schemas.py` (modificar)

### 2.1 Modificar `backend/consumidor/schemas.py`

Agregar campo a `FeedItemConsumidor`:
```python
class FeedItemConsumidor(BaseModel):
    # ... campos existentes ...
    nombre_sucursal: Optional[str] = None  # NUEVO
    likes: Optional[int] = None  # NUEVO
    dislikes: Optional[int] = None  # NUEVO
    reaccion_usuario: Optional[str] = None  # NUEVO
```

### 2.2 Modificar `backend/consumidor/service.py`

En `obtener_feed_consumidor`, modificar la serialización de ofertas:
```python
for of in ofertas_filtradas:
    sucursal = db.query(Sucursal).filter(Sucursal.id == of.id_sucursales).first()
    negocio = db.query(Negocio).filter(Negocio.id == sucursal.id_negocio).first()
    
    fecha_display = of.fecha_inicio.strftime("%d %b %Y") if of.fecha_inicio else "Sin fecha"
    
    feed_items.append(schemas.FeedItemConsumidor(
        # ... campos existentes ...
        nombre_sucursal=sucursal.nombre,  # NUEVO
    ))
```

Modificar la serialización de publicaciones:
```python
for pub in publicaciones:
    negocio = db.query(Negocio).filter(Negocio.id == pub.id_negocio).first()
    
    # Obtener reacción del usuario
    from backend.lealtad.models import PublicacionReaccion
    reaccion = db.query(PublicacionReaccion).filter(
        PublicacionReaccion.id_publicacion == pub.id,
        PublicacionReaccion.id_usuario == usuario_id
    ).first()
    
    feed_items.append(schemas.FeedItemConsumidor(
        # ... campos existentes ...
        nombre_sucursal=None,  # Las publicaciones no tienen sucursal específica
        likes=pub.likes,
        dislikes=pub.dislikes,
        reaccion_usuario=reaccion.tipo_reaccion if reaccion else None,
    ))
```

### Validación CP2

```bash
# Login como consumidor
GET /api/consumidor/feed
# Verificar que las ofertas incluyen nombre_sucursal
# Verificar que las publicaciones incluyen likes, dislikes, reaccion_usuario
```

---

## CHECKPOINT 3 (Backend) — Validación de Ofertas VIP

**Modelo:** Qwen 3.7 Plus  
**Archivos:**
- `backend/lealtad/service.py` (verificar)

### 3.1 Verificar lógica existente

El código actual en `crear_oferta_negocio` ya valida y llena `Ofertas_Whitelist`:
```python
if not oferta.es_publica and oferta.whitelist_ids:
    for id_usuario in oferta.whitelist_ids:
        whitelist_entry = OfertaWhitelist(
            id_oferta=nueva_oferta.id,
            id_usuario_consumidor=id_usuario
        )
        db.add(whitelist_entry)
```

**Acción:** Verificar que el frontend envíe `whitelist_ids` al crear ofertas VIP. No se requieren cambios en backend.

### Validación CP3

```bash
# Crear oferta VIP desde frontend
POST /api/lealtad/negocios/1/ofertas
Body: { "es_publica": false, "whitelist_ids": [1, 2, 3], ... }

# Verificar en BD
SELECT * FROM ofertas_whitelist WHERE id_oferta = <nueva_oferta_id>;
# Debe tener 3 registros
```

---

## CHECKPOINT 4 (Backend) — Endpoint para Validar QR

**Modelo:** Qwen 3.7 Plus  
**Archivos:**
- `backend/lealtad/schemas.py` (modificar)
- `backend/lealtad/service.py` (modificar)
- `backend/lealtad/router.py` (modificar)

### 4.1 Modificar `backend/lealtad/schemas.py`

Agregar schemas:
```python
class ValidarQRRequest(BaseModel):
    token_qr: str

class ValidarQRResponse(BaseModel):
    id_oferta: int
    titulo: str
    descripcion: Optional[str] = None
    costo_en_puntos: Optional[float] = None
    premio_en_puntos: Optional[float] = None
    premio_en_sellos: Optional[int] = None
    reglas: List[dict]  # Reglas con descuentos
```

### 4.2 Modificar `backend/lealtad/service.py`

Crear función:
```python
def validar_qr_logic(db: Session, token_qr: str):
    """Valida el token QR y retorna información de la oferta para el POS."""
    from backend.lealtad.config import QR_SECRET_KEY, ALGORITHM
    from jose import jwt, JWTError
    
    try:
        payload = jwt.decode(token_qr, QR_SECRET_KEY, algorithms=[ALGORITHM])
        id_oferta = payload.get("id_oferta")
        id_usuario = payload.get("id_usuario_consumidor")
    except JWTError:
        raise ValueError("Token QR inválido o expirado")
    
    oferta = db.query(Oferta).filter(Oferta.id == id_oferta).first()
    if not oferta:
        raise ValueError("Oferta no encontrada")
    
    # Obtener reglas con descuentos
    reglas_data = []
    for regla in oferta.reglas:
        regla_info = {
            "tipo_regla": regla.tipo_regla,
            "servicios": []
        }
        for servicio in regla.servicios:
            servicio_disponible = db.query(ServicioDisponible).filter(
                ServicioDisponible.id == servicio.id_servicio_disponible
            ).first()
            servicio_producto = db.query(ServicioProducto).filter(
                ServicioProducto.id == servicio_disponible.id_servicio_producto
            ).first()
            
            regla_info["servicios"].append({
                "id_servicio_disponible": servicio.id_servicio_disponible,
                "nombre_producto": servicio_producto.nombre,
                "cantidad": servicio.cantidad,
                "porcentaje_descuento": float(servicio.porcentaje_descuento) if servicio.porcentaje_descuento else None,
                "monto_descuento": float(servicio.monto_descuento) if servicio.monto_descuento else None,
            })
        reglas_data.append(regla_info)
    
    return {
        "id_oferta": oferta.id,
        "titulo": oferta.titulo,
        "descripcion": oferta.descripcion,
        "costo_en_puntos": float(oferta.costo_en_puntos) if oferta.costo_en_puntos else None,
        "premio_en_puntos": float(oferta.premio_en_puntos) if oferta.premio_en_puntos else None,
        "premio_en_sellos": oferta.premio_en_sellos,
        "reglas": reglas_data
    }
```

### 4.3 Modificar `backend/lealtad/router.py`

Agregar endpoint:
```python
@router.post("/ofertas/validar-qr")
def validar_qr(
    request: schemas.ValidarQRRequest,
    db: Session = Depends(get_db),
    empleado_id: int = Depends(obtener_id_desde_token)
):
    """Valida el QR y retorna información de la oferta para el POS."""
    try:
        return service.validar_qr_logic(db, request.token_qr)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
```

### Validación CP4

```bash
# Generar token QR
GET /api/lealtad/ofertas/1/generar-token-qr
# Copiar token_qr

# Validar QR
POST /api/lealtad/ofertas/validar-qr
Body: { "token_qr": "<token_copiado>" }
# Debe retornar info de la oferta con reglas y descuentos
```

---

## CHECKPOINT 5 (Frontend) — Filtros en Feed

**Modelo:** MiniMax M3  
**Archivos:**
- `frontend/components/Consumidor/homeConsumidor.tsx` (modificar)

### 5.1 Crear componente de filtro

Agregar estado y lógica de filtros:
```typescript
const [filtroTipo, setFiltroTipo] = useState<'todo' | 'ofertas' | 'publicaciones'>('todo');
const [filtroNegocio, setFiltroNegocio] = useState<number | null>(null); // null = todos

// Obtener lista de negocios únicos del feed
const negociosUnicos = Array.from(
  new Map(feedItems.map(item => [item.id_negocio, item.nombre_negocio])).entries()
).map(([id, nombre]) => ({ id, nombre }));

// Filtrar items
const itemsFiltrados = feedItems.filter(item => {
  const coincideTipo = filtroTipo === 'todo' || 
    (filtroTipo === 'ofertas' && item.type === 'oferta') ||
    (filtroTipo === 'publicaciones' && item.type === 'publicacion');
  
  const coincideNegocio = filtroNegocio === null || item.id_negocio === filtroNegocio;
  
  return coincideTipo && coincideNegocio;
});
```

### 5.2 Renderizar filtros

```typescript
<View style={styles.filtrosContainer}>
  {/* Grupo 1: Tipo */}
  <View style={styles.filtroGrupo}>
    <TouchableOpacity
      style={[styles.filtroOpcion, filtroTipo === 'todo' && styles.filtroActivo]}
      onPress={() => setFiltroTipo('todo')}
    >
      <Text style={[styles.filtroTexto, filtroTipo === 'todo' && styles.filtroTextoActivo]}>
        Todo
      </Text>
    </TouchableOpacity>
    <TouchableOpacity
      style={[styles.filtroOpcion, filtroTipo === 'ofertas' && styles.filtroActivo]}
      onPress={() => setFiltroTipo('ofertas')}
    >
      <Text style={[styles.filtroTexto, filtroTipo === 'ofertas' && styles.filtroTextoActivo]}>
        Ofertas
      </Text>
    </TouchableOpacity>
    <TouchableOpacity
      style={[styles.filtroOpcion, filtroTipo === 'publicaciones' && styles.filtroActivo]}
      onPress={() => setFiltroTipo('publicaciones')}
    >
      <Text style={[styles.filtroTexto, filtroTipo === 'publicaciones' && styles.filtroTextoActivo]}>
        Publicaciones
      </Text>
    </TouchableOpacity>
  </View>
  
  {/* Grupo 2: Negocio */}
  <View style={styles.filtroGrupo}>
    <TouchableOpacity
      style={[styles.filtroOpcion, filtroNegocio === null && styles.filtroActivo]}
      onPress={() => setFiltroNegocio(null)}
    >
      <Text style={[styles.filtroTexto, filtroNegocio === null && styles.filtroTextoActivo]}>
        Todo
      </Text>
    </TouchableOpacity>
    {negociosUnicos.map(negocio => (
      <TouchableOpacity
        key={negocio.id}
        style={[styles.filtroOpcion, filtroNegocio === negocio.id && styles.filtroActivo]}
        onPress={() => setFiltroNegocio(negocio.id)}
      >
        <Text style={[styles.filtroTexto, filtroNegocio === negocio.id && styles.filtroTextoActivo]}>
          {negocio.nombre}
        </Text>
      </TouchableOpacity>
    ))}
  </View>
</View>
```

### 5.3 Estilos

```typescript
filtrosContainer: { marginBottom: 16 },
filtroGrupo: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8, borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, padding: 8 },
filtroOpcion: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#f8fafc' },
filtroActivo: { backgroundColor: '#2563eb' },
filtroTexto: { fontSize: 13, fontWeight: '600', color: '#64748b' },
filtroTextoActivo: { color: '#ffffff' },
```

### Validación CP5

- Abrir feed → ver dos grupos de filtros con marcos del mismo color
- Seleccionar "Ofertas" → solo se muestran ofertas
- Seleccionar "Publicaciones" → solo se muestran publicaciones
- Seleccionar un negocio específico → solo se muestran items de ese negocio
- Combinar filtros → funciona correctamente

---

## CHECKPOINT 6 (Frontend) — Correcciones en Cards y Detalle

**Modelo:** MiniMax M3  
**Archivos:**
- `frontend/components/Consumidor/homeConsumidor.tsx` (modificar)
- `frontend/app/(screens)/consumidor/detalleFeed.tsx` (modificar)

### 6.1 Modificar `homeConsumidor.tsx`

**Cambiar texto "Gratis" en cards (línea 68):**
```typescript
// ANTES:
<Text style={styles.gratis}>Gratis</Text>

// DESPUÉS:
<Text style={styles.gratis}>No se puede comprar con puntos</Text>
```

**Mostrar sucursal en cards (línea 43):**
```typescript
// ANTES:
<Text style={styles.negocioNombre}>{item.nombre_negocio}</Text>

// DESPUÉS:
<Text style={styles.negocioNombre}>
  {item.nombre_negocio}
  {item.nombre_sucursal ? ` - ${item.nombre_sucursal}` : ''}
</Text>
```

### 6.2 Modificar `detalleFeed.tsx`

**Cambiar texto "Costo: Gratis" (línea 147):**
```typescript
// ANTES:
<Text style={styles.infoValue}>
  {item.costo_en_puntos ? `${item.costo_en_puntos} puntos` : 'Gratis'}
</Text>

// DESPUÉS:
<Text style={styles.infoValue}>
  {item.costo_en_puntos ? `${item.costo_en_puntos} puntos` : 'No se puede comprar con puntos'}
</Text>
```

**Mostrar ambas fechas en vigencia (líneas 133-136):**
```typescript
// ANTES:
<Text style={styles.infoValue}>
  {item.limite_existencias ? 'Limitado a existencias' :
    (item.fecha_inicio ? new Date(item.fecha_inicio).toLocaleDateString('es-ES') : 'Sin fecha')}
</Text>

// DESPUÉS:
<Text style={styles.infoValue}>
  {item.limite_existencias ? 'Limitado a existencias' :
    item.fecha_inicio && item.fecha_fin ?
      `${new Date(item.fecha_inicio).toLocaleDateString('es-ES')} - ${new Date(item.fecha_fin).toLocaleDateString('es-ES')}` :
      (item.fecha_inicio ? new Date(item.fecha_inicio).toLocaleDateString('es-ES') : 'Sin fecha')}
</Text>
```

**Fondo blanco en descripción de publicaciones (línea 127):**
```typescript
// ANTES:
<Text style={styles.descripcion}>{item.descripcion}</Text>

// DESPUÉS:
<View style={styles.descripcionContainer}>
  <Text style={styles.descripcion}>{item.descripcion}</Text>
</View>
```

Agregar estilo:
```typescript
descripcionContainer: { backgroundColor: '#ffffff', borderRadius: 12, padding: 16, marginBottom: 16 },
```

### Validación CP6

- Ver cards del feed → texto "No se puede comprar con puntos" en lugar de "Gratis"
- Ver cards → mostrar "Negocio - Sucursal"
- Abrir detalle de oferta → ver ambas fechas en vigencia
- Abrir detalle de oferta → ver "Costo en puntos: No se puede comprar con puntos"
- Abrir detalle de publicación → descripción con fondo blanco

---

## CHECKPOINT 7 (Frontend) — Likes/Dislikes en Publicaciones

**Modelo:** MiniMax M3  
**Archivos:**
- `frontend/app/(screens)/consumidor/detalleFeed.tsx` (modificar)
- `frontend/features/consumidor/consumidorService.ts` (modificar)

### 7.1 Modificar `consumidorService.ts`

Agregar método:
```typescript
reaccionarPublicacion: async (idPublicacion: number, tipoReaccion: 'like' | 'dislike') => {
  try {
    const response = await apiClient.post(`/lealtad/publicaciones/${idPublicacion}/reaccionar`, {
      tipo_reaccion: tipoReaccion
    });
    return response.data;
  } catch (error: any) {
    throw new Error(error.response?.data?.detail || 'Error al reaccionar.');
  }
},
```

### 7.2 Modificar `detalleFeed.tsx`

**Eliminar sección de comentarios (líneas 162-200)** y reemplazar con likes/dislikes:

```typescript
{!esOferta && (
  <View style={styles.reaccionesSection}>
    <Text style={styles.sectionTitle}>Reacciones</Text>
    <View style={styles.reaccionesRow}>
      <TouchableOpacity
        style={[styles.reaccionButton, item.reaccion_usuario === 'like' && styles.reaccionActiva]}
        onPress={() => handleReaccion('like')}
      >
        <Ionicons name="thumbs-up" size={20} color={item.reaccion_usuario === 'like' ? '#2563eb' : '#64748b'} />
        <Text style={[styles.reaccionCount, item.reaccion_usuario === 'like' && styles.reaccionCountActivo]}>
          {item.likes || 0}
        </Text>
      </TouchableOpacity>
      
      <TouchableOpacity
        style={[styles.reaccionButton, item.reaccion_usuario === 'dislike' && styles.reaccionActiva]}
        onPress={() => handleReaccion('dislike')}
      >
        <Ionicons name="thumbs-down" size={20} color={item.reaccion_usuario === 'dislike' ? '#ef4444' : '#64748b'} />
        <Text style={[styles.reaccionCount, item.reaccion_usuario === 'dislike' && styles.reaccionCountActivo]}>
          {item.dislikes || 0}
        </Text>
      </TouchableOpacity>
    </View>
  </View>
)}
```

Agregar handler:
```typescript
const handleReaccion = async (tipo: 'like' | 'dislike') => {
  if (!item || item.type !== 'publicacion') return;
  try {
    const result = await consumidorService.reaccionarPublicacion(item.id_real, tipo);
    setItem({
      ...item,
      likes: result.likes,
      dislikes: result.dislikes,
      reaccion_usuario: result.reaccion_usuario
    });
  } catch (error: any) {
    Alert.alert('Error', error.message || 'No se pudo registrar la reacción.');
  }
};
```

Agregar estilos:
```typescript
reaccionesSection: { marginTop: 24 },
reaccionesRow: { flexDirection: 'row', gap: 16 },
reaccionButton: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#f8fafc', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0' },
reaccionActiva: { backgroundColor: '#eff6ff', borderColor: '#2563eb' },
reaccionCount: { fontSize: 14, fontWeight: '700', color: '#64748b' },
reaccionCountActivo: { color: '#2563eb' },
```

### Validación CP7

- Abrir publicación → ver botones de like/dislike con conteo
- Dar like → conteo aumenta en tiempo real, botón se activa
- Dar like de nuevo → toggle, conteo disminuye
- Dar dislike después de like → cambia de reacción
- No se muestran comentarios de otros usuarios

---

## CHECKPOINT 8 (Frontend) — Barra Inferior en Todas las Screens

**Modelo:** MiniMax M3  
**Archivos:**
- `frontend/app/(screens)/consumidor/detalleFeed.tsx` (verificar)
- `frontend/app/(screens)/consumidor/buscarNegocios.tsx` (verificar)
- `frontend/app/(screens)/consumidor/detalleNegocio.tsx` (verificar)

### 8.1 Verificar configuración de tabs

Las screens en `(screens)/consumidor/` están fuera del layout de tabs, por lo que no muestran la barra inferior automáticamente.

**Solución:** Estas screens son modales/navegación stack, no tabs. La barra inferior solo debe aparecer en las tabs principales (home, mapa, perfil, config).

**Acción:** No se requieren cambios. El comportamiento actual es correcto según la arquitectura de Expo Router.

### Validación CP8

- Navegar a detalleFeed → NO debe mostrar barra inferior (es una screen de navegación stack)
- Volver al home → SÍ debe mostrar barra inferior

---

## CHECKPOINT 9 (Frontend) — Botón QR en Detalle de Oferta

**Modelo:** MiniMax M3  
**Archivos:**
- `frontend/app/(screens)/consumidor/detalleFeed.tsx` (modificar)

### 9.1 Agregar botón QR

Después de la sección de información de oferta (línea 159), agregar:
```typescript
{esOferta && (
  <TouchableOpacity
    style={styles.qrButton}
    onPress={() => setMostrarQR(true)}
  >
    <Ionicons name="qr-code" size={20} color="#ffffff" />
    <Text style={styles.qrButtonText}>Mostrar QR para canjear</Text>
  </TouchableOpacity>
)}
```

Agregar modal de QR (al final del componente, antes del cierre de `FondoManager`):
```typescript
<Modal visible={mostrarQR} transparent animationType="slide" onRequestClose={() => setMostrarQR(false)}>
  <View style={styles.qrModalBackdrop}>
    <View style={styles.qrModalContent}>
      <TouchableOpacity style={styles.qrCloseButton} onPress={() => setMostrarQR(false)}>
        <Ionicons name="close" size={24} color="#64748b" />
      </TouchableOpacity>
      <MostrarQR idOferta={item.id_real} onClose={() => setMostrarQR(false)} />
    </View>
  </View>
</Modal>
```

Importar componentes:
```typescript
import { Modal } from 'react-native';
import MostrarQR from '../../../components/Lealtad/MostrarQR';
```

Agregar estilos:
```typescript
qrButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#2563eb', borderRadius: 12, paddingVertical: 14, marginTop: 16 },
qrButtonText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
qrModalBackdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)', justifyContent: 'flex-end' },
qrModalContent: { backgroundColor: '#ffffff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 40 },
qrCloseButton: { alignSelf: 'flex-end', padding: 8 },
```

### Validación CP9

- Abrir detalle de oferta → ver botón "Mostrar QR para canjear"
- Hacer clic en botón → abre modal con QR
- Cerrar modal → funciona correctamente

---

## Orden de Ejecución

```
CP1 (BE: likes/dislikes) → CP2 (BE: mejoras feed) → CP3 (BE: validar VIP) → CP4 (BE: endpoint validar QR)
    ↓ Backend completo ↓
CP5 (FE: filtros) → CP6 (FE: correcciones cards/detalle) → CP7 (FE: likes/dislikes UI) → CP8 (FE: verificar barra) → CP9 (FE: botón QR)
```

CP1→CP2→CP3→CP4 en secuencia (backend).
CP5→CP6→CP7→CP8→CP9 en secuencia (frontend).
CP8 es solo verificación, no requiere cambios.

---

## Archivos Totales

| # | Archivo | Tipo | Modelo | CP |
|---|---------|------|--------|-----|
| 1 | `arquitectura_db.dbml` | Modificar | Qwen 3.7 Plus | 1 |
| 2 | `backend/lealtad/models.py` | Modificar | Qwen 3.7 Plus | 1 |
| 3 | `backend/lealtad/schemas.py` | Modificar | Qwen 3.7 Plus | 1, 4 |
| 4 | `backend/lealtad/service.py` | Modificar | Qwen 3.7 Plus | 1, 3, 4 |
| 5 | `backend/lealtad/router.py` | Modificar | Qwen 3.7 Plus | 1, 4 |
| 6 | `backend/consumidor/schemas.py` | Modificar | Qwen 3.7 Plus | 2 |
| 7 | `backend/consumidor/service.py` | Modificar | Qwen 3.7 Plus | 2 |
| 8 | `frontend/components/Consumidor/homeConsumidor.tsx` | Modificar | MiniMax M3 | 5, 6 |
| 9 | `frontend/app/(screens)/consumidor/detalleFeed.tsx` | Modificar | MiniMax M3 | 6, 7, 9 |
| 10 | `frontend/features/consumidor/consumidorService.ts` | Modificar | MiniMax M3 | 7 |

**Total:** 10 archivos a modificar (7 backend + 3 frontend)

---

## Edge Cases

1. **Like/Dislike toggle:** Si el usuario da like dos veces, la segunda vez debe quitar el like (toggle)
2. **Cambio de reacción:** Si el usuario da like y luego dislike, debe cambiar la reacción (no sumar ambas)
3. **Oferta VIP sin whitelist:** Si se crea oferta VIP sin `whitelist_ids`, el backend debe rechazar con error 422
4. **QR expirado:** Si el token QR expira, el endpoint `validar-qr` debe retornar error 400
5. **Publicación sin reacciones:** Mostrar conteo 0 en likes/dislikes
6. **Feed vacío después de filtrar:** Mostrar mensaje "No hay items que coincidan con los filtros"

---

## Prompt para Backend (Qwen 3.7 Plus)

```
# EJECUCIÓN: Fixes Consumidor v1 — Backend

Lee y ejecuta los checkpoints de BACKEND del plan:
`.opencode/plans/2026-07-10-fixes-consumidor-v1.md`

Ejecuta en orden:
- Checkpoint 1 (sistema de likes/dislikes en publicaciones)
- Checkpoint 2 (mejoras en feed del consumidor)
- Checkpoint 3 (validación de ofertas VIP - solo verificar)
- Checkpoint 4 (endpoint para validar QR)

IMPORTANTE: 
- El CP1 modifica arquitectura_db.dbml, después ejecuta: python EjecucionCircle.py (Opción 1 + Opción 2)
- El CP3 es solo verificación, no requiere cambios de código
- Los endpoints de lealtad están en /api/lealtad/
- Los endpoints de consumidor están en /api/consumidor/

Lee `AGENTS.md` para reglas. Lee cada archivo antes de modificarlo. Valida cada checkpoint antes de avanzar.
```

---

## Prompt para Frontend (MiniMax M3)

```
# EJECUCIÓN: Fixes Consumidor v1 — Frontend

Lee y ejecuta los checkpoints de FRONTEND del plan:
`.opencode/plans/2026-07-10-fixes-consumidor-v1.md`

Ejecuta en orden:
- Checkpoint 5 (filtros en feed)
- Checkpoint 6 (correcciones en cards y detalle)
- Checkpoint 7 (likes/dislikes UI)
- Checkpoint 8 (verificar barra inferior - solo verificación)
- Checkpoint 9 (botón QR en detalle de oferta)

IMPORTANTE:
- El CP8 es solo verificación, no requiere cambios de código
- Los endpoints de backend están en /api/lealtad/ y /api/consumidor/
- Usa `FondoManager` con `tipoFondo="pattern-light"` para todos los componentes
- Usa íconos de `frontend/ui/Icons.tsx` (Ionicons)
- El componente `MostrarQR` ya existe en `frontend/components/Lealtad/MostrarQR.tsx`

Lee `AGENTS.md` para reglas. Lee cada archivo antes de modificarlo. Valida cada checkpoint antes de avanzar.
```
