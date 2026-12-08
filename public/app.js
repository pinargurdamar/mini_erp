// =========================================================================
// 1. OTURUM VE ROL KONTROLÜ (GÜVENLİK DUVARI)
// =========================================================================
// Tarayıcının yerel hafızasından giriş yapmış kullanıcı bilgisini okuyoruz
const currentUser = JSON.parse(localStorage.getItem('erp_user'));

// Eğer kullanıcı giriş yapmamışsa (null ise), ana sayfayı göstermeden giriş ekranına yönlendir
if (!currentUser) {
    window.location.href = '/login.html';
}

// Sayfadaki tüm HTML etiketleri yüklendiğinde çalışacak başlangıç ayarları
window.addEventListener('DOMContentLoaded', () => {
    const headerTitle = document.querySelector('header h1');
    if (currentUser) {
        // Başlığın altına aktif kullanıcının adını ve yetki rolünü (Admin veya Staff) yazdır
        headerTitle.insertAdjacentHTML('afterend', `<p style="color:#7f8c8d; font-size:14px; margin-top:5px;">Aktif Kullanıcı: <strong>${currentUser.fullName}</strong> (Yetki: ${currentUser.role})</p>`);

        // ROL BAZLI YETKİLENDİRME (RBAC):
        // Eğer giriş yapan kişinin rolü 'Admin' değilse (örneğin 'Staff' / Satış Personeli ise)
        // sadece yöneticilere özel olan bölümleri (.admin-only) ekrandan gizle
        if (currentUser.role !== 'Admin') {
            document.querySelectorAll('.admin-only').forEach(el => {
                el.style.display = 'none';
            });
        }
    }

    // Çıkış Yap butonuna tıklandığında tarayıcıdaki oturum kartını sil ve login ekranına dön
    document.getElementById('logout-btn').addEventListener('click', (e) => {
        e.preventDefault();
        localStorage.removeItem('erp_user');
        window.location.href = '/login.html';
    });
});

// =========================================================================
// 2. VERİ DEPOSU VE SUNUCUDAN VERİ ÇEKME
// =========================================================================
let products = [];
let customers = [];
let orders = [];

// Backend'deki (server.js) SQLite veritabanından tüm verileri çeken asenkron fonksiyon
async function loadFromServer() {
    try {
        // fetch ile sunucuya GET isteği atıyoruz, cevap gelene kadar 'await' ile bekliyoruz
        const response = await fetch('/api/data');
        const data = await response.json();
        
        products = data.products || [];
        customers = data.customers || [];
        orders = data.orders || [];
        
        // Veriler geldikten sonra tüm tabloları ve özet kartları ekrana çiz
        updateUI();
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
        e.preventDefault(); // Sayfanın yeniden yüklenmesini engelle
        if (this.id === 'logout-btn') return;

        // Tüm menü linklerinden 'active' vurgusunu kaldır, sadece tıklanana ekle
        navLinks.forEach(l => l.classList.remove('active'));
        this.classList.add('active');

        // Sayfa başlığını güncelle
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

// Uygulama açıldığında ilk verileri sunucudan yükle
loadFromServer();

// =========================================================================
// 4. CANLI ARAMA / FİLTRELEME OLAYLARI (SEARCH)
// =========================================================================
// 'input' olayı: Kullanıcı arama kutusuna her harf yazdığında veya sildiğinde anında tetiklenir
document.getElementById('search-product').addEventListener('input', () => updateUI());
document.getElementById('search-customer').addEventListener('input', () => updateUI());

// =========================================================================
// 5. ÜRÜN, MÜŞTERİ VE SİPARİŞ İŞLEMLERİ (CRUD)
// =========================================================================
// YENİ ÜRÜN EKLEME
document.getElementById('product-form').addEventListener('submit', async function(e) {
    e.preventDefault();
    const name = document.getElementById('product-name').value;
    const stock = parseInt(document.getElementById('product-stock').value);
    const price = parseFloat(document.getElementById('product-price').value);

    // Sunucuya POST isteği göndererek SQLite'a yeni kayıt ekliyoruz
    await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, stock, price })
    });

    this.reset();
    await loadFromServer();
});

// ÜRÜN SİLME
async function deleteProduct(id) {
    if (!confirm("Bu ürünü kalıcı olarak silmek istediğinize emin misiniz?")) return;

    // URL'nin sonuna ürün ID'sini ekleyerek DELETE isteği gönderiyoruz
    await fetch(`/api/products/${id}`, { method: 'DELETE' });
    await loadFromServer();
}

// YENİ MÜŞTERİ EKLEME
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

// SİPARİŞ OLUŞTURMA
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

    // Sunucu yetersiz stok hatası dönerse kullanıcıyı uyar
    if (!response.ok) {
        alert(result.error || "Sipariş oluşturulamadı!");
        return;
    }

    this.reset();
    await loadFromServer();
});

