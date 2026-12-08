// 1. OTURUM KONTROLÜ (Güvenlik Duvarı)
// Tarayıcı hafızasında giriş yapmış kullanıcı yoksa login sayfasına yönlendir
const currentUser = JSON.parse(localStorage.getItem('erp_user'));
if (!currentUser) {
    window.location.href = '/login.html';
}

// Sayfa HTML'i tamamen yüklendiğinde çalışacak başlangıç ayarları
window.addEventListener('DOMContentLoaded', () => {
    const headerTitle = document.querySelector('header h1');
    if (currentUser) {
        // Başlığın hemen altına aktif kullanıcının adını ve rolünü yazdır
        headerTitle.insertAdjacentHTML('afterend', `<p style="color:#7f8c8d; font-size:14px; margin-top:5px;">Aktif Kullanıcı: <strong>${currentUser.fullName}</strong> (${currentUser.role})</p>`);
    }

    // Çıkış Yap butonuna tıklandığında oturumu temizle ve giriş ekranına at
    document.getElementById('logout-btn').addEventListener('click', (e) => {
        e.preventDefault();
        localStorage.removeItem('erp_user');
        window.location.href = '/login.html';
    });
});

// 2. VERİ DEPOSU (Sunucudaki SQLite veritabanından gelen verileri tutacak diziler)
let products = [];
let customers = [];
let orders = [];

// Sunucudaki /api/data adresine GET isteği atarak tüm tabloları çeken fonksiyon
async function loadFromServer() {
    try {
        const response = await fetch('/api/data');
        const data = await response.json();
        
        // Gelen verileri yerel değişkenlere aktarıp arayüzü çiziyoruz
        products = data.products || [];
        customers = data.customers || [];
        orders = data.orders || [];
        updateUI();
    } catch (error) {
        console.error("Sunucudan veri çekilirken hata oluştu:", error);
    }
}

// 3. MENÜ VE SAYFA GEÇİŞ MANTIĞI (SPA - Tek Sayfa Uygulaması)
const navLinks = document.querySelectorAll('.nav-link');
const pageSections = document.querySelectorAll('.page-section');
const pageTitle = document.getElementById('page-title');

navLinks.forEach(link => {
    link.addEventListener('click', function(e) {
        e.preventDefault(); // Linkin sayfayı yenilemesini engelle
        
        // Eğer tıklanan buton 'Çıkış Yap' ise sayfa geçişi yapma
        if (this.id === 'logout-btn') return;

        // Tüm menü linklerinden 'active' sınıfını kaldır, sadece tıklanana ekle
        navLinks.forEach(l => l.classList.remove('active'));
        this.classList.add('active');

        // Üstteki sayfa başlığını tıklanan menünün adıyla değiştir
        pageTitle.textContent = this.textContent;

        // Tüm bölümleri gizle, sadece data-target özelliği eşleşen bölümü görünür yap
        const targetId = this.getAttribute('data-target');
        pageSections.forEach(section => {
            section.classList.remove('active');
            if (section.id === targetId) {
                section.classList.add('active');
            }
        });
    });
});

// Uygulama ilk açıldığında veritabanındaki mevcut kayıtları getir
loadFromServer();

// 4. YENİ ÜRÜN EKLEME (POST /api/products)
document.getElementById('product-form').addEventListener('submit', async function(e) {
    e.preventDefault();
    const name = document.getElementById('product-name').value;
    const stock = parseInt(document.getElementById('product-stock').value);
    const price = parseFloat(document.getElementById('product-price').value);

    // Yeni ürünü sunucudaki SQLite veritabanına kaydetmesi için gönderiyoruz
    await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, stock, price })
    });

    this.reset(); // Form kutularını temizle
    await loadFromServer(); // Veritabanının son halini çekip ekranı yenile
});

// ÜRÜN SİLME (DELETE /api/products/:id)
async function deleteProduct(id) {
    // Kullanıcıdan yanlışlıkla silmeye karşı onay al
    if (!confirm("Bu ürünü silmek istediğinize emin misiniz?")) return;

    await fetch(`/api/products/${id}`, {
        method: 'DELETE'
    });

    await loadFromServer(); // Silindikten sonra güncel listeyi çek
}

// 5. YENİ MÜŞTERİ EKLEME (POST /api/customers)
document.getElementById('customer-form').addEventListener('submit', async function(e) {
    e.preventDefault();
    const name = document.getElementById('customer-name').value;
    const phone = document.getElementById('customer-phone').value;

    await fetch('/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone })
    });

    this.reset();
    await loadFromServer();
});

// 6. SİPARİŞ OLUŞTURMA (POST /api/orders)
document.getElementById('order-form').addEventListener('submit', async function(e) {
    e.preventDefault();
    const customerId = parseInt(document.getElementById('order-customer').value);
    const productId = parseInt(document.getElementById('order-product').value);
    const quantity = parseInt(document.getElementById('order-quantity').value);

    // Hesaplama ve stok düşme işlemlerini artık sunucu (Backend) güvenli şekilde yapıyor
    const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerId, productId, quantity })
    });

    const result = await response.json();

    // Eğer sunucu 'Yetersiz stok' gibi bir hata döndürdüyse kullanıcıya göster
    if (!response.ok) {
        alert(result.error || "Sipariş oluşturulurken bir hata oluştu!");
        return;
    }

    this.reset();
    await loadFromServer(); // Stok düştüğü ve sipariş eklendiği için ekranı güncelle
});

// 7. ARAYÜZÜ GÜNCELLEME (DOM Manipülasyonu)
function updateUI() {
    const productList = document.getElementById('product-list');
    const criticalStockList = document.getElementById('critical-stock-list');
    const customerList = document.getElementById('customer-list');
    const orderList = document.getElementById('order-list');
    const orderProductSelect = document.getElementById('order-product');
    const orderCustomerSelect = document.getElementById('order-customer');

    // Tabloları ve açılır menüleri eski verilerden temizle
    productList.innerHTML = '';
    criticalStockList.innerHTML = '';
    customerList.innerHTML = '';
    orderList.innerHTML = '';
    orderProductSelect.innerHTML = '<option value="">Ürün Seçiniz...</option>';
    orderCustomerSelect.innerHTML = '<option value="">Müşteri Seçiniz...</option>';

    // A. Ürünleri listele ve kritik stokları (5 altı) ayıkla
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

        // Sadece stoğu 0'dan büyük olan ürünleri sipariş ekranındaki listeye ekle
        if (p.stock > 0) {
            orderProductSelect.innerHTML += `<option value="${p.id}">${p.name} (Stok: ${p.stock} - ${p.price} ₺)</option>`;
        }
    });

    // B. Müşterileri listele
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

    // C. Siparişleri listele ve toplam ciroyu hesapla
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

    // D. Ana sayfadaki özet kartların sayılarını güncelle
    document.getElementById('total-products').textContent = products.length;
    document.getElementById('total-customers').textContent = customers.length;
    document.getElementById('total-orders').textContent = orders.length;
    document.getElementById('total-revenue').textContent = totalRevenue + ' ₺';
}