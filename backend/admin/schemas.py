"""
===============================================================================
MÓDULO: ADMIN — SCHEMAS (DTOs DEL PANEL DE ADMINISTRACIÓN)
===============================================================================
Propósito:
    Define los contratos de salida de los endpoints exclusivos del
    administrador del sistema (negocios con sucursales/dueño/plan y usuarios
    con su rol y contexto organizacional).
==============================================================================
"""

from typing import List, Optional

from pydantic import BaseModel


class PlanAdminResponse(BaseModel):
    id: int
    nombre_plan: str
    limite_soluciones: int
    limite_sucursales: int
    limite_empleados: int
    limite_consumidores: int
    limite_productos: int


class SucursalAdminResponse(BaseModel):
    id: int
    nombre: str
    calle: str
    numero_exterior: str
    numero_interior: Optional[str] = None
    colonia: str
    ciudad: str
    estado: str
    pais: str
    codigo_postal: str
    calificacion_promedio: Optional[float] = None
    total_resenas: int = 0


class DuenoAdminResponse(BaseModel):
    id: int
    nombre: str
    correo: str


class NegocioAdminResponse(BaseModel):
    id: int
    nombre: str
    descripcion: Optional[str] = None
    dueno: DuenoAdminResponse
    plan: PlanAdminResponse
    sucursales: List[SucursalAdminResponse]
    soluciones_instaladas: List[int]


class UsuarioAdminResponse(BaseModel):
    id: int
    nombre: str
    correo: str
    rol: str
    es_admin_sistema: bool
    nombre_negocio: Optional[str] = None
    nombre_sucursal: Optional[str] = None
    id_negocio: Optional[int] = None
    id_sucursal: Optional[int] = None
