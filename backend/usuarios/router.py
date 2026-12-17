from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from backend.core.database import get_db
from backend.usuarios import models, schemas
from backend.usuarios import models as usuarios_models
from backend.negocios import models as negocios_models
from backend.auth.dependencies import (
    ROLES_ADMIN,
    obtener_usuario_actual,
    requiere_admin,
    requiere_rol,
)
from backend.auth.security import hash_password

router = APIRouter(
    prefix="/api/usuarios",
    tags=["Usuarios"]
)


@router.get("/me/dashboard", response_model=schemas.DashboardResponse)
def obtener_datos_dashboard(
    db: Session = Depends(get_db),
    usuario: usuarios_models.Usuario = Depends(obtener_usuario_actual),
):
    """
    Consulta relacional para obtener los datos de bienvenida por rol:
    - admin: su negocio sembrado (Tienda de Administrador)
    - dueno: el negocio donde es id_dueno
    - empleado: negocio y sucursal resueltos desde EmpleadoSucursal aceptada
    """
    nombre_negocio = "Sin Negocio"
    nombre_sucursal = "Sin Sucursal"
    id_negocio = None
    id_sucursal = None

    negocio = None
    sucursal = None

    if usuario.es_admin_sistema:
        negocio = db.query(negocios_models.Negocio).filter(
            negocios_models.Negocio.id_dueno == usuario.id
        ).first()
    else:
        negocio = db.query(negocios_models.Negocio).filter(
            negocios_models.Negocio.id_dueno == usuario.id
        ).first()

        if not negocio:
            empleado = db.query(negocios_models.EmpleadoSucursal).filter(
                negocios_models.EmpleadoSucursal.id_usuario == usuario.id,
                negocios_models.EmpleadoSucursal.estado_invitacion == "aceptada"
            ).first()
            if empleado:
                sucursal = db.query(negocios_models.Sucursal).filter(
                    negocios_models.Sucursal.id == empleado.id_sucursal
                ).first()
                if sucursal:
                    negocio = db.query(negocios_models.Negocio).filter(
                        negocios_models.Negocio.id == sucursal.id_negocio
                    ).first()

    if negocio:
        nombre_negocio = negocio.nombre
        id_negocio = negocio.id
        if not sucursal:
            sucursal = db.query(negocios_models.Sucursal).filter(
                negocios_models.Sucursal.id_negocio == negocio.id
            ).first()
        if sucursal:
            nombre_sucursal = sucursal.nombre
            id_sucursal = sucursal.id

    return {
        "nombre_usuario": usuario.nombre,
        "nombre_negocio": nombre_negocio,
        "nombre_sucursal": nombre_sucursal,
        "id_negocio": id_negocio,
        "id_sucursal": id_sucursal,
    }


@router.post("/", response_model=schemas.UsuarioResponse, status_code=status.HTTP_201_CREATED)
def crear_usuario(
    usuario: schemas.UsuarioCreate,
    db: Session = Depends(get_db),
    usuario_admin: usuarios_models.Usuario = Depends(requiere_admin),
):
    db_usuario = db.query(models.Usuario).filter(models.Usuario.correo == usuario.correo).first()
    if db_usuario:
        raise HTTPException(status_code=400, detail="El correo ya está registrado en Circle.")

    datos = usuario.model_dump()
    datos["contrasena"] = hash_password(datos["contrasena"])
    datos["es_admin_sistema"] = False
    nuevo_usuario = models.Usuario(**datos)
    db.add(nuevo_usuario)
    db.commit()
    db.refresh(nuevo_usuario)
    return nuevo_usuario


@router.get("/", response_model=List[schemas.UsuarioResponse])
def obtener_usuarios(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    usuario: usuarios_models.Usuario = Depends(requiere_rol(ROLES_ADMIN)),
):
    usuarios = db.query(models.Usuario).offset(skip).limit(limit).all()
    return usuarios


@router.get("/{usuario_id}", response_model=schemas.UsuarioResponse)
def obtener_usuario(
    usuario_id: int,
    db: Session = Depends(get_db),
    usuario: usuarios_models.Usuario = Depends(obtener_usuario_actual),
):
    if usuario.id != usuario_id and not usuario.es_admin_sistema:
        raise HTTPException(status_code=403, detail="No tienes permisos para ver este usuario.")
    usuario_db = db.query(models.Usuario).filter(models.Usuario.id == usuario_id).first()
    if usuario_db is None:
        raise HTTPException(status_code=404, detail="Usuario no encontrado.")
    return usuario_db
