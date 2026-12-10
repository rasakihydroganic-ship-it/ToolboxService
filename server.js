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
            'Content-Type': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Origin': 'https://create.roblox.com',
            'Referer': `https://create.roblox.com/dashboard/creations/experiences/${placeId}/configure`
        };

        const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        const universeId = uniRes.data.universeId;

        // KITA HANYA TEMBAK ENDPOINT V1 (KARENA V2 DIBLOKIR WAF)
        const configUrl = `https://develop.roblox.com/v1/universes/${universeId}/configuration`;

        // 10 FORMAT PAYLOAD KEJAM
        const payloads = [
            { name: "1. Nested (Bawaan)", data: { permissions: { IsThirdPartyAssetAllowed: true } } },
            { name: "2. Flat Utama", data: { IsThirdPartyAssetAllowed: true } },
            { name: "3. Flat Lowercase", data: { isThirdPartyAssetAllowed: true } },
            { name: "4. Settings Nested", data: { settings: { permissions: { IsThirdPartyAssetAllowed: true } } } },
            { name: "5. JSON Patch", data: [{ op: "replace", path: "/permissions/IsThirdPartyAssetAllowed", value: true }] },
            { name: "6. Universe Config", data: { universeConfiguration: { isThirdPartyAssetAllowed: true } } },
            { name: "7. Data Nested", data: { data: { IsThirdPartyAssetAllowed: true } } },
            { name: "8. Playability + ThirdParty", data: { playability: "Playable", permissions: { IsThirdPartyAssetAllowed: true } } },
            { name: "9. Boolean String", data: { permissions: { IsThirdPartyAssetAllowed: "true" } } },
            { name: "10. Double Wrap", data: { settings: { isThirdPartyAssetAllowed: true } } }
        ];

        let logs = [];
        let success = false;
        let lastError = "";

        // KITA LOOPING 10 KALI, TEMBAK TERUS SAMPAI JEBOLL
        for (let i = 0; i < payloads.length; i++) {
            const format = payloads[i];
            logs.push(`[COBA] ${format.name}`);

            // Ambil Token baru di setiap ganti format (biar nggak expired)
            let csrfToken = "";
            try {
                const probeRes = await axios.patch(configUrl, format.data, { headers, validateStatus: (s) => s === 403 || s === 200 });
                if (probeRes.headers['x-csrf-token']) {
                    csrfToken = probeRes.headers['x-csrf-token'];
                }
            } catch (e) {}

            if (csrfToken) headers['X-CSRF-TOKEN'] = csrfToken;

            // TEMBAK!
            try {
                const response = await axios.patch(configUrl, format.data, { headers, validateStatus: (s) => s < 500 });
                
                if (response.status === 200) {
                    // Cek Status
                    const cek = await axios.get(configUrl, { headers });
                    const data = cek.data;
                    
                    const isAktif = data.permissions?.IsThirdPartyAssetAllowed || 
                                    data.IsThirdPartyAssetAllowed || 
                                    data.isThirdPartyAssetAllowed ||
                                    data.settings?.permissions?.IsThirdPartyAssetAllowed;

                    if (isAktif === true || isAktif === "true") {
                        success = true;
                        logs.push(`[✓] JACKPOT! Format ${format.name} BERHASIL!`);
                        break; // KELUAR KARENA SUKSES
                    } else {
                        logs.push(`[X] ${format.name} 200 OK, tapi Roblox masih False.`);
                    }
                } else {
                    lastError = `Status ${response.status}`;
                    logs.push(`[X] ${format.name} Gagal: ${lastError}`);
                }
            } catch (err) {
                lastError = err.message;
                logs.push(`[X] ${format.name} Error: ${lastError}`);
            }
        }

        if (success) {
            return res.json({ success: true, message: `🔥 TEMBUS! FORMAT KEJAM BERHASIL!`, statusSekarang: "✅ NYALA (True)", logs });
        } else {
            return res.status(400).json({ success: false, message: `Semua 10 Format Ditolak. Roblox Ngeyel.`, statusSekarang: "❌ MATI (False)", logs });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
