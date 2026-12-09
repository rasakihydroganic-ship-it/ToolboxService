const express = require('express');
const axios = require('axios');
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/enable-third-party', async (req, res) => {
    const { cookie, placeId } = req.body;

    if (!cookie || !placeId) {
        return res.status(400).json({ error: 'Cookie dan Place ID wajib diisi.' });
    }

    const headers = {
        'Cookie': `.ROBLOSECURITY=${cookie}`,
        'Content-Type': 'application/json'
    };

    // 1. Dapatkan Universe ID terlebih dahulu
    let universeId = placeId;
    try {
        const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        universeId = uniRes.data.universeId;
    } catch (err) {
        console.log("Gagal convert ID, mencoba asumsi Place ID == Universe ID");
    }

    // ==========================================
    // 10 DAFTAR FALLBACK (Endpoints & Payloads)
    // ==========================================
    const attempts = [
        // FORMAT 1: Payload Bersarang (Nested) - Standar Terbaru
        { 
            name: "1. v2/settings (Nested)", 
            url: `https://develop.roblox.com/v2/universes/${universeId}/settings`, 
            payload: { permissions: { IsThirdPartyAssetAllowed: true } } 
        },
        { 
            name: "2. v1/configuration (Nested)", 
            url: `https://develop.roblox.com/v1/universes/${universeId}/configuration`, 
            payload: { permissions: { IsThirdPartyAssetAllowed: true } } 
        },
        // FORMAT 2: Payload Datar (Flat) - Standar Lama
        { 
            name: "3. v2/settings (Flat)", 
            url: `https://develop.roblox.com/v2/universes/${universeId}/settings`, 
            payload: { IsThirdPartyAssetAllowed: true } 
        },
        { 
            name: "4. v1/configuration (Flat)", 
            url: `https://develop.roblox.com/v1/universes/${universeId}/configuration`, 
            payload: { IsThirdPartyAssetAllowed: true } 
        },
        // FORMAT 3: Endpoint alternatif v1 (huruf kecil)
        { 
            name: "5. v1/universes (lowercase)", 
            url: `https://develop.roblox.com/v1/universes/${universeId}`, 
            payload: { isThirdPartyAssetAllowed: true } 
        },
        // FORMAT 4: Endpoint alternatif v2 (huruf kecil)
        { 
            name: "6. v2/universes (lowercase)", 
            url: `https://develop.roblox.com/v2/universes/${universeId}`, 
            payload: { isThirdPartyAssetAllowed: true } 
        },
        // FORMAT 5: API Games (Legacy)
        { 
            name: "7. games API (Flat)", 
            url: `https://games.roblox.com/v1/games/${universeId}/settings`, 
            payload: { IsThirdPartyAssetAllowed: true } 
        },
        // FORMAT 6: API Places v2 (Tebakan terakhir)
        { 
            name: "8. places v2 (Flat)", 
            url: `https://develop.roblox.com/v2/places/${placeId}`, 
            payload: { IsThirdPartyAssetAllowed: true } 
        },
        // FORMAT 7: API Places v1
        { 
            name: "9. places v1 (Flat)", 
            url: `https://develop.roblox.com/v1/places/${placeId}`, 
            payload: { IsThirdPartyAssetAllowed: true } 
        },
        // FORMAT 8: Format JSON Patch (Terkadang Roblox pakai ini)
        { 
            name: "10. v2/settings (JSON Patch)", 
            url: `https://develop.roblox.com/v2/universes/${universeId}/settings`, 
            payload: [{ op: "replace", path: "/permissions/IsThirdPartyAssetAllowed", value: true }] 
        }
    ];

    let lastErrorDetails = null;
    let successMessage = "";

    // ==========================================
    // LOOPING 10 FALLBACK
    // ==========================================
    for (let i = 0; i < attempts.length; i++) {
        const attempt = attempts[i];
        console.log(`\n[Menjalankan Fallback ${attempt.name}]`);
        
        try {
            let response = await axios.patch(attempt.url, attempt.payload, {
                headers: headers,
                validateStatus: (status) => status < 500 
            });

            // Handle CSRF Token
            if (response.status === 403 && response.headers['x-csrf-token']) {
                response = await axios.patch(attempt.url, attempt.payload, {
                    headers: {
                        ...headers,
                        'X-CSRF-TOKEN': response.headers['x-csrf-token']
                    }
                });
            }

            if (response.status === 200) {
                // Cek apakah status benar-benar berubah
                let cekStatus;
                try {
                    cekStatus = await axios.get(attempt.url, { headers });
                } catch (e) {
                    cekStatus = await axios.get(`https://develop.roblox.com/v2/universes/${universeId}/settings`, { headers });
                }
                
                const data = cekStatus.data;
                // Cek di root atau di dalam object permissions
                const isAktif = data.IsThirdPartyAssetAllowed || 
                                data.isThirdPartyAssetAllowed || 
                                (data.permissions && data.permissions.IsThirdPartyAssetAllowed);

                if (isAktif === true) {
                    successMessage = `BERHASIL! Fallback ke-${i+1} (${attempt.name}) berhasil menyalakan fitur.`;
                    return res.json({ success: true, message: successMessage, statusSekarang: "✅ NYALA (True)" });
                } else {
                    console.log(`Fallback ${i+1} status 200, tapi hasil tetap False.`);
                    lastErrorDetails = `Fallback ${i+1} jalan, tapi status tidak berubah.`;
                }
            } else {
                console.log(`Fallback ${i+1} gagal dengan status: ${response.status}`);
                lastErrorDetails = response.data;
            }

        } catch (err) {
            console.log(`Fallback ${i+1} error: ${err.message}`);
            lastErrorDetails = err.response?.data || err.message;
        }
    }

    // Jika semua 10 Fallback GAGAL
    res.status(400).json({ 
        success: false, 
        error: 'Gagal di semua 10 Fallback. Roblox benar-benar memblokir API ini.', 
        details: lastErrorDetails,
        statusSekarang: "❌ MATI/GAGAL (False)"
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
