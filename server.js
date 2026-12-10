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

        // 1. Cek Akun
        const userRes = await axios.get('https://users.roblox.com/v1/users/authenticated', { headers });
        const myUserId = userRes.data.id;
        logs.push(`[✓] Login sebagai: ${userRes.data.name} (ID: ${myUserId})`);

        // 2. Dapatkan Universe ID
        const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        const universeId = uniRes.data.universeId;

        // 3. CEK SIAPA PEMILIK GAME INI (Jurus Detektif)
        try {
            const ownerRes = await axios.get(`https://apis.roblox.com/universes/v1/universes/${universeId}/creator`, { headers });
            const ownerId = ownerRes.data.creatorId;
            const ownerName = ownerRes.data.creatorName;
            const ownerType = ownerRes.data.creatorType;

            logs.push(`[🔍] Pemilik Game (${universeId}) adalah: ${ownerName} (ID: ${ownerId})`);

            if (ownerId.toString() !== myUserId.toString() && ownerType === "User") {
                return res.status(400).json({ 
                    success: false, 
                    message: `Ternyata game ini milik ID ${ownerId}, bukan ID lu (${myUserId}).`, 
                    logs: logs 
                });
            }
        } catch (err) {
            logs.push(`[!] Gagal ngecek pemilik game (API mungkin sibuk). Lanjut tembak...`);
        }

        // 4. Kalau ID-nya cocok (atau group), kita TEMBAK settingannya!
        const configUrl = `https://develop.roblox.com/v2/universes/${universeId}/configuration`;
        
        let csrfToken = "";
        try {
            const probeRes = await axios.patch(configUrl, {}, { headers, validateStatus: (s) => s === 403 });
            if (probeRes.headers['x-csrf-token']) csrfToken = probeRes.headers['x-csrf-token'];
        } catch (e) {}

        if (csrfToken) headers['X-CSRF-TOKEN'] = csrfToken;
        logs.push(`[✓] Token didapat: ${csrfToken ? 'Ya' : 'Tidak'}`);

        // Tembak pakai Payload Format Resmi
        const payload = { permissions: { IsThirdPartyAssetAllowed: true } };
        
        try {
            let response = await axios.patch(configUrl, payload, { headers, validateStatus: (s) => s < 500 });
            
            if (response.status === 200) {
                return res.json({ success: true, message: `🔥 BERHASIL!`, statusSekarang: "✅ NYALA (True)", logs });
            } else {
                let robloxMsg = response.data?.errors?.[0]?.message || JSON.stringify(response.data);
                return res.status(400).json({ success: false, message: `Roblox Nolak: ${robloxMsg}`, logs });
            }
        } catch (err) {
            return res.status(500).json({ success: false, message: `Error: ${err.message}`, logs });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
