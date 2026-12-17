"""
===============================================================================
MÓDULO: CONSUMIDOR — ROUTER (ENDPOINTS HTTP)
===============================================================================
Propósito:
    Define los endpoints HTTP del dominio Consumidor. Cada endpoint valida
    la petición, llama al service correspondiente y retorna la respuesta.

Endpoints:
    - GET /api/consumidor/feed — Feed de ofertas y publicaciones
    - GET /api/consumidor/negocios/buscar — Buscar negocios
    - GET /api/consumidor/negocios/{id}/detalle — Detalle de negocio
    - POST /api/consumidor/negocios/{id}/afiliarse — Afiliarse a negocio
===============================================================================
"""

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
