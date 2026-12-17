"""
===============================================================================
MÓDULO: CONSUMIDOR — SCHEMAS (DTOs / CONTRATOS DE DATOS)
===============================================================================
Propósito:
    Define los contratos de entrada y salida del dominio Consumidor usando
    Pydantic v2. Cada schema es un DTO que valida y serializa datos entre
    el cliente HTTP y las tablas de la BD.

Qué DEBE ir aquí:
    - Schemas de respuesta (*Response): serializan modelos -> JSON
    - Schemas de request (*Request): validan el payload del POST/PUT

Qué NO debe ir aquí:
    - Lógica de BD (va en models.py de otros dominios)
    - Lógica de negocio (va en service.py)
    - Endpoints HTTP (van en router.py)
===============================================================================
"""

from pydantic import BaseModel, ConfigDict
from typing import Optional, List


class FeedItemConsumidor(BaseModel):
    """Item del feed del consumidor (oferta o publicación)."""
    id: str
    id_real: int
    type: str
    id_negocio: int
    nombre_negocio: str
    titulo: str
    descripcion: str
    url_imagen: Optional[str] = None
    fecha: str
    estado: Optional[str] = None
    es_publica: Optional[bool] = None
    costo_en_puntos: Optional[float] = None
    premio_en_puntos: Optional[float] = None
    premio_en_sellos: Optional[int] = None
    limite_existencias: Optional[int] = None
    fecha_inicio: Optional[str] = None
    fecha_fin: Optional[str] = None
    id_oferta: Optional[int] = None
    habilitar_comentarios: Optional[bool] = None
    nombre_sucursal: Optional[str] = None
    likes: Optional[int] = None
    dislikes: Optional[int] = None
    reaccion_usuario: Optional[str] = None


class FeedConsumidorResponse(BaseModel):
    """Respuesta del feed del consumidor."""
    feed_items: List[FeedItemConsumidor]


class NegocioBusquedaResponse(BaseModel):
    """Resultado de búsqueda de negocios."""
    id: int
    nombre: str
    descripcion: Optional[str] = None
    total_sucursales: int
    calificacion_promedio: Optional[float] = None
    model_config = ConfigDict(from_attributes=True)


class SucursalResponse(BaseModel):
    """Sucursal de un negocio."""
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
    """Detalle de un negocio con sus sucursales."""
    id: int
    nombre: str
    descripcion: Optional[str] = None
    sucursales: List[SucursalResponse]
    model_config = ConfigDict(from_attributes=True)


class AfiliarseRequest(BaseModel):
    """Payload para afiliarse a un negocio."""
    ids_sucursales: List[int] = []
