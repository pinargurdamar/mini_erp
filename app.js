// 1. VERİ TABANI (LocalStorage)
let products = JSON.parse(localStorage.getItem('erp_products')) || [];
let customers = JSON.parse(localStorage.getItem('erp_customers')) || [];
let orders = JSON.parse(localStorage.getItem('erp_orders')) || [];

// 2. MENÜ VE SAYFA GEÇİŞ MANTIĞI (SPA)
const navLinks = document.querySelectorAll('.nav-link');
const pageSections = document.querySelectorAll('.page-section');
const pageTitle = document.getElementById('page-title');

navLinks.forEach(link => {
    link.addEventListener('click', function(e) {
        e.preventDefault();
        
        // Tüm menü linklerinden 'active' sınıfını kaldır, tıklanana ekle
        navLinks.forEach(l => l.classList.remove('active'));
        this.classList.add('active');

        // Başlığı güncelle
        pageTitle.textContent = this.textContent;

        // İlgili sayfayı göster, diğerlerini gizle
        const targetId = this.getAttribute('data-target');
        pageSections.forEach(section => {
            section.classList.remove('active');
            if (section.id === targetId) {
                section.classList.add('active');
            }
        });
    });
});

// İlk açılışta ekranı doldur
updateUI();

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

// 5. SİPARİŞ OLUŞTURMA (Müşteri + Ürün + Stok İlişkisi)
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

    // İş Mantığı: Stoktan düş, müşterinin toplam harcamasına ekle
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

function saveAndRefresh() {
    localStorage.setItem('erp_products', JSON.stringify(products));
    localStorage.setItem('erp_customers', JSON.stringify(customers));
    localStorage.setItem('erp_orders', JSON.stringify(orders));
    updateUI();
}

// 6. TÜM EKRANLARI GÜNCELLEME
function updateUI() {
    const productList = document.getElementById('product-list');
    const criticalStockList = document.getElementById('critical-stock-list');
    const customerList = document.getElementById('customer-list');
    const orderList = document.getElementById('order-list');
    const orderProductSelect = document.getElementById('order-product');
    const orderCustomerSelect = document.getElementById('order-customer');

    // Temizlik
    productList.innerHTML = '';
    criticalStockList.innerHTML = '';
    customerList.innerHTML = '';
    orderList.innerHTML = '';
    orderProductSelect.innerHTML = '<option value="">Ürün Seçiniz...</option>';
    orderCustomerSelect.innerHTML = '<option value="">Müşteri Seçiniz...</option>';

    // Ürünleri ve Kritik Stokları Doldur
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

    // Müşterileri Doldur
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

    // Siparişleri Doldur ve Ciroyu Hesapla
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

    // Özet Kartlar
    document.getElementById('total-products').textContent = products.length;
    document.getElementById('total-customers').textContent = customers.length;
    document.getElementById('total-orders').textContent = orders.length;
    document.getElementById('total-revenue').textContent = totalRevenue + ' ₺';
}