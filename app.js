// Ürünleri tutacağımız liste (Şimdilik tarayıcı hafızasında)
let products = [];

const productForm = document.getElementById('product-form');
const productList = document.getElementById('product-list');
const totalProductsEl = document.getElementById('total-products');

// Form gönderildiğinde çalışacak fonksiyon
productForm.addEventListener('submit', function(e) {
    e.preventDefault(); // Sayfanın yenilenmesini engeller

    // Inputlardan değerleri al
    const name = document.getElementById('product-name').value;
    const stock = parseInt(document.getElementById('product-stock').value);
    const price = parseFloat(document.getElementById('product-price').value);

    // Yeni ürün objesi oluştur
    const newProduct = {
        id: Date.now(), // Benzersiz bir ID
        name: name,
        stock: stock,
        price: price
    };

    // Listeye ekle ve ekranı güncelle
    products.push(newProduct);
    renderProducts();
    
    // Formu temizle
    productForm.reset();
});

// Tabloyu ve sayaçları güncelleyen fonksiyon
function renderProducts() {
    productList.innerHTML = ''; // Önce tabloyu temizle

    products.forEach(function(product) {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${product.name}</td>
            <td>${product.stock} adet</td>
            <td>${product.price} ₺</td>
        `;
        productList.appendChild(row);
    });

    // Toplam ürün çeşidi kartını güncelle
    totalProductsEl.textContent = products.length;
}