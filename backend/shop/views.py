from django.shortcuts import render
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.contrib.auth.decorators import login_required
from rest_framework import viewsets, status
from rest_framework.decorators import api_view, action
from rest_framework.response import Response

from . import models
from .models import Product, Cart, CartItem, Order, OrderItem
from .serializers import ProductSerializer, CartSerializer, OrderSerializer
import json
import random
import string


class ProductViewSet(viewsets.ModelViewSet):
    queryset = Product.objects.all()
    serializer_class = ProductSerializer

    def get_queryset(self):
        queryset = Product.objects.all()
        category = self.request.query_params.get('category', None)
        search = self.request.query_params.get('search', None)

        if category and category != 'all':
            queryset = queryset.filter(category=category)

        if search:
            queryset = queryset.filter(
                models.Q(name__icontains=search) |
                models.Q(description__icontains=search)
            )

        return queryset


@api_view(['GET', 'POST'])
def cart_view(request):
    if request.method == 'GET':
        cart, created = Cart.objects.get_or_create(
            session_key=request.session.session_key,
            user=request.user if request.user.is_authenticated else None
        )
        serializer = CartSerializer(cart)
        return Response(serializer.data)

    elif request.method == 'POST':
        data = request.data
        cart, created = Cart.objects.get_or_create(
            session_key=request.session.session_key,
            user=request.user if request.user.is_authenticated else None
        )

        product_id = data.get('product_id')
        quantity = data.get('quantity', 1)

        try:
            product = Product.objects.get(id=product_id)
        except Product.DoesNotExist:
            return Response({'error': 'Product not found'}, status=404)

        cart_item, created = CartItem.objects.get_or_create(
            cart=cart,
            product=product,
            defaults={'quantity': quantity}
        )

        if not created:
            cart_item.quantity += quantity
            cart_item.save()

        serializer = CartSerializer(cart)
        return Response(serializer.data)


@api_view(['PUT', 'DELETE'])
def cart_item_view(request, item_id):
    try:
        cart_item = CartItem.objects.get(id=item_id)
    except CartItem.DoesNotExist:
        return Response({'error': 'Item not found'}, status=404)

    if request.method == 'PUT':
        quantity = request.data.get('quantity')
        if quantity and quantity > 0:
            cart_item.quantity = quantity
            cart_item.save()
        elif quantity == 0:
            cart_item.delete()

    elif request.method == 'DELETE':
        cart_item.delete()

    cart = cart_item.cart
    serializer = CartSerializer(cart)
    return Response(serializer.data)


@api_view(['POST'])
def checkout_view(request):
    if not request.session.session_key:
        request.session.create()

    cart, created = Cart.objects.get_or_create(
        session_key=request.session.session_key,
        user=request.user if request.user.is_authenticated else None
    )

    if cart.items.count() == 0:
        return Response({'error': 'Cart is empty'}, status=400)

    data = request.data

    # Calculate totals
    subtotal = cart.total_price
    tax = subtotal * 0.1
    total = subtotal + tax

    # Generate order number
    order_number = f"LSP-{request.session.session_key[:8].upper()}-{random.randint(1000, 9999)}"

    # Create order
    order = Order.objects.create(
        order_number=order_number,
        user=request.user if request.user.is_authenticated else None,
        full_name=data.get('full_name'),
        phone=data.get('phone'),
        email=data.get('email'),
        payment_method=data.get('payment_method'),
        subtotal=subtotal,
        tax=tax,
        total=total
    )

    # Create order items
    for cart_item in cart.items.all():
        OrderItem.objects.create(
            order=order,
            product=cart_item.product,
            quantity=cart_item.quantity,
            price=cart_item.product.price
        )

    # Clear cart
    cart.items.all().delete()

    serializer = OrderSerializer(order)
    return Response(serializer.data, status=201)

def index_view(request):
    return render(request, 'shop/index.html')