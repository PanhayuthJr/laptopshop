from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import ProductViewSet
from . import views

router = DefaultRouter()
router.register(r"products", ProductViewSet, basename="product")

urlpatterns = [
    path("", include(router.urls)),
    path("cart/", views.cart_view, name="cart"),
    path("cart/<int:item_id>/", views.cart_item_view, name="cart_item"),
    path("checkout/", views.checkout_view, name="checkout"),
    path("", views.index_view, name="index"),
]
