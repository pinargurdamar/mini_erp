// Gerekli kütüphaneleri projemize dahil ediyoruz
const express = require('express');
const sqlite3 = require('./.gitignore/node_modules/node_modules/sqlite3/lib/sqlite3').verbose(); // SQLite veritabanı motoru (.verbose() hata ayıklamayı kolaylaştırır)
const path = require('path');

const app = express();
const PORT = 3000;

// Gelen isteklerdeki JSON verilerini okuyabilmek için ara yazılım (Middleware)
app.use(express.json());
// 'public' klasöründeki HTML, CSS ve JS dosyalarını dış dünyaya açıyoruz
app.use(express.static(path.join(__dirname, 'public')));

// 1. VERİTABANI BAĞLANTISI VE TABLO OLUŞTURMA
// 'erp.db' adında bir veritabanı dosyasına bağlanıyoruz (yoksa otomatik oluşturulur)
const db = new sqlite3.Database('./erp.db', (err) => {
    if (err) {
        console.error('Veritabanı bağlantı hatası:', err.message);
    } else {
        console.log('SQLite veritabanına (erp.db) başarıyla bağlanıldı.');
    }
});

// db.serialize: İçindeki SQL komutlarının sırayla (biri bitmeden diğerine geçmeden) çalışmasını garanti eder
db.serialize(() => {
    // ÜRÜNLER TABLOSU (id otomatik artan benzersiz anahtardır - PRIMARY KEY)
    db.run(`CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        stock INTEGER NOT NULL,
        price REAL NOT NULL
    )`);

    // MÜŞTERİLER TABLOSU (totalSpent varsayılan olarak 0 başlar)
    db.run(`CREATE TABLE IF NOT EXISTS customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        totalSpent REAL DEFAULT 0
    )`);

    // SİPARİŞLER TABLOSU
    db.run(`CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customerName TEXT NOT NULL,
        productName TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        totalPrice REAL NOT NULL
    )`);
});

// Örnek Kullanıcı Listesi (Giriş kontrolü için)
const USERS = [
    { username: 'admin', password: '1234', fullName: 'Pınar (Yönetici)', role: 'Admin' },
    { username: 'personel', password: '1234', fullName: 'Satış Personeli', role: 'Staff' }
];

// --- API UÇ NOKTALARI (ENDPOINTS) ---

// 1. KULLANICI GİRİŞİ (LOGIN)
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    const foundUser = USERS.find(u => u.username === username && u.password === password);

    if (foundUser) {
        res.json({
            success: true,
            user: { username: foundUser.username, fullName: foundUser.fullName, role: foundUser.role }
        });
    } else {
        res.status(401).json({ success: false, message: 'Geçersiz kullanıcı bilgileri' });
    }
});

// 2. TÜM VERİLERİ GETİR (SELECT SORGULARI)
app.get('/api/data', (req, res) => {
    // db.all: Tablodaki tüm satırları bir dizi (array) olarak getirir
    db.all('SELECT * FROM products', [], (err, products) => {
        if (err) return res.status(500).json({ error: err.message });

        db.all('SELECT * FROM customers', [], (err, customers) => {
            if (err) return res.status(500).json({ error: err.message });

            db.all('SELECT * FROM orders', [], (err, orders) => {
                if (err) return res.status(500).json({ error: err.message });

                // 3 tablodan gelen verileri tek bir JSON paketinde Frontend'e gönderiyoruz
                res.json({ products, customers, orders });
            });
        });
    });
});

// 3. YENİ ÜRÜN EKLE (INSERT SORGUSU)
app.post('/api/products', (req, res) => {
    const { name, stock, price } = req.body;
    // Soru işaretleri (?) SQL Injection saldırılarını önlemek için kullanılan güvenli parametrelerdir
    const sql = 'INSERT INTO products (name, stock, price) VALUES (?, ?, ?)';
    
    // function(err) kullanıyoruz çünkü 'this.lastID' ile veritabanının verdiği yeni ID'ye erişeceğiz
    db.run(sql, [name, stock, price], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ id: this.lastID, name, stock, price });
    });
});

