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
    // 20 DAFTAR FALLBACK (Endpoints, Payloads & Queries)
    // ==========================================
    const attempts = [
        // --- KATEGORI 1: v2/settings ---
        { name: "1. v2/settings (Nested)", url: `https://develop.roblox.com/v2/universes/${universeId}/settings`, payload: { permissions: { IsThirdPartyAssetAllowed: true } } },
        { name: "2. v2/settings (Flat)", url: `https://develop.roblox.com/v2/universes/${universeId}/settings`, payload: { IsThirdPartyAssetAllowed: true } },
        { name: "3. v2/settings (lowercase)", url: `https://develop.roblox.com/v2/universes/${universeId}/settings`, payload: { isThirdPartyAssetAllowed: true } },
        { name: "4. v2/settings (JSON Patch)", url: `https://develop.roblox.com/v2/universes/${universeId}/settings`, payload: [{ op: "replace", path: "/permissions/IsThirdPartyAssetAllowed", value: true }] },
        { name: "5. v2/settings (updateMask)", url: `https://develop.roblox.com/v2/universes/${universeId}/settings?updateMask=permissions.isThirdPartyAssetAllowed`, payload: { permissions: { IsThirdPartyAssetAllowed: true } } },

        // --- KATEGORI 2: v1/configuration ---
        { name: "6. v1/config (Nested)", url: `https://develop.roblox.com/v1/universes/${universeId}/configuration`, payload: { permissions: { IsThirdPartyAssetAllowed: true } } },
        { name: "7. v1/config (Flat)", url: `https://develop.roblox.com/v1/universes/${universeId}/configuration`, payload: { IsThirdPartyAssetAllowed: true } },
        { name: "8. v1/config (lowercase)", url: `https://develop.roblox.com/v1/universes/${universeId}/configuration`, payload: { isThirdPartyAssetAllowed: true } },
        { name: "9. v1/config (updateMask)", url: `https://develop.roblox.com/v1/universes/${universeId}/configuration?updateMask=isThirdPartyAssetAllowed`, payload: { isThirdPartyAssetAllowed: true } },
        { name: "10. v1/config (Double Wrap)", url: `https://develop.roblox.com/v1/universes/${universeId}/configuration`, payload: { settings: { permissions: { IsThirdPartyAssetAllowed: true } } } },

        // --- KATEGORI 3: v2/universes ---
        { name: "11. v2/universes (Flat)", url: `https://develop.roblox.com/v2/universes/${universeId}`, payload: { IsThirdPartyAssetAllowed: true } },
        { name: "12. v2/universes (Nested)", url: `https://develop.roblox.com/v2/universes/${universeId}`, payload: { permissions: { IsThirdPartyAssetAllowed: true } } },
        { name: "13. v2/universes (lowercase)", url: `https://develop.roblox.com/v2/universes/${universeId}`, payload: { isThirdPartyAssetAllowed: true } },

        // --- KATEGORI 4: Places API (Kadang suka nyangkut di sini) ---
        { name: "14. v2/places (Flat)", url: `https://develop.roblox.com/v2/places/${placeId}`, payload: { IsThirdPartyAssetAllowed: true } },
        { name: "15. v2/places (lowercase)", url: `https://develop.roblox.com/v2/places/${placeId}`, payload: { isThirdPartyAssetAllowed: true } },
        { name: "16. v1/places (Flat)", url: `https://develop.roblox.com/v1/places/${placeId}`, payload: { IsThirdPartyAssetAllowed: true } },
        { name: "17. v1/places (Nested)", url: `https://develop.roblox.com/v1/places/${placeId}`, payload: { permissions: { IsThirdPartyAssetAllowed: true } } },

        // --- KATEGORI 5: Endpoint API Alternatif (apis.roblox.com) ---
        { name: "18. apis/v1/universes", url: `https://apis.roblox.com/universes/v1/universes/${universeId}/configuration`, payload: { isThirdPartyAssetAllowed: true } },
        { name: "19. apis/v1/universes (Nested)", url: `https://apis.roblox.com/universes/v1/universes/${universeId}/configuration`, payload: { permissions: { IsThirdPartyAssetAllowed: true } } },
        
        // --- KATEGORI 6: Games API Legacy ---
        { name: "20. games/v1/settings", url: `https://games.roblox.com/v1/games/${universeId}/settings`, payload: { IsThirdPartyAssetAllowed: true } }
    ];

    let lastErrorDetails = null;

    // ==========================================
    // LOOPING 20 FALLBACK
    // ==========================================
    for (let i = 0; i < attempts.length; i++) {
        const attempt = attempts[i];
        console.log(`\n[Menjalankan Fallback ${i+1}: ${attempt.name}]`);
        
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
                // Jika PATCH sukses, cek GET untuk memastikan
                let cekStatus;
                try {
                    // Bersihkan URL dari query string untuk GET
                    const getUrl = attempt.url.split('?')[0]; 
                    cekStatus = await axios.get(getUrl, { headers });
                } catch (e) {
                    cekStatus = await axios.get(`https://develop.roblox.com/v2/universes/${universeId}/settings`, { headers });
                }
                
                const data = cekStatus.data;
                
                // Cek di berbagai kemungkinan posisi property
                const isAktif = data.IsThirdPartyAssetAllowed || 
                                data.isThirdPartyAssetAllowed || 
                                (data.permissions && data.permissions.IsThirdPartyAssetAllowed) ||
                                (data.settings && data.settings.permissions && data.settings.permissions.IsThirdPartyAssetAllowed);

                if (isAktif === true) {
                    return res.json({ 
                        success: true, 
                        message: `MANTAP! Fallback ke-${i+1} (${attempt.name}) BERHASIL!`, 
                        statusSekarang: "✅ NYALA (True)" 
                    });
                } else {
                    console.log(`Fallback ${i+1} balas 200, tapi status masih False.`);
                    lastErrorDetails = `Fallback ${i+1} sukses request, tapi status tidak berubah.`;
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

    // Jika semua 20 Fallback GAGAL
    res.status(400).json({ 
        success: false, 
        error: 'Gagal total di semua 20 Fallback. Roblox mengunci API ini.', 
        details: lastErrorDetails,
        statusSekarang: "❌ MATI/GAGAL (False)"
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
