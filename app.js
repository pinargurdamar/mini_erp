// Verileri tarayıcı hafızasından (LocalStorage) çek, yoksa boş liste başlat
let products = JSON.parse(localStorage.getItem('erp_products')) || [];
let orders = JSON.parse(localStorage.getItem('erp_orders')) || [];

// HTML Elementleri
const productForm = document.getElementById('product-form');
const orderForm = document.getElementById('order-form');
const productList = document.getElementById('product-list');
const orderList = document.getElementById('order-list');
const orderProductSelect = document.getElementById('order-product');

// Sayfa ilk açıldığında kayıtlı verileri ekrana bas
updateUI();

// 1. ÜRÜN EKLEME İŞLEMİ
productForm.addEventListener('submit', function(e) {
    e.preventDefault();

    const name = document.getElementById('product-name').value;
    const stock = parseInt(document.getElementById('product-stock').value);
    const price = parseFloat(document.getElementById('product-price').value);

    const newProduct = {
        id: Date.now(),
        name: name,
        stock: stock,
        price: price
    };

    products.push(newProduct);
    saveData();
    updateUI();
    productForm.reset();
});

// 2. SİPARİŞ OLUŞTURMA VE STOK DÜŞME İŞLEMİ (ERP İŞ MANTIĞI)
orderForm.addEventListener('submit', function(e) {
    e.preventDefault();

    const customerName = document.getElementById('customer-name').value;
    const productId = parseInt(orderProductSelect.value);
    const quantity = parseInt(document.getElementById('order-quantity').value);

    // Seçilen ürünü listeden bul
    const selectedProduct = products.find(p => p.id === productId);

    if (!selectedProduct) {
        alert("Lütfen geçerli bir ürün seçin!");
        return;
    }

    // KONTROL: Stok yeterli mi?
    if (quantity > selectedProduct.stock) {
        alert(`Yetersiz stok! Mevcut stok sadece ${selectedProduct.stock} adet.`);
        return; // İşlemi durdur
    }

    // STOKTAN DÜŞ
    selectedProduct.stock -= quantity;

    // Siparişi kaydet
    const newOrder = {
        id: Date.now(),
        customer: customerName,
        productName: selectedProduct.name,
        quantity: quantity,
        totalPrice: quantity * selectedProduct.price
    };

    orders.push(newOrder);
    saveData();
    updateUI();
    orderForm.reset();
});

// Verileri tarayıcıya kalıcı olarak kaydetme fonksiyonu
function saveData() {
    localStorage.setItem('erp_products', JSON.stringify(products));
    localStorage.setItem('erp_orders', JSON.stringify(orders));
}

// Tüm ekranı (tablolar, açılır menü ve özet kartlar) güncelleyen ana fonksiyon
function updateUI() {
    // A. Ürün Tablosunu Güncelle
    productList.innerHTML = '';
    orderProductSelect.innerHTML = '<option value="">Ürün Seçiniz...</option>';

    products.forEach(product => {
        // Stok durumuna göre rozet belirle (5'in altındaysa Kritik Stok)
        const statusBadge = product.stock < 5 
            ? '<span class="badge-low">Kritik Stok</span>' 
            : '<span class="badge-ok">Stokta Var</span>';

        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${product.name}</td>
            <td><strong>${product.stock}</strong> adet</td>
            <td>${product.price} ₺</td>
            <td>${statusBadge}</td>
        `;
        productList.appendChild(row);

        // Sipariş formundaki ürün seçme menüsüne de ekle
        if (product.stock > 0) {
            const option = document.createElement('option');
            option.value = product.id;
            option.textContent = `${product.name} (Stok: ${product.stock} - ${product.price} ₺)`;
            orderProductSelect.appendChild(option);
        }
    });

    // B. Sipariş Tablosunu Güncelle
    orderList.innerHTML = '';
    let totalRevenue = 0;

    orders.forEach(order => {
        totalRevenue += order.totalPrice;
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${order.customer}</td>
            <td>${order.productName}</td>
            <td>${order.quantity} adet</td>
            <td><strong>${order.totalPrice} ₺</strong></td>
        `;
        orderList.appendChild(row);
    });

    // C. Üstteki Özet Kartları Güncelle
    document.getElementById('total-products').textContent = products.length;
    document.getElementById('total-orders').textContent = orders.length;
    document.getElementById('total-revenue').textContent = totalRevenue + ' ₺';
}