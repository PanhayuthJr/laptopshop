const API_BASE_URL = '/api';

// Fetch products from Django API
async function fetchProducts(category = 'all', search = '') {
    let url = `${API_BASE_URL}/products/`;
    const params = [];

    if (category !== 'all') {
        params.push(`category=${category}`);
    }
    if (search) {
        params.push(`search=${search}`);
    }

    if (params.length > 0) {
        url += `?${params.join('&')}`;
    }

    try {
        const response = await fetch(url);
        return await response.json();
    } catch (error) {
        console.error('Error fetching products:', error);
        return [];
    }
}

// Cart management with Django API
async function getCart() {
    try {
        const response = await fetch(`${API_BASE_URL}/cart/`);
        return await response.json();
    } catch (error) {
        console.error('Error fetching cart:', error);
        return { items: [] };
    }
}

async function addToCart(productId) {
    try {
        const response = await fetch(`${API_BASE_URL}/cart/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': getCSRFToken(),
            },
            body: JSON.stringify({ product_id: productId, quantity: 1 })
        });

        if (response.ok) {
            const cart = await response.json();
            renderCartFromAPI(cart);
            updateCartCountFromAPI(cart);

            if (window.innerWidth <= 768) {
                document.getElementById('cartPanel').classList.add('open');
            }
        }
    } catch (error) {
        console.error('Error adding to cart:', error);
    }
}

async function updateCartItem(itemId, quantity) {
    try {
        const response = await fetch(`${API_BASE_URL}/cart/${itemId}/`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': getCSRFToken(),
            },
            body: JSON.stringify({ quantity: quantity })
        });

        if (response.ok) {
            const cart = await response.json();
            renderCartFromAPI(cart);
            updateCartCountFromAPI(cart);
        }
    } catch (error) {
        console.error('Error updating cart item:', error);
    }
}

async function removeCartItem(itemId) {
    try {
        const response = await fetch(`${API_BASE_URL}/cart/${itemId}/`, {
            method: 'DELETE',
            headers: {
                'X-CSRFToken': getCSRFToken(),
            }
        });

        if (response.ok) {
            const cart = await response.json();
            renderCartFromAPI(cart);
            updateCartCountFromAPI(cart);
        }
    } catch (error) {
        console.error('Error removing cart item:', error);
    }
}

async function checkout(data) {
    try {
        const response = await fetch(`${API_BASE_URL}/checkout/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': getCSRFToken(),
            },
            body: JSON.stringify(data)
        });

        if (response.ok) {
            const order = await response.json();
            // Clear cart from UI
            cart = [];
            renderCart();
            updateCartCount();

            // Show confirmation with order number
            document.getElementById('orderId').textContent = order.order_number;
            document.getElementById('confirmationBackdrop').classList.add('open');

            return order;
        } else {
            const error = await response.json();
            alert(error.error || 'Checkout failed');
        }
    } catch (error) {
        console.error('Error during checkout:', error);
        alert('Checkout failed. Please try again.');
    }
}

// Helper function to get CSRF token
function getCSRFToken() {
    const name = 'csrftoken';
    let cookieValue = null;
    if (document.cookie && document.cookie !== '') {
        const cookies = document.cookie.split(';');
        for (let i = 0; i < cookies.length; i++) {
            const cookie = cookies[i].trim();
            if (cookie.substring(0, name.length + 1) === (name + '=')) {
                cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
                break;
            }
        }
    }
    return cookieValue;
}

// Update renderProducts function to use API
async function renderProducts(search = '') {
    const grid = document.getElementById('productsGrid');
    const filteredProducts = await fetchProducts(currentCategory, search);

    if (filteredProducts.length === 0) {
        grid.innerHTML = '<div class="empty-state"><div class="empty-state-icon">🔍</div><p>No products found</p></div>';
        return;
    }

    grid.innerHTML = filteredProducts.map(p => {
        const productSpecsHtml = Object.entries(p.specs || {}).map(([key, value]) => `
            <div class="spec-item">
                <span class="spec-key">${key}:</span>
                <span class="spec-value-mini">${value}</span>
            </div>
        `).join('');

        return `
            <div class="product-card" onclick="openModalFromAPI(${p.id})">
                <div class="product-img">
                    <img src="${p.image}" alt="${p.name}">
                </div>
                <div class="product-info">
                    <div class="product-title">${p.name}</div>
                    <div class="product-desc">${p.description}</div>
                    <div class="product-specs">
                        ${productSpecsHtml}
                    </div>
                    <div class="product-footer">
                        <div class="product-price">${formatPrice(p.price)}</div>
                        <button class="btn-add" onclick="event.stopPropagation(); addToCart(${p.id})">
                            🛒 Add
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// Update initialization
document.addEventListener('DOMContentLoaded', async () => {
    await renderProducts();
    await loadCartFromAPI();
    updateCartCountFromAPI();
    initSlideshow();
    initEventListeners();
});