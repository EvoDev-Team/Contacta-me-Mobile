"""
===============================================================================
MÓDULO: AUTH — DEPENDENCIAS DE AUTORIZACIÓN
===============================================================================
Propósito:
    Centraliza la autenticación y autorización basada en roles. La seguridad
    real vive en el backend: estas dependencias devuelven 401 si el token es
    inválido y 403 si el rol o la relación con el negocio no proporcionan
    acceso suficiente.

Roles reales (`calcular_rol`):
    - admin: Usuarios.es_admin_sistema = True
    - dueno: Usuarios.id es Negocios.id_dueno
    - empleado: EmpleadoSucursal con estado_invitacion = 'aceptada'
    - consumidor: por defecto

Matriz de permisos:
    - Operación (agenda, lealtad): dueno, empleado, admin
    - Gestión del negocio (soluciones, configuración): dueno, admin
    - Administración global: admin
==============================================================================
"""

from typing import Callable, List, Optional

from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session

from backend.auth.security import decode_token
from backend.core.database import get_db
from backend.negocios import models as negocios_models
from backend.usuarios import models as usuarios_models

ROLES_GESTION = ["dueno", "admin"]
ROLES_OPERACION = ["dueno", "empleado", "admin"]
ROLES_ADMIN = ["admin"]


def obtener_id_desde_token(authorization: Optional[str] = Header(default=None)) -> int:
    """Extrae el id del usuario desde el access token JWT del header Authorization."""
    if not authorization:
        raise HTTPException(status_code=401, detail="Token inválido o no proporcionado")
    try:
        token = authorization.split(" ")[1]
    except (AttributeError, IndexError, TypeError):
        raise HTTPException(status_code=401, detail="Token inválido o no proporcionado")

    payload = decode_token(token)
    if payload is None:
        raise HTTPException(status_code=401, detail="Token inválido o expirado")
    if payload.get("type") != "access":
        raise HTTPException(status_code=401, detail="Tipo de token inválido")

    try:
        return int(payload.get("sub"))
    except (TypeError, ValueError):
        raise HTTPException(status_code=401, detail="Token inválido o no proporcionado")


def calcular_rol(db: Session, usuario: usuarios_models.Usuario) -> str:
    """Calcula el rol efectivo del usuario: admin -> dueno -> empleado -> consumidor."""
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


def obtener_usuario_actual(
    db: Session = Depends(get_db),
    usuario_id: int = Depends(obtener_id_desde_token),
) -> usuarios_models.Usuario:
    """Devuelve el usuario autenticado o 401 si no existe."""
    usuario = db.query(usuarios_models.Usuario).filter(
        usuarios_models.Usuario.id == usuario_id
    ).first()
    if not usuario:
        raise HTTPException(status_code=401, detail="Usuario no encontrado")
    return usuario


def requiere_rol(roles: List[str]) -> Callable:
    """
    Fábrica de dependencias que exige que el rol calculado del usuario actual
    pertenezca a la lista recibida. Devuelve 403 si no cumple.
    """
    def dependencia(
        db: Session = Depends(get_db),
        usuario: usuarios_models.Usuario = Depends(obtener_usuario_actual),
    ) -> usuarios_models.Usuario:
        rol = calcular_rol(db, usuario)
        if rol not in roles:
            raise HTTPException(
                status_code=403,
                detail="No tienes permisos para realizar esta acción."
            )
        return usuario

    return dependencia


def requiere_admin(
    usuario: usuarios_models.Usuario = Depends(requiere_rol(ROLES_ADMIN)),
) -> usuarios_models.Usuario:
    """Exige un administrador del sistema (es_admin_sistema)."""
    return usuario


def verificar_acceso_negocio(
    db: Session,
    id_negocio: int,
    usuario: usuarios_models.Usuario,
    roles: Optional[List[str]] = None,
) -> str:
    """
    Verifica que el usuario autenticado pueda acceder al negocio según su rol
    y la relación con el negocio. Lanza 403/404 si no corresponde.
    Devuelve el rol efectivo del usuario.
    """
    roles_permitidos = roles or ROLES_OPERACION
    rol = calcular_rol(db, usuario)

    if rol not in roles_permitidos:
        raise HTTPException(
            status_code=403,
            detail="No tienes permisos para acceder a este negocio."
        )

    negocio = db.query(negocios_models.Negocio).filter(
        negocios_models.Negocio.id == id_negocio
    ).first()
    if not negocio:
        raise HTTPException(status_code=404, detail="Negocio no encontrado.")

    if rol == "admin":
        return rol

    if rol == "dueno":
        if negocio.id_dueno != usuario.id:
            raise HTTPException(
                status_code=403,
                detail="No tienes acceso a este negocio."
            )
        return rol

    # rol == empleado
    empleado = db.query(negocios_models.EmpleadoSucursal).join(
        negocios_models.Sucursal,
        negocios_models.EmpleadoSucursal.id_sucursal == negocios_models.Sucursal.id
    ).filter(
        negocios_models.Sucursal.id_negocio == id_negocio,
        negocios_models.EmpleadoSucursal.id_usuario == usuario.id,
        negocios_models.EmpleadoSucursal.estado_invitacion == "aceptada"
    ).first()

    if not empleado:
        raise HTTPException(
            status_code=403,
            detail="No tienes acceso a este negocio. Solo el dueño o empleados autorizados pueden realizar esta acción."
        )

    if empleado.permisos != "solo_operacion":
        raise HTTPException(
            status_code=403,
            detail="Tu perfil de empleado no permite realizar esta acción."
        )

    return rol


def requiere_acceso_negocio(roles: Optional[List[str]] = None) -> Callable:
    """
    Fábrica de dependencias para rutas que incluyen `id_negocio` en el path.
    Valida acceso al negocio y devuelve el usuario autenticado.
    """
    roles_permitidos = roles or ROLES_OPERACION

    def dependencia(
        id_negocio: int,
        db: Session = Depends(get_db),
        usuario: usuarios_models.Usuario = Depends(obtener_usuario_actual),
    ) -> usuarios_models.Usuario:
        verificar_acceso_negocio(db, id_negocio, usuario, roles_permitidos)
        return usuario

    return dependencia
