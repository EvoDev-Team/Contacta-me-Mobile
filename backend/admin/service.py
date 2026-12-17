"""
===============================================================================
MÓDULO: ADMIN — SERVICE (LÓGICA DEL PANEL DE ADMINISTRACIÓN)
===============================================================================
Propósito:
    Consultas globales para el administrador del sistema:
    - Listado de negocios con sucursales, dueño, plan y soluciones instaladas
    - Listado de todos los usuarios con su rol calculado y contexto
==============================================================================
"""

from typing import List

from sqlalchemy.orm import Session

from backend.admin import schemas
from backend.auth.dependencies import calcular_rol
from backend.negocios import models as negocios_models
from backend.usuarios import models as usuarios_models


def _serializar_plan(plan: usuarios_models.Suscripcion) -> schemas.PlanAdminResponse:
    return schemas.PlanAdminResponse(
        id=plan.id,
        nombre_plan=plan.nombre_plan,
        limite_soluciones=plan.limite_soluciones,
        limite_sucursales=plan.limite_sucursales,
        limite_empleados=plan.limite_empleados,
        limite_consumidores=plan.limite_consumidores,
        limite_productos=plan.limite_productos,
    )


def _serializar_sucursal(sucursal: negocios_models.Sucursal) -> schemas.SucursalAdminResponse:
    return schemas.SucursalAdminResponse(
        id=sucursal.id,
        nombre=sucursal.nombre,
        calle=sucursal.calle,
        numero_exterior=sucursal.numero_exterior,
        numero_interior=sucursal.numero_interior,
        colonia=sucursal.colonia,
        ciudad=sucursal.ciudad,
        estado=sucursal.estado,
        pais=sucursal.pais,
        codigo_postal=sucursal.codigo_postal,
        calificacion_promedio=float(sucursal.calificacion_promedio) if sucursal.calificacion_promedio is not None else None,
        total_resenas=sucursal.total_resenas or 0,
    )


def obtener_negocios_admin(db: Session) -> List[schemas.NegocioAdminResponse]:
    """Devuelve todos los negocios con sucursales, dueño, plan y soluciones activas."""
    negocios = db.query(negocios_models.Negocio).order_by(negocios_models.Negocio.id).all()
    resultado: List[schemas.NegocioAdminResponse] = []

    for negocio in negocios:
        dueno = db.query(usuarios_models.Usuario).filter(
            usuarios_models.Usuario.id == negocio.id_dueno
        ).first()
        plan = db.query(usuarios_models.Suscripcion).filter(
            usuarios_models.Suscripcion.id == negocio.id_suscripcion
        ).first()
        sucursales = db.query(negocios_models.Sucursal).filter(
            negocios_models.Sucursal.id_negocio == negocio.id
        ).order_by(negocios_models.Sucursal.id).all()
        instaladas = db.query(negocios_models.NegocioSolucion).filter(
            negocios_models.NegocioSolucion.id_negocio == negocio.id,
            negocios_models.NegocioSolucion.esta_activa == True
        ).all()

        if not dueno or not plan:
            continue

        resultado.append(
            schemas.NegocioAdminResponse(
                id=negocio.id,
                nombre=negocio.nombre,
                descripcion=negocio.descripcion,
                dueno=schemas.DuenoAdminResponse(
                    id=dueno.id,
                    nombre=dueno.nombre,
                    correo=dueno.correo,
                ),
                plan=_serializar_plan(plan),
                sucursales=[_serializar_sucursal(s) for s in sucursales],
                soluciones_instaladas=[i.id_solucion for i in instaladas],
            )
        )

    return resultado


def obtener_usuarios_admin(db: Session) -> List[schemas.UsuarioAdminResponse]:
    """Devuelve todos los usuarios (incluidos admins) con su rol efectivo y contexto."""
    usuarios = db.query(usuarios_models.Usuario).order_by(usuarios_models.Usuario.id).all()
    resultado: List[schemas.UsuarioAdminResponse] = []

    for usuario in usuarios:
        rol = calcular_rol(db, usuario)
        negocio_nombre = None
        sucursal_nombre = None
        id_negocio = None
        id_sucursal = None

        negocio = db.query(negocios_models.Negocio).filter(
            negocios_models.Negocio.id_dueno == usuario.id
        ).first()

        if negocio:
            negocio_nombre = negocio.nombre
            id_negocio = negocio.id
            sucursal = db.query(negocios_models.Sucursal).filter(
                negocios_models.Sucursal.id_negocio == negocio.id
            ).first()
            if sucursal:
                sucursal_nombre = sucursal.nombre
                id_sucursal = sucursal.id
        else:
            empleado = db.query(negocios_models.EmpleadoSucursal).filter(
                negocios_models.EmpleadoSucursal.id_usuario == usuario.id,
                negocios_models.EmpleadoSucursal.estado_invitacion == "aceptada"
            ).first()
            if empleado:
                sucursal = db.query(negocios_models.Sucursal).filter(
                    negocios_models.Sucursal.id == empleado.id_sucursal
                ).first()
                if sucursal:
                    sucursal_nombre = sucursal.nombre
                    id_sucursal = sucursal.id
                    negocio = db.query(negocios_models.Negocio).filter(
                        negocios_models.Negocio.id == sucursal.id_negocio
                    ).first()
                    if negocio:
                        negocio_nombre = negocio.nombre
                        id_negocio = negocio.id

        resultado.append(
            schemas.UsuarioAdminResponse(
                id=usuario.id,
                nombre=usuario.nombre,
                correo=usuario.correo,
                rol=rol,
                es_admin_sistema=usuario.es_admin_sistema,
                nombre_negocio=negocio_nombre,
                nombre_sucursal=sucursal_nombre,
                id_negocio=id_negocio,
                id_sucursal=id_sucursal,
            )
        )

    return resultado
