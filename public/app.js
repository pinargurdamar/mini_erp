// =========================================================================
// 1. OTURUM VE ROL KONTROLÜ (GÜVENLİK DUVARI)
// =========================================================================
// Tarayıcı hafızasından giriş yapmış kullanıcı bilgisini okuyoruz
const currentUser = JSON.parse(localStorage.getItem('erp_user'));

// Kullanıcı giriş yapmamışsa ana sayfayı göstermeden giriş ekranına yönlendir
if (!currentUser) {
    window.location.href = '/login.html';
}

// Sayfadaki tüm HTML etiketleri tarayıcıya yüklendiğinde çalışacak başlangıç ayarları
window.addEventListener('DOMContentLoaded', () => {
    const headerTitle = document.querySelector('header h1');
    if (currentUser) {
        // Başlığın hemen altına aktif kullanıcının adını ve yetki rolünü yazdır
        headerTitle.insertAdjacentHTML('afterend', `<p style="color:#94a3b8; font-size:14px; margin-top:5px;">Aktif Kullanıcı: <strong>${currentUser.fullName}</strong> (Yetki: ${currentUser.role})</p>`);

        // ROL BAZLI YETKİLENDİRME (RBAC):
        // Eğer kullanıcı 'Admin' değilse, HTML'de 'admin-only' sınıfına sahip tüm menü ve formları gizle
        if (currentUser.role !== 'Admin') {
            document.querySelectorAll('.admin-only').forEach(el => {
                el.style.display = 'none';
            });
        }
    }

    // Çıkış Yap butonuna basıldığında oturum kartını sil ve giriş ekranına at
    document.getElementById('logout-btn').addEventListener('click', (e) => {
        e.preventDefault();
        localStorage.removeItem('erp_user');
        window.location.href = '/login.html';
    });
});

// =========================================================================
// 2. VERİ DEPOSU VE SUNUCUDAN VERİ ÇEKME
// =========================================================================
// SQLite veritabanından gelen tabloları tarayıcı hafızasında tutacak diziler (Arrays)
let products = [];
let customers = [];
let orders = [];
let users = [];

// Sunucudaki /api/data adresine HTTP GET isteği atarak güncel verileri çeken asenkron fonksiyon
async function loadFromServer() {
    try {
        const response = await fetch('/api/data');
        const data = await response.json(); // Gelen metin verisini JavaScript nesnesine çevir
        
        products = data.products || [];
        customers = data.customers || [];
        orders = data.orders || [];
        users = data.users || [];
        
        updateUI(); // Veriler geldikten sonra tüm ekranı yeniden çiz
    } catch (error) {
        console.error("Sunucudan veri çekilirken hata oluştu:", error);
    }
}

// =========================================================================
// 3. MENÜ VE SAYFA GEÇİŞ MANTIĞI (SPA - Single Page Application)
// =========================================================================
const navLinks = document.querySelectorAll('.nav-link');
const pageSections = document.querySelectorAll('.page-section');
const pageTitle = document.getElementById('page-title');

navLinks.forEach(link => {
    link.addEventListener('click', function(e) {
        e.preventDefault(); // Linkin sayfayı yenilemesini engelle
        if (this.id === 'logout-btn') return;

        // Tüm menü linklerinden 'active' vurgusunu kaldır, tıklanana ekle
        navLinks.forEach(l => l.classList.remove('active'));
        this.classList.add('active');

        // Üstteki ana başlığı tıklanan menünün ismiyle güncelle
        pageTitle.textContent = this.textContent;

        // Sadece tıklanan linkin 'data-target' özelliğindeki bölümü göster, diğerlerini gizle
        const targetId = this.getAttribute('data-target');
        pageSections.forEach(section => {
            section.classList.remove('active');
            if (section.id === targetId) {
                section.classList.add('active');
            }
        });
    });
});

// Sayfa ilk açıldığında sunucudan verileri yükle
loadFromServer();

