const express = require('express');
const fs = require('fs'); // Dosya okuma/yazma modülü (Geçici veritabanımız)
const path = require('path');

const app = express();
const PORT = 3000;

// Gelen JSON verilerini okuyabilmek için gerekli ayar
app.use(express.json());

// 'public' klasöründeki HTML, CSS ve JS dosyalarını tarayıcıya sun
app.use(express.static(path.join(__dirname, 'public')));

// Verileri tutacağımız JSON dosyasının yolu
const DATA_FILE = path.join(__dirname, 'database.json');

// Eğer database.json henüz yoksa boş bir tane oluştur
if (!fs.existsSync(DATA_FILE)) {
    const initialData = { products: [], customers: [], orders: [] };
    fs.writeFileSync(DATA_FILE, JSON.stringify(initialData, null, 2));
}

// --- API UÇ NOKTALARI (ENDPOINTS) ---

// 1. Tüm ERP verilerini Frontend'e gönder (GET İsteği)
app.get('/api/data', (req, res) => {
    const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    res.json(data);
});

// 2. Frontend'den gelen güncel verileri sunucuya kaydet (POST İsteği)
app.post('/api/save', (req, res) => {
    const updatedData = req.body;
    fs.writeFileSync(DATA_FILE, JSON.stringify(updatedData, null, 2));
    res.json({ success: true, message: 'Veriler sunucuya kaydedildi!' });
});

// Sunucuyu başlat
app.listen(PORT, () => {
    console.log(`Sunucu calisiyor! Tarayicidan acmak icin: http://localhost:${PORT}`);
});