// 4. ÜRÜN SİL (DELETE SORGUSU)
// ':id' URL üzerinden dinamik olarak gelen ürün numarasıdır (Örn: /api/products/5)
app.delete('/api/products/:id', (req, res) => {
    const id = req.params.id;
    db.run('DELETE FROM products WHERE id = ?', [id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

// 5. YENİ MÜŞTERİ EKLE (INSERT SORGUSU)
app.post('/api/customers', (req, res) => {
    const { name, phone } = req.body;
    const sql = 'INSERT INTO customers (name, phone, totalSpent) VALUES (?, ?, 0)';
    
    db.run(sql, [name, phone], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ id: this.lastID, name, phone, totalSpent: 0 });
    });
});

// 6. SİPARİŞ OLUŞTUR VE İLİŞKİLİ TABLOLARI GÜNCELLE (ERP İŞ MANTIĞI)
app.post('/api/orders', (req, res) => {
    const { customerId, productId, quantity } = req.body;

    // Önce veritabanından ilgili ürünü buluyoruz (db.get tek bir satır getirir)
    db.get('SELECT * FROM products WHERE id = ?', [productId], (err, product) => {
        if (err || !product) return res.status(404).json({ error: 'Ürün bulunamadı!' });

        // Stok kontrolü
        if (quantity > product.stock) {
            return res.status(400).json({ error: `Yetersiz stok! Mevcut stok: ${product.stock}` });
        }

        // Sonra ilgili müşteriyi buluyoruz
        db.get('SELECT * FROM customers WHERE id = ?', [customerId], (err, customer) => {
            if (err || !customer) return res.status(404).json({ error: 'Müşteri bulunamadı!' });

            const orderTotal = quantity * product.price;

            // A. Ürün stoğunu azalt (UPDATE SORGUSU)
            db.run('UPDATE products SET stock = stock - ? WHERE id = ?', [quantity, productId]);

            // B. Müşterinin toplam harcamasını artır (UPDATE SORGUSU)
            db.run('UPDATE customers SET totalSpent = totalSpent + ? WHERE id = ?', [orderTotal, customerId]);

            // C. Yeni siparişi orders tablosuna kaydet (INSERT SORGUSU)
            const orderSql = 'INSERT INTO orders (customerName, productName, quantity, totalPrice) VALUES (?, ?, ?, ?)';
            db.run(orderSql, [customer.name, product.name, quantity, orderTotal], function(err) {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ success: true, orderId: this.lastID });
            });
        });
    });
});


// 7. MEVCUT ÜRÜNE STOK EKLEME VEYA FİYAT GÜNCELLEME (HTTP PUT METODU)
// ':id' kısmı URL'den gelen ürün kimliğidir (Örn: /api/products/3)
app.put('/api/products/:id', (req, res) => {
    const productId = req.params.id; // URL'deki ürün ID'sini yakalıyoruz
    const { addedStock, newPrice } = req.body; // Tarayıcıdan gönderilen eklenecek stok ve yeni fiyat bilgisi

    // SQL UPDATE sorgusu:
    // 'stock = stock + ?' mevcut stoğun üzerine yeni gelen adedi ekler.
    // 'price = ?' birim fiyatı yeni girilen değerle değiştirir.
    // 'WHERE id = ?' SADECE bu ID'ye sahip ürünün güncellenmesini sağlar (Bunu unutursak tüm ürünler güncellenir!)
    const sql = 'UPDATE products SET stock = stock + ?, price = ? WHERE id = ?';

    db.run(sql, [addedStock, newPrice, productId], function(err) {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        // this.changes: Veritabanında kaç satırın etkilendiğini gösterir (1 ise başarılıdır)
        res.json({ success: true, updatedRows: this.changes });
    });
});

// Sunucuyu başlat
app.listen(PORT, () => {
    console.log(`Sunucu çalışıyor! Tarayıcıdan açmak için: http://localhost:${PORT}`);
});