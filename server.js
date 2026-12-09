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
        console.log(`[INFO] Universe ID didapatkan: ${universeId}`);
    } catch (err) {
        console.log("[INFO] Gagal convert ID, mencoba asumsi Place ID == Universe ID");
    }

    // ==========================================
    // GENERATOR 100 FALLBACK
    // ==========================================
    const attempts = [];
    
    // Daftar URL dasar yang akan kita tembak
    const baseUrls = [
        `https://develop.roblox.com/v2/universes/${universeId}/settings`,
        `https://develop.roblox.com/v1/universes/${universeId}/configuration`,
        `https://develop.roblox.com/v2/universes/${universeId}`,
        `https://develop.roblox.com/v1/universes/${universeId}`,
        `https://apis.roblox.com/universes/v1/universes/${universeId}/configuration`,
        `https://develop.roblox.com/v2/places/${placeId}`,
        `https://develop.roblox.com/v1/places/${placeId}`,
        `https://games.roblox.com/v1/games/${universeId}/settings`,
        `https://games.roblox.com/v1/games/${universeId}`,
        `https://apis.roblox.com/universes/v1/places/${placeId}/universe`
    ];

    // Daftar Format Payload
    const payloads = [
        { permissions: { IsThirdPartyAssetAllowed: true, IsThirdPartyPurchaseAllowed: true } },
        { IsThirdPartyAssetAllowed: true },
        { isThirdPartyAssetAllowed: true },
        { permissions: { isThirdPartyAssetAllowed: true } },
        { settings: { permissions: { IsThirdPartyAssetAllowed: true } } },
        { universeSettings: { isThirdPartyAssetAllowed: true } },
        { data: { IsThirdPartyAssetAllowed: true } },
        [{ op: "replace", path: "/permissions/IsThirdPartyAssetAllowed", value: true }],
        [{ op: "add", path: "/permissions/IsThirdPartyAssetAllowed", value: true }],
        { permissions: { IsThirdPartyAssetAllowed: true }, playability: "Playable" } // Payload campuran
    ];

    // Daftar Method
    const methods = ['patch', 'post', 'put'];

    // Daftar Query Strings Tambahan
    const queryStrings = [
        '', 
        '?updateMask=permissions.isThirdPartyAssetAllowed', 
        '?updateMask=isThirdPartyAssetAllowed',
        '?update_mask=permissions.isThirdPartyAssetAllowed'
    ];

    // Gabungkan semuanya menjadi kombinasi (maksimal 100)
    let count = 0;
    for (const method of methods) {
        for (const url of baseUrls) {
            for (const payload of payloads) {
                for (const qs of queryStrings) {
                    if (count >= 100) break;
                    
                    // Hindari duplikasi request GET di endpoint GET
                    if (method === 'get') continue;

                    attempts.push({
                        name: `F-${count+1}: ${method.toUpperCase()} | ${url.split('/')[2]}${qs ? ' + QS' : ''}`,
                        method: method,
                        url: url + qs,
                        payload: payload
                    });
                    count++;
                }
                if (count >= 100) break;
            }
            if (count >= 100) break;
        }
        if (count >= 100) break;
    }

    let lastErrorDetails = null;

    // ==========================================
    // LOOPING 100 FALLBACK
    // ==========================================
    for (let i = 0; i < attempts.length; i++) {
        const attempt = attempts[i];
        console.log(`\n[Mencoba ${attempt.name}]`);
        
        try {
            let response = await axios({
                method: attempt.method,
                url: attempt.url,
                data: attempt.payload,
                headers: headers,
                validateStatus: (status) => status < 500 
            });

            // Handle CSRF Token
            if (response.status === 403 && response.headers['x-csrf-token']) {
                response = await axios({
                    method: attempt.method,
                    url: attempt.url,
                    data: attempt.payload,
                    headers: {
                        ...headers,
                        'X-CSRF-TOKEN': response.headers['x-csrf-token']
                    }
                });
            }

            if (response.status >= 200 && response.status < 300) {
                // Jika request sukses, cek status terbaru
                let cekStatus;
                try {
                    const getUrl = `https://develop.roblox.com/v2/universes/${universeId}/settings`;
                    cekStatus = await axios.get(getUrl, { headers });
                } catch (e) {
                    cekStatus = { data: {} }; // Abaikan jika gagal cek
                }
                
                const data = cekStatus.data;
                const isAktif = data.IsThirdPartyAssetAllowed || 
                                data.isThirdPartyAssetAllowed || 
                                (data.permissions && data.permissions.IsThirdPartyAssetAllowed) ||
                                (data.settings && data.settings.permissions && data.settings.permissions.IsThirdPartyAssetAllowed);

                if (isAktif === true) {
                    return res.json({ 
                        success: true, 
                        message: `🎉 JACKPOT! Fallback ke-${i+1} (${attempt.name}) BERHASIL!`, 
                        statusSekarang: "✅ NYALA (True)" 
                    });
                } else {
                    console.log(`Fallback ${i+1} status OK, tapi hasil False.`);
                    lastErrorDetails = `Fallback ${i+1} request OK, tapi status di server tidak berubah.`;
                }
            } else {
                console.log(`Fallback ${i+1} gagal: Status ${response.status}`);
                lastErrorDetails = response.data;
            }

        } catch (err) {
            console.log(`Fallback ${i+1} error: ${err.message}`);
            lastErrorDetails = err.response?.data || err.message;
        }
    }

    // Jika semua 100 Fallback GAGAL
    res.status(400).json({ 
        success: false, 
        error: 'Gagal total di semua 100 Fallback. Roblox telah mengunci API ini secara permanen untuk cookie.', 
        details: lastErrorDetails,
        statusSekarang: "❌ MATI/GAGAL (False)"
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