// =========================================================================
// 6. YAZDIRILABİLİR FATURA / İRSALİYE OLUŞTURMA
// =========================================================================
function printInvoice(orderId) {
    // Tıklanan siparişin tüm bilgilerini 'orders' dizisinden buluyoruz
    const order = orders.find(o => o.id === orderId);
    if (!order) return;

    // Tarayıcıda 600x500 boyutlarında yeni bir yazdırma penceresi açıyoruz
    const invoiceWindow = window.open('', '_blank', 'width=600,height=550');
    
    // Açılan boş pencerenin içine profesyonel bir fatura şablonu yazdırıyoruz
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
                <h2>MİNİ ERP A.Ş.</h2>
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
            <script>
                // Pencere açılır açılmaz tarayıcının yazdır (PDF kaydet) ekranını tetikle
                window.print();
            <\/script>
        </body>
        </html>
    `);
    invoiceWindow.document.close();
}

// =========================================================================
// 7. TÜM EKRANI VE FİLTRELERİ GÜNCELLEME (DOM MANİPÜLASYONU)
// =========================================================================
function updateUI() {
    const productList = document.getElementById('product-list');
    const criticalStockList = document.getElementById('critical-stock-list');
    const customerList = document.getElementById('customer-list');
    const orderList = document.getElementById('order-list');
    const orderProductSelect = document.getElementById('order-product');
    const orderCustomerSelect = document.getElementById('order-customer');

    // Arama kutularındaki metinleri küçük harfe çevirerek alıyoruz (büyük/küçük harf duyarlılığını kaldırmak için)
    const productQuery = document.getElementById('search-product').value.toLowerCase();
    const customerQuery = document.getElementById('search-customer').value.toLowerCase();

    // Tabloları temizle
    productList.innerHTML = '';
    criticalStockList.innerHTML = '';
    customerList.innerHTML = '';
    orderList.innerHTML = '';
    orderProductSelect.innerHTML = '<option value="">Ürün Seçiniz...</option>';
    orderCustomerSelect.innerHTML = '<option value="">Müşteri Seçiniz...</option>';

    // A. ÜRÜNLERİ LİSTELE VE FİLTRELE
    products.forEach(p => {
        const isCritical = p.stock < 5;
        const badge = isCritical 
            ? '<span class="badge-low">Kritik Stok</span>' 
            : '<span class="badge-ok">Stokta Var</span>';

        // Ana sayfadaki kritik stok tablosu (aramadan etkilenmez, her zaman tüm kritik stokları gösterir)
        if (isCritical) {
            criticalStockList.innerHTML += `<tr><td>${p.name}</td><td><strong>${p.stock}</strong> adet</td></tr>`;
        }

        // Sipariş açılır menüsüne stoğu olan tüm ürünleri ekle
        if (p.stock > 0) {
            orderProductSelect.innerHTML += `<option value="${p.id}">${p.name} (Stok: ${p.stock} - ${p.price} ₺)</option>`;
        }

        // Arama kutusuna yazılan kelime ürün adının içinde geçiyorsa tabloya çiz
        if (p.name.toLowerCase().includes(productQuery)) {
            // YETKİ KONTROLÜ: Sadece 'Admin' rolündeki kullanıcıya Sil butonunu göster
            const deleteBtnHtml = (currentUser && currentUser.role === 'Admin')
                ? `<button class="btn-delete" onclick="deleteProduct(${p.id})">Sil</button>`
                : `<span style="color:#999; font-size:12px;">Yetki Yok</span>`;

            productList.innerHTML += `
                <tr>
                    <td>${p.name}</td>
                    <td><strong>${p.stock}</strong> adet</td>
                    <td>${p.price} ₺</td>
                    <td>${badge}</td>
                    <td>${deleteBtnHtml}</td>
                </tr>
            `;
        }
    });

    // B. MÜŞTERİLERİ LİSTELE VE FİLTRELE
    customers.forEach(c => {
        // Sipariş formundaki müşteri listesine her zaman ekle
        orderCustomerSelect.innerHTML += `<option value="${c.id}">${c.name}</option>`;

        // Arama kelimesi müşteri adında VEYA telefon numarasında geçiyorsa tabloya çiz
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

    // C. SİPARİŞLERİ LİSTELE VE CİROYU HESAPLA
    let totalRevenue = 0;
    orders.forEach(o => {
        totalRevenue += o.totalPrice;
        orderList.innerHTML += `
            <tr>
                <td>#${o.id}</td>
                <td>${o.customerName}</td>
                <td>${o.productName}</td>
                <td>${o.quantity} adet</td>
                <td><strong>${o.totalPrice} ₺</strong></td>
                <td><button class="btn-print" onclick="printInvoice(${o.id})">Fatura Yazdır</button></td>
            </tr>
        `;
    });

    // D. ÖZET KARTLARI GÜNCELLE
    document.getElementById('total-products').textContent = products.length;
    document.getElementById('total-customers').textContent = customers.length;
    document.getElementById('total-orders').textContent = orders.length;
    document.getElementById('total-revenue').textContent = totalRevenue + ' ₺';
}