// =========================================================================
// 4. CANLI ARAMA OLAYLARI (INPUT EVENT)
// =========================================================================
document.getElementById('search-product').addEventListener('input', () => updateUI());
document.getElementById('search-customer').addEventListener('input', () => updateUI());

// =========================================================================
// 5. ÜRÜN, MÜŞTERİ, SİPARİŞ VE PERSONEL İŞLEMLERİ (CRUD)
// =========================================================================
// ÜRÜN EKLEME (HTTP POST)
document.getElementById('product-form').addEventListener('submit', async function(e) {
    e.preventDefault();
    const name = document.getElementById('product-name').value;
    const stock = parseInt(document.getElementById('product-stock').value);
    const price = parseFloat(document.getElementById('product-price').value);

    await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, stock, price })
    });

    this.reset();
    await loadFromServer();
});

// ÜRÜN SİLME (HTTP DELETE)
async function deleteProduct(id) {
    if (!confirm("Bu ürünü kalıcı olarak silmek istediğinize emin misiniz?")) return;
    await fetch(`/api/products/${id}`, { method: 'DELETE' });
    await loadFromServer();
}

// ÜRÜN STOK & FİYAT GÜNCELLEME (MODAL + HTTP PUT)
function openEditModal(id) {
    const product = products.find(p => p.id === id);
    if (!product) return;

    document.getElementById('modal-product-title').textContent = `${product.name} (Mevcut Stok: ${product.stock})`;
    document.getElementById('edit-product-id').value = product.id;
    document.getElementById('edit-added-stock').value = 0;
    document.getElementById('edit-new-price').value = product.price;
    document.getElementById('edit-modal').style.display = 'flex';
}

function closeEditModal() {
    document.getElementById('edit-modal').style.display = 'none';
}

