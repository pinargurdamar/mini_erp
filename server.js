const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const DATA_FILE = path.join(__dirname, 'database.json');

if (!fs.existsSync(DATA_FILE)) {
    const initialData = { products: [], customers: [], orders: [] };
    fs.writeFileSync(DATA_FILE, JSON.stringify(initialData, null, 2));
}

// Örnek Kullanıcı Listesi (İleride veritabanına taşınabilir)
const USERS = [
    { username: 'admin', password: '1234', fullName: 'Pınar (Yönetici)', role: 'Admin' },
    { username: 'personel', password: '1234', fullName: 'Satış Personeli', role: 'Staff' }
];

// --- API UÇ NOKTALARI ---

// 1. Kullanıcı Giriş Kontrolü (Login)
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    const foundUser = USERS.find(u => u.username === username && u.password === password);

    if (foundUser) {
        // Güvenlik için şifreyi geri göndermiyoruz
        res.json({
            success: true,
            user: { username: foundUser.username, fullName: foundUser.fullName, role: foundUser.role }
        });
    } else {
        res.status(401).json({ success: false, message: 'Geçersiz kullanıcı bilgileri' });
    }
});

// 2. Verileri Getir
app.get('/api/data', (req, res) => {
    const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    res.json(data);
});

// 3. Verileri Kaydet
app.post('/api/save', (req, res) => {
    const updatedData = req.body;
    fs.writeFileSync(DATA_FILE, JSON.stringify(updatedData, null, 2));
    res.json({ success: true });
});

app.listen(PORT, () => {
    console.log(`Sunucu calisiyor! Tarayicidan acmak icin: http://localhost:${PORT}`);
});