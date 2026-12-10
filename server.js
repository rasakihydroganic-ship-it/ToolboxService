const express = require('express');
const axios = require('axios');
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/custom-bypass', async (req, res) => {
    const { cookie, placeId } = req.body;

    if (!cookie || !placeId) {
        return res.status(400).json({ error: 'Cookie dan Place ID wajib diisi.' });
    }

    try {
        const headers = {
            'Cookie': `.ROBLOSECURITY=${cookie}`,
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
        };

        let logs = [];

        // 1. Cek Apakah Cookie Valid (Siapa yang login?)
        try {
            const userRes = await axios.get('https://users.roblox.com/v1/users/authenticated', { headers });
            logs.push(`[✓] Cookie Valid! Login sebagai: ${userRes.data.name} (ID: ${userRes.data.id})`);
        } catch (err) {
            logs.push(`[X] Cookie INVALID atau Expired. Silakan login ulang di browser dan ambil cookie baru.`);
            return res.status(400).json({ success: false, message: "Cookie Mati", logs });
        }

        // 2. Place ID -> Universe ID
        const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        const universeId = uniRes.data.universeId;

        // 3. Cek Apakah Akun Ini Punya Akses Edit ke Game Tersebut
        try {
            const configUrl = `https://develop.roblox.com/v2/universes/${universeId}/configuration`;
            const permRes = await axios.get(configUrl, { headers });
            logs.push(`[✓] Akses Edit Terkonfirmasi! Kamu punya izin melihat konfigurasi game ini.`);
        } catch (err) {
            logs.push(`[X] AKSES DITOLAK! Akun ini BUKAN pemilik atau tidak punya akses Edit ke game (Universe ID: ${universeId}).`);
            return res.status(400).json({ success: false, message: "Tidak punya akses ke game ini", logs });
        }

        // Kalau dua-duanya lolos, berarti secara teori harusnya bisa diubah.
        return res.json({ success: true, message: "Akun Valid & Punya Akses! Masalahnya ada di API Roblox yang mengunci fitur ini.", logs });

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error Internal.', details: error.message });
    }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
