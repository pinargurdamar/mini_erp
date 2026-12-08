// OTURUM KONTROLÜ: Giriş yapılmamışsa login sayfasına at
const currentUser = JSON.parse(localStorage.getItem('erp_user'));
if (!currentUser) {
    window.location.href = '/login.html';
}

// Başlığa giriş yapan kullanıcının adını yaz ve Çıkış butonunu aktif et
window.addEventListener('DOMContentLoaded', () => {
    const headerTitle = document.querySelector('header h1');
    if (currentUser) {
        headerTitle.insertAdjacentHTML('afterend', `<p style="color:#7f8c8d; font-size:14px; margin-top:5px;">Aktif Kullanıcı: <strong>${currentUser.fullName}</strong> (${currentUser.role})</p>`);
    }

    document.getElementById('logout-btn').addEventListener('click', (e) => {
        e.preventDefault();
        localStorage.removeItem('erp_user');
        window.location.href = '/login.html';
    });
});

// 1. VERİ DEPOSU
let products = [];
let customers = [];
let orders = [];

// Sayfa açıldığında verileri Sunucudan çek
async function loadFromServer() {
    try {
        const response = await fetch('/api/data');
        const data = await response.json();
        products = data.products || [];
        customers = data.customers || [];
        orders = data.orders || [];
        updateUI();
    } catch (error) {
        console.error("Sunucudan veri çekilirken hata oluştu:", error);
    }
}

// 2. MENÜ VE SAYFA GEÇİŞ MANTIĞI
const navLinks = document.querySelectorAll('.nav-link');
const pageSections = document.querySelectorAll('.page-section');
const pageTitle = document.getElementById('page-title');

navLinks.forEach(link => {
    link.addEventListener('click', function(e) {
        e.preventDefault();
        
        navLinks.forEach(l => l.classList.remove('active'));
        this.classList.add('active');

        pageTitle.textContent = this.textContent;

        const targetId = this.getAttribute('data-target');
        pageSections.forEach(section => {
            section.classList.remove('active');
            if (section.id === targetId) {
                section.classList.add('active');
            }
        });
    });
});

// İlk açılışta verileri yükle
loadFromServer();

// 3. ÜRÜN EKLEME & SİLME
document.getElementById('product-form').addEventListener('submit', function(e) {
    e.preventDefault();
    const name = document.getElementById('product-name').value;
    const stock = parseInt(document.getElementById('product-stock').value);
    const price = parseFloat(document.getElementById('product-price').value);

    products.push({ id: Date.now(), name, stock, price });
    saveAndRefresh();
    this.reset();
});

function deleteProduct(id) {
    products = products.filter(p => p.id !== id);
    saveAndRefresh();
}

// 4. MÜŞTERİ EKLEME
document.getElementById('customer-form').addEventListener('submit', function(e) {
    e.preventDefault();
    const name = document.getElementById('customer-name').value;
    const phone = document.getElementById('customer-phone').value;

    customers.push({ id: Date.now(), name, phone, totalSpent: 0 });
    saveAndRefresh();
    this.reset();
});

// 5. SİPARİŞ OLUŞTURMA
document.getElementById('order-form').addEventListener('submit', function(e) {
    e.preventDefault();
    const customerId = parseInt(document.getElementById('order-customer').value);
    const productId = parseInt(document.getElementById('order-product').value);
    const quantity = parseInt(document.getElementById('order-quantity').value);

    const customer = customers.find(c => c.id === customerId);
    const product = products.find(p => p.id === productId);

    if (!customer || !product) {
        alert("Lütfen müşteri ve ürün seçiniz!");
        return;
    }

    if (quantity > product.stock) {
        alert(`Yetersiz stok! Mevcut stok: ${product.stock} adet.`);
        return;
    }

    const orderTotal = quantity * product.price;

    product.stock -= quantity;
    customer.totalSpent += orderTotal;

    orders.push({
        id: Date.now(),
        customerName: customer.name,
        productName: product.name,
        quantity: quantity,
        totalPrice: orderTotal
    });

    saveAndRefresh();
    this.reset();
});

// 6. VERİLERİ SUNUCUYA KAYDET VE EKRANI YENİLE
async function saveAndRefresh() {
    updateUI();
    
    try {
        await fetch('/api/save', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ products, customers, orders })
        });
    } catch (error) {
        console.error("Sunucuya kaydedilirken hata oluştu:", error);
    }
}

// 7. TÜM EKRANLARI GÜNCELLEME
function updateUI() {
    const productList = document.getElementById('product-list');
    const criticalStockList = document.getElementById('critical-stock-list');
    const customerList = document.getElementById('customer-list');
    const orderList = document.getElementById('order-list');
    const orderProductSelect = document.getElementById('order-product');
    const orderCustomerSelect = document.getElementById('order-customer');

    productList.innerHTML = '';
    criticalStockList.innerHTML = '';
    customerList.innerHTML = '';
    orderList.innerHTML = '';
    orderProductSelect.innerHTML = '<option value="">Ürün Seçiniz...</option>';
    orderCustomerSelect.innerHTML = '<option value="">Müşteri Seçiniz...</option>';

    products.forEach(p => {
        const isCritical = p.stock < 5;
        const badge = isCritical 
            ? '<span class="badge-low">Kritik Stok</span>' 
            : '<span class="badge-ok">Stokta Var</span>';

        productList.innerHTML += `
            <tr>
                <td>${p.name}</td>
                <td><strong>${p.stock}</strong> adet</td>
                <td>${p.price} ₺</td>
                <td>${badge}</td>
                <td><button class="btn-delete" onclick="deleteProduct(${p.id})">Sil</button></td>
            </tr>
        `;

        if (isCritical) {
            criticalStockList.innerHTML += `<tr><td>${p.name}</td><td><strong>${p.stock}</strong> adet</td></tr>`;
        }

        if (p.stock > 0) {
            orderProductSelect.innerHTML += `<option value="${p.id}">${p.name} (Stok: ${p.stock} - ${p.price} ₺)</option>`;
        }
    });

    customers.forEach(c => {
        customerList.innerHTML += `
            <tr>
                <td>${c.name}</td>
                <td>${c.phone}</td>
                <td><strong>${c.totalSpent} ₺</strong></td>
            </tr>
        `;
        orderCustomerSelect.innerHTML += `<option value="${c.id}">${c.name}</option>`;
    });

    let totalRevenue = 0;
    orders.forEach(o => {
        totalRevenue += o.totalPrice;
        orderList.innerHTML += `
            <tr>
                <td>${o.customerName}</td>
                <td>${o.productName}</td>
                <td>${o.quantity} adet</td>
                <td><strong>${o.totalPrice} ₺</strong></td>
            </tr>
        `;
    });

    document.getElementById('total-products').textContent = products.length;
    document.getElementById('total-customers').textContent = customers.length;
    document.getElementById('total-orders').textContent = orders.length;
    document.getElementById('total-revenue').textContent = totalRevenue + ' ₺';
}