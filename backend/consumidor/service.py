"""
===============================================================================
MÓDULO: CONSUMIDOR — SERVICE (LÓGICA DE NEGOCIO)
===============================================================================
Propósito:
    Contiene toda la lógica de negocio del dominio Consumidor. Actúa como
    intermediario entre router.py (HTTP) y los modelos de otros dominios.

Dependencias de otros archivos del dominio:
    - router.py llama a las funciones de este archivo
    - models.py provee los imports de modelos de otros dominios
    - schemas.py provee los DTOs de entrada/salida
===============================================================================
"""

from sqlalchemy.orm import Session
from sqlalchemy import func

from backend.lealtad.models import CarteraLealtad, Oferta, OfertaWhitelist, Publicacion, PublicacionReaccion
from backend.negocios.models import Negocio, Sucursal
from backend.consumidor import schemas


def obtener_feed_consumidor(db: Session, usuario_id: int):
    """
    Obtiene ofertas y publicaciones de los negocios a los que el consumidor
    está afiliado (tiene cartera de lealtad).
    Ordenado por fecha descendente (más reciente primero).
    """
    carteras = db.query(CarteraLealtad).filter(
        CarteraLealtad.id_usuario_consumidor == usuario_id
    ).all()

    if not carteras:
        return schemas.FeedConsumidorResponse(feed_items=[])

    ids_negocios = [c.id_negocio for c in carteras]

    sucursales = db.query(Sucursal).filter(
        Sucursal.id_negocio.in_(ids_negocios)
    ).all()
    ids_sucursales = [s.id for s in sucursales]

    ofertas = db.query(Oferta).filter(
        Oferta.id_sucursales.in_(ids_sucursales),
        Oferta.estado.in_(['activa', 'pausada'])
    ).all()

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

    publicaciones = db.query(Publicacion).filter(
        Publicacion.id_negocio.in_(ids_negocios)
    ).all()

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
            nombre_sucursal=sucursal.nombre,
        ))

    for pub in publicaciones:
        negocio = db.query(Negocio).filter(Negocio.id == pub.id_negocio).first()

        reaccion = db.query(PublicacionReaccion).filter(
            PublicacionReaccion.id_publicacion == pub.id,
            PublicacionReaccion.id_usuario == usuario_id
        ).first()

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
            nombre_sucursal=None,
            likes=pub.likes,
            dislikes=pub.dislikes,
            reaccion_usuario=reaccion.tipo_reaccion if reaccion else None,
        ))

    feed_items.sort(key=lambda x: x.id_real, reverse=True)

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


def afiliarse_negocio(db: Session, id_negocio: int, ids_sucursales: list, usuario_id: int):
    """El consumidor se afilia a un negocio creando CarteraLealtad."""
    negocio = db.query(Negocio).filter(Negocio.id == id_negocio).first()
    if not negocio:
        raise ValueError("Negocio no encontrado")

    cartera_existente = db.query(CarteraLealtad).filter(
        CarteraLealtad.id_usuario_consumidor == usuario_id,
        CarteraLealtad.id_negocio == id_negocio
    ).first()

    if cartera_existente:
        return {"mensaje": "Ya estás afiliado a este negocio"}

    nueva_cartera = CarteraLealtad(
        id_usuario_consumidor=usuario_id,
        id_negocio=id_negocio,
        saldo_puntos=0.0,
        saldo_sellos=0,
    )
    db.add(nueva_cartera)
    db.commit()

    return {"mensaje": "Afiliación exitosa", "id_cartera": nueva_cartera.id}
