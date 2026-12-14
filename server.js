// Gerekli yerleşik ve harici modülleri projeye dahil ediyoruz
const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const crypto = require('crypto'); // Node.js'in yerleşik şifreleme (hashing) kütüphanesi
const path = require('path');

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// =========================================================================
// ŞİFRE HASHLEME YARDIMCI FONKSİYONU (SHA-256)
// =========================================================================
// Düz metin olarak gelen şifreyi (Örn: '1234') geri döndürülemez 64 karakterlik
// karmaşık bir özete (hash) dönüştürür. Veritabanı çalınsa bile gerçek şifre okunamaz.
function hashPassword(password) {
    return crypto.createHash('sha256').update(password).digest('hex');
}

// =========================================================================
// 1. VERİTABANI BAĞLANTISI VE TABLOLAR
// =========================================================================
const db = new sqlite3.Database('./erp.db', (err) => {
    if (err) console.error('Veritabanı bağlantı hatası:', err.message);
    else console.log('SQLite veritabanına (erp.db) başarıyla bağlanıldı.');
});

db.serialize(() => {
    // KULLANICILAR TABLOSU (Artık kullanıcılar da veritabanında kalıcı tutulacak!)
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        fullName TEXT NOT NULL,
        role TEXT NOT NULL
    )`);

    // İLK KURULUM KONTROLÜ: Eğer users tablosu tamamen boşsa varsayılan
    // Admin ve Personeli ekle
    db.get('SELECT COUNT(*) AS count FROM users', (err, row) => {
        if (row && row.count === 0) {
            const insertUser = 'INSERT INTO users (username, password, fullName, role) VALUES (?, ?, ?, ?)';
            // Dikkat: Şifreleri düz metin değil, hashPassword() ile şifreleyerek kaydediyoruz!
            db.run(insertUser, ['admin', hashPassword('1234'), 'Pınar Gürdamar', 'Admin']);
            db.run(insertUser, ['personel', hashPassword('1234'), 'Satış Personeli', 'Staff']);
            console.log('Varsayılan kullanıcılar şifrelenerek veritabanına eklendi.');
        }
    });

    // ÜRÜNLER TABLOSU
    db.run(`CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        stock INTEGER NOT NULL,
        price REAL NOT NULL
    )`);

    // MÜŞTERİLER TABLOSU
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

// =========================================================================
// 2. API UÇ NOKTALARI (ENDPOINTS)
// =========================================================================

// A. KULLANICI GİRİŞ KONTROLÜ (LOGIN - SQL SORGUSU İLE)
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    // Kullanıcının girdiği şifreyi de aynı algoritmayla hashleyip veritabanındakiyle karşılaştırıyoruz
    const hashed = hashPassword(password);

    db.get('SELECT id, username, fullName, role FROM users WHERE username = ? AND password = ?', [username, hashed], (err, user) => {
        if (err) return res.status(500).json({ success: false, message: 'Sunucu hatası' });

        if (user) {
            res.json({ success: true, user });
        } else {
            res.status(401).json({ success: false, message: 'Geçersiz kullanıcı bilgileri' });
        }
    });
});

// B. TÜM VERİLERİ GETİR (ÜRÜNLER, MÜŞTERİLER, SİPARİŞLER VE KULLANICILAR)
app.get('/api/data', (req, res) => {
    db.all('SELECT * FROM products', [], (err, products) => {
        if (err) return res.status(500).json({ error: err.message });

        db.all('SELECT * FROM customers', [], (err, customers) => {
            if (err) return res.status(500).json({ error: err.message });

            db.all('SELECT * FROM orders', [], (err, orders) => {
                if (err) return res.status(500).json({ error: err.message });

                // Güvenlik kuralı: Kullanıcıları çekerken 'password' sütununu ASLA çekmiyoruz!
                db.all('SELECT id, username, fullName, role FROM users', [], (err, users) => {
                    if (err) return res.status(500).json({ error: err.message });

                    res.json({ products, customers, orders, users });
                });
            });
        });
    });
});

// C. YENİ PERSONEL / KULLANICI EKLEME API'Sİ
app.post('/api/users', (req, res) => {
    const { username, password, fullName, role } = req.body;
    const hashed = hashPassword(password); // Şifreyi hashle

    const sql = 'INSERT INTO users (username, password, fullName, role) VALUES (?, ?, ?, ?)';
    db.run(sql, [username, hashed, fullName, role], function(err) {
        if (err) {
            // Eğer aynı kullanıcı adı zaten varsa SQLite UNIQUE hatası verir
            return res.status(400).json({ error: 'Bu kullanıcı adı zaten kullanılıyor!' });
        }
        res.json({ success: true, id: this.lastID });
    });
});

// D. KULLANICI SİLME API'Sİ
app.delete('/api/users/:id', (req, res) => {
    const id = req.params.id;
    db.run('DELETE FROM users WHERE id = ?', [id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

// E. ÜRÜN EKLEME, GÜNCELLEME VE SİLME API'LERİ
app.post('/api/products', (req, res) => {
    const { name, stock, price } = req.body;
    db.run('INSERT INTO products (name, stock, price) VALUES (?, ?, ?)', [name, stock, price], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ id: this.lastID });
    });
});

app.put('/api/products/:id', (req, res) => {
    const { addedStock, newPrice } = req.body;
    db.run('UPDATE products SET stock = stock + ?, price = ? WHERE id = ?', [addedStock, newPrice, req.params.id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

app.delete('/api/products/:id', (req, res) => {
    db.run('DELETE FROM products WHERE id = ?', [req.params.id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

// F. MÜŞTERİ EKLEME API'Sİ
app.post('/api/customers', (req, res) => {
    const { name, phone } = req.body;
    db.run('INSERT INTO customers (name, phone, totalSpent) VALUES (?, ?, 0)', [name, phone], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ id: this.lastID });
    });
});

// G. SİPARİŞ OLUŞTURMA VE İLİŞKİLİ TABLOLARI GÜNCELLEME
app.post('/api/orders', (req, res) => {
    const { customerId, productId, quantity } = req.body;

    db.get('SELECT * FROM products WHERE id = ?', [productId], (err, product) => {
        if (err || !product) return res.status(404).json({ error: 'Ürün bulunamadı!' });
        if (quantity > product.stock) return res.status(400).json({ error: `Yetersiz stok! Mevcut stok: ${product.stock}` });

        db.get('SELECT * FROM customers WHERE id = ?', [customerId], (err, customer) => {
            if (err || !customer) return res.status(404).json({ error: 'Müşteri bulunamadı!' });

            const orderTotal = quantity * product.price;

            db.run('UPDATE products SET stock = stock - ? WHERE id = ?', [quantity, productId]);
            db.run('UPDATE customers SET totalSpent = totalSpent + ? WHERE id = ?', [orderTotal, customerId]);

            const orderSql = 'INSERT INTO orders (customerName, productName, quantity, totalPrice) VALUES (?, ?, ?, ?)';
            db.run(orderSql, [customer.name, product.name, quantity, orderTotal], function(err) {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ success: true, orderId: this.lastID });
            });
        });
    });
});


// =========================================================================
// H. SİPARİŞ İPTALİ VE OTOMATİK STOK / CARİ İADESİ (HTTP DELETE)
// =========================================================================
// ':id' URL üzerinden gelen iptal edilecek sipariş numarasıdır (Örn: /api/orders/4)
app.delete('/api/orders/:id', (req, res) => {
    const orderId = req.params.id; // URL'deki sipariş ID'sini yakalıyoruz

    // 1. AŞAMA: Siparişi silmeden önce detaylarını (hangi ürün, kaç adet, hangi müşteri, kaç TL) öğrenmeliyiz.
    // Çünkü sildikten sonra bu bilgilere ulaşamayız!
    db.get('SELECT * FROM orders WHERE id = ?', [orderId], (err, order) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!order) return res.status(404).json({ error: 'İptal edilecek sipariş bulunamadı!' });

        // 2. AŞAMA: Satılan adedi ürünün stoğuna geri ekle (Stok İadesi)
        // Dikkat: Sipariş tablosunda ürünün adını (productName) tuttuğumuz için WHERE name = ? ile eşleştiriyoruz.
        db.run('UPDATE products SET stock = stock + ? WHERE name = ?', [order.quantity, order.productName], (err) => {
            if (err) console.error('Stok iade hatası:', err.message);
        });

        // 3. AŞAMA: Sipariş tutarını müşterinin toplam harcamasından geri düş (Cari İadesi)
        // SQL 'MAX(0, totalSpent - ?)' fonksiyonu: Olur da bir hata olursa bakiyenin 0'ın altına (-50 TL gibi) düşmesini engeller!
        db.run('UPDATE customers SET totalSpent = MAX(0, totalSpent - ?) WHERE name = ?', [order.totalPrice, order.customerName], (err) => {
            if (err) console.error('Müşteri bakiye iade hatası:', err.message);
        });

        // 4. AŞAMA: Artık stok ve müşteri bakiyesi düzeltildiğine göre siparişi tablodan silebiliriz
        db.run('DELETE FROM orders WHERE id = ?', [orderId], function(err) {
            if (err) return res.status(500).json({ error: err.message });
            
            // Frontend'e işlemin başarıyla tamamlandığını bildiriyoruz
            res.json({ success: true, message: 'Sipariş iptal edildi, stok ve müşteri bakiyesi geri yüklendi.' });
        });
    });
});

app.listen(PORT, () => {
    console.log(`Sunucu çalışıyor! Tarayıcıdan açmak için: http://localhost:${PORT}`);
});