document.getElementById('edit-product-form').addEventListener('submit', async function(e) {
    e.preventDefault();
    const id = document.getElementById('edit-product-id').value;
    const addedStock = parseInt(document.getElementById('edit-added-stock').value);
    const newPrice = parseFloat(document.getElementById('edit-new-price').value);

    await fetch(`/api/products/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ addedStock, newPrice })
    });

    closeEditModal();
    await loadFromServer();
});

// MÜŞTERİ EKLEME (HTTP POST)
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

// SİPARİŞ OLUŞTURMA (HTTP POST)
document.getElementById('order-form').addEventListener('submit', async function(e) {
    e.preventDefault();
    const customerId = parseInt(document.getElementById('order-customer').value);
    const productId = parseInt(document.getElementById('order-product').value);
    const quantity = parseInt(document.getElementById('order-quantity').value);

    const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerId, productId, quantity })
    });

    const result = await response.json();
    if (!response.ok) {
        alert(result.error || "Sipariş oluşturulamadı!");
        return;
    }

    this.reset();
    await loadFromServer();
});

// YENİ EKLENEN FONKSİYON: SİPARİŞ İPTALİ VE STOK İADESİ (HTTP DELETE)
async function cancelOrder(orderId) {
    // Kullanıcıya işlemin sonuçlarını açıklayan net bir onay penceresi gösteriyoruz
    if (!confirm("Bu siparişi iptal etmek istediğinize emin misiniz?\n(Satılan ürün adedi stoğa geri eklenecek ve tutar müşteri bakiyesinden düşülecektir.)")) {
        return; // Kullanıcı 'İptal' derse fonksiyondan çık, hiçbir şey yapma
    }

    // Sunucudaki /api/orders/:id uç noktasına DELETE isteği gönderiyoruz
    const response = await fetch(`/api/orders/${orderId}`, {
        method: 'DELETE'
    });

    const result = await response.json();
    if (!response.ok) {
        alert(result.error || "Sipariş iptal edilirken bir hata oluştu!");
        return;
    }

    // Veritabanında stoklar geri yüklendiği için tüm ekranı (Dashboard, Ürünler, Müşteriler, Siparişler) yeniliyoruz
    await loadFromServer();
}

// YENİ PERSONEL / KULLANICI EKLEME (HTTP POST)
document.getElementById('user-form').addEventListener('submit', async function(e) {
    e.preventDefault();
    const fullName = document.getElementById('user-fullname').value;
    const username = document.getElementById('user-username').value;
    const password = document.getElementById('user-password').value;
    const role = document.getElementById('user-role').value;

    const response = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, username, password, role })
    });

    const result = await response.json();
    if (!response.ok) {
        alert(result.error || "Kullanıcı oluşturulamadı!");
        return;
    }

    this.reset();
    await loadFromServer();
});

// KULLANICI SİLME (HTTP DELETE)
async function deleteUser(id) {
    if (currentUser && currentUser.id === id) {
        alert("Kendi aktif yönetici hesabınızı silemezsiniz!");
        return;
    }
    if (!confirm("Bu personel hesabını silmek istediğinize emin misiniz?")) return;

    await fetch(`/api/users/${id}`, { method: 'DELETE' });
    await loadFromServer();
}

// =========================================================================
// 6. YAZDIRILABİLİR FATURA OLUŞTURMA
// =========================================================================
function printInvoice(orderId) {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;

    const invoiceWindow = window.open('', '_blank', 'width=600,height=550');
    invoiceWindow.document.write(`
        <html>
        <head>
            <title>Fatura #${order.id}</title>
            <style>
                body { font-family: Arial, sans-serif; padding: 30px; color: #333; }
                .header { display: flex; justify-content: space-between; border-bottom: 2px solid #2c3e50; padding-bottom: 10px; }
                .details { margin: 20px 0; line-height: 1.8; }
                table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                th, td { border: 1px solid #ddd; padding: 10px; text-align: left; }
                th { background-color: #f4f6f9; }
                .total { text-align: right; font-size: 18px; margin-top: 20px; font-weight: bold; }
            </style>
        </head>
        <body>
            <div class="header">
                <h2>PSG</h2>
                <div><strong>FATURA / SATIŞ FİŞİ</strong><br>Belge No: #${order.id}</div>
            </div>
            <div class="details">
                <strong>Sayın / Firma:</strong> ${order.customerName}<br>
                <strong>Düzenleyen Personel:</strong> ${currentUser.fullName}<br>
                <strong>Tarih:</strong> ${new Date().toLocaleDateString('tr-TR')}
            </div>
            <table>
                <thead>
                    <tr>
                        <th>Ürün / Hizmet</th>
                        <th>Miktar</th>
                        <th>Toplam Tutar</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>${order.productName}</td>
                        <td>${order.quantity} Adet</td>
                        <td>${order.totalPrice} ₺</td>
                    </tr>
                </tbody>
            </table>
            <div class="total">GENEL TOPLAM: ${order.totalPrice} ₺</div>
            <script>window.print();<\/script>
        </body>
        </html>
    `);
    invoiceWindow.document.close();
}

// =========================================================================
// 7. TÜM EKRANI GÜNCELLEME (DOM MANİPÜLASYONU)
// =========================================================================
function updateUI() {
    const productList = document.getElementById('product-list');
    const criticalStockList = document.getElementById('critical-stock-list');
    const customerList = document.getElementById('customer-list');
    const orderList = document.getElementById('order-list');
    const userList = document.getElementById('user-list');
    const orderProductSelect = document.getElementById('order-product');
    const orderCustomerSelect = document.getElementById('order-customer');

    const productQuery = document.getElementById('search-product').value.toLowerCase();
    const customerQuery = document.getElementById('search-customer').value.toLowerCase();

    // Tabloları eski HTML satırlarından temizle
    productList.innerHTML = '';
    criticalStockList.innerHTML = '';
    customerList.innerHTML = '';
    orderList.innerHTML = '';
    if (userList) userList.innerHTML = '';
    orderProductSelect.innerHTML = '<option value="">Ürün Seçiniz...</option>';
    orderCustomerSelect.innerHTML = '<option value="">Müşteri Seçiniz...</option>';

    // A. ÜRÜNLER TABLOSU
    products.forEach(p => {
        const isCritical = p.stock < 5;
        const badge = isCritical ? '<span class="badge-low">Kritik Stok</span>' : '<span class="badge-ok">Stokta Var</span>';

        if (isCritical) {
            criticalStockList.innerHTML += `<tr><td>${p.name}</td><td><strong>${p.stock}</strong> adet</td></tr>`;
        }
        if (p.stock > 0) {
            orderProductSelect.innerHTML += `<option value="${p.id}">${p.name} (Stok: ${p.stock} - ${p.price} ₺)</option>`;
        }
        if (p.name.toLowerCase().includes(productQuery)) {
            const actionButtonsHtml = (currentUser && currentUser.role === 'Admin')
                ? `<button class="btn-edit" onclick="openEditModal(${p.id})">+ Stok / Fiyat</button>
                   <button class="btn-delete" onclick="deleteProduct(${p.id})">Sil</button>`
                : `<span style="color:#94a3b8; font-size:12px;">Yetki Yok</span>`;

            productList.innerHTML += `
                <tr>
                    <td>${p.name}</td>
                    <td><strong>${p.stock}</strong> adet</td>
                    <td>${p.price} ₺</td>
                    <td>${badge}</td>
                    <td>${actionButtonsHtml}</td>
                </tr>
            `;
        }
    });

    // B. MÜŞTERİLER TABLOSU
    customers.forEach(c => {
        orderCustomerSelect.innerHTML += `<option value="${c.id}">${c.name}</option>`;
        if (c.name.toLowerCase().includes(customerQuery) || c.phone.includes(customerQuery)) {
            customerList.innerHTML += `
                <tr>
                    <td>${c.name}</td>
                    <td>${c.phone}</td>
                    <td><strong>${c.totalSpent} ₺</strong></td>
                </tr>
            `;
        }
    });

    // C. SİPARİŞLER TABLOSU (Fatura Yazdır + Admin için İptal Et Butonu)
    let totalRevenue = 0;
    orders.forEach(o => {
        totalRevenue += o.totalPrice;

        // YETKİ KONTROLÜ: Sadece 'Admin' rolündeki kullanıcı sipariş iptal edebilir
        const cancelBtnHtml = (currentUser && currentUser.role === 'Admin')
            ? `<button class="btn-delete" style="margin-left:6px;" onclick="cancelOrder(${o.id})">İptal Et</button>`
            : '';

        orderList.innerHTML += `
            <tr>
                <td>#${o.id}</td>
                <td>${o.customerName}</td>
                <td>${o.productName}</td>
                <td>${o.quantity} adet</td>
                <td><strong>${o.totalPrice} ₺</strong></td>
                <td>
                    <button class="btn-print" onclick="printInvoice(${o.id})">Fatura Yazdır</button>
                    ${cancelBtnHtml}
                </td>
            </tr>
        `;
    });

    // D. PERSONEL / KULLANICI TABLOSU
    if (userList) {
        users.forEach(u => {
            const roleBadge = u.role === 'Admin'
                ? '<span class="badge-low">Admin (Yönetici)</span>'
                : '<span class="badge-ok">Staff (Personel)</span>';

            userList.innerHTML += `
                <tr>
                    <td>${u.fullName}</td>
                    <td><strong>${u.username}</strong></td>
                    <td>${roleBadge}</td>
                    <td><button class="btn-delete" onclick="deleteUser(${u.id})">Sil</button></td>
                </tr>
            `;
        });
    }

    // E. ANA SAYFA ÖZET KARTLARI
    document.getElementById('total-products').textContent = products.length;
    document.getElementById('total-customers').textContent = customers.length;
    document.getElementById('total-orders').textContent = orders.length;
    document.getElementById('total-revenue').textContent = totalRevenue + ' ₺';
}