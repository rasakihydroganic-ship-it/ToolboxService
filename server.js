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
        // 1. Dapatkan Universe ID
        let universeId;
        try {
            const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
            universeId = uniRes.data.universeId;
        } catch (err) {
            return res.status(400).json({ error: 'Place ID tidak valid.' });
        }

        let headers = {
            'Cookie': `.ROBLOSECURITY=${cookie}`,
            'Content-Type': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Origin': 'https://create.roblox.com',
            'Referer': `https://create.roblox.com/dashboard/creations/experiences/${universeId}/configure`
        };

        const configUrl = `https://develop.roblox.com/v2/universes/${universeId}/configuration`;

        // ==========================================
        // 5 FORMAT PAYLOAD (KITA TEMBAK SATU-SATU)
        // ==========================================
        const formats = [
            { 
                name: "Format 1 (Settings + Permissions)", 
                payload: { settings: { permissions: { IsThirdPartyAssetAllowed: true } } } 
            },
            { 
                name: "Format 2 (Permissions Saja)", 
                payload: { permissions: { IsThirdPartyAssetAllowed: true } } 
            },
            { 
                name: "Format 3 (JSON Patch Array)", 
                payload: [{ op: "replace", path: "/settings/permissions/IsThirdPartyAssetAllowed", value: true }] 
            },
            { 
                name: "Format 4 (Flat / Langsung)", 
                payload: { IsThirdPartyAssetAllowed: true } 
            },
            { 
                name: "Format 5 (Lowercase)", 
                payload: { settings: { permissions: { isThirdPartyAssetAllowed: true } } } 
            }
        ];

        let isSuccess = false;
        let lastError = "";
        let successFormatName = "";

        for (let i = 0; i < formats.length; i++) {
            const format = formats[i];
            console.log(`Mencoba ${format.name}...`);

            try {
                // Ambil CSRF Token baru setiap kali ganti format
                const getRes = await axios.get(configUrl, { 
                    headers: headers, 
                    validateStatus: (s) => s === 403 || s === 200 
                });
                
                let reqHeaders = { ...headers };
                if (getRes.headers['x-csrf-token']) {
                    reqHeaders['X-CSRF-TOKEN'] = getRes.headers['x-csrf-token'];
                }

                // Tembak PATCH
                let response = await axios.patch(configUrl, format.payload, { 
                    headers: reqHeaders, 
                    validateStatus: (s) => s < 500 
                });

                // Kalau 200 OK, cek statusnya
                if (response.status === 200) {
                    const cek = await axios.get(configUrl, { headers: reqHeaders });
                    
                    // Cek di berbagai kemungkinan posisi
                    const data = cek.data;
                    const isAktif = data.settings?.permissions?.IsThirdPartyAssetAllowed || 
                                    data.permissions?.IsThirdPartyAssetAllowed || 
                                    data.IsThirdPartyAssetAllowed || 
                                    data.isThirdPartyAssetAllowed;
                    
                    if (isAktif) {
                        isSuccess = true;
                        successFormatName = format.name;
                        break; // KELUAR LOOP KARENA SUKSES!
                    } else {
                        lastError = `${format.name}: 200 OK, tapi status di server False.`;
                    }
                } else {
                    lastError = `${format.name}: Gagal (Status ${response.status})`;
                }
            } catch (err) {
                lastError = `${format.name}: Exception - ${err.message}`;
            }
        }

        if (isSuccess) {
            return res.json({ 
                success: true, 
                message: `🔥 JACKPOT! Format tembus: ${successFormatName}`, 
                statusSekarang: "✅ NYALA (True)" 
            });
        } else {
            return res.status(400).json({ 
                success: false, 
                message: `Semua format ditolak. Error terakhir: ${lastError}`, 
                statusSekarang: "❌ MATI (False)" 
            });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
