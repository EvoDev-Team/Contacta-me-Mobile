"""
===============================================================================
MÓDULO: ADMIN — ROUTER (ENDPOINTS DEL PANEL DE ADMINISTRACIÓN)
===============================================================================
Propósito:
    Expone los endpoints exclusivos del administrador del sistema:
    - GET /api/admin/negocios
    - GET /api/admin/usuarios
Ambos exigen es_admin_sistema (403 en caso contrario).
==============================================================================
"""

from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.admin import schemas, service
from backend.auth.dependencies import requiere_admin
from backend.core.database import get_db
from backend.usuarios import models as usuarios_models

router = APIRouter(
    prefix="/api/admin",
    tags=["Administración"]
)


@router.get("/negocios", response_model=List[schemas.NegocioAdminResponse])
def listar_negocios_admin(
    db: Session = Depends(get_db),
    usuario: usuarios_models.Usuario = Depends(requiere_admin),
):
    """Lista todos los negocios con sus sucursales, dueño, plan y soluciones instaladas."""
    return service.obtener_negocios_admin(db)


@router.get("/usuarios", response_model=List[schemas.UsuarioAdminResponse])
def listar_usuarios_admin(
    db: Session = Depends(get_db),
    usuario: usuarios_models.Usuario = Depends(requiere_admin),
):
    """Lista todos los usuarios del sistema (incluidos admins) con su rol y contexto."""
    return service.obtener_usuarios_admin(db)
