"""
===============================================================================
MÓDULO: CONSUMIDOR — MODELOS
===============================================================================
El dominio consumidor no tiene tablas propias.
Usa tablas de otros dominios: Carteras_Lealtad, Ofertas, Publicaciones, etc.
===============================================================================
"""

from backend.lealtad.models import CarteraLealtad, Oferta, OfertaWhitelist, Publicacion
from backend.negocios.models import Negocio, Sucursal
