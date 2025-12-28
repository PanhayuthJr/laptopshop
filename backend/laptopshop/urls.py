from django.contrib import admin
from django.urls import path, include
from shop.views import index_view

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('shop.urls')),  # your API routes
    path('', index_view),  # homepage
]