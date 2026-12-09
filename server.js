const express = require('express');
const axios = require('axios');
const path = require('path');
const { HttpsProxyAgent } = require('https-proxy-agent');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ==========================================
// DAFTAR PROXY GRATISAN (Buat Rotasi IP)
// ==========================================
const proxyList = [
    null, // 1. Tanpa Proxy (IP Railway asli)
    'http://103.152.112.162:80',
    'http://47.251.70.179:80',
    'http://8.219.97.248:80',
    'http://159.223.38.29:80',
    'http://20.111.54.16:80',
    'http://185.199.229.156:80',
    'http://188.166.83.13:3128'
];

// ==========================================
// DAFTAR PAYLOAD (Format yang kita tembak)
// ==========================================
const payloads = [
    { permissions: { IsThirdPartyAssetAllowed: true } }, // Format Resmi
    { IsThirdPartyAssetAllowed: true },                   // Format Flat
    { isThirdPartyAssetAllowed: true },                   // Lowercase
    { settings: { permissions: { IsThirdPartyAssetAllowed: true } } },
    [{ op: "replace", path: "/permissions/IsThirdPartyAssetAllowed", value: true }] // JSON Patch
];

app.post('/api/enable-third-party', async (req, res) => {
    const { cookie, placeId } = req.body;

    if (!cookie || !placeId) {
        return res.status(400).json({ error: 'Cookie dan Place ID wajib diisi.' });
    }

    let universeId = placeId;
    try {
        const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        universeId = uniRes.data.universeId;
    } catch (err) {
        console.log("Gagal convert ID, pakai Place ID.");
    }

    const targets = [
        `https://develop.roblox.com/v2/universes/${universeId}/configuration`,
        `https://develop.roblox.com/v1/universes/${universeId}/configuration`,
        `https://apis.roblox.com/universes/v1/universes/${universeId}/configuration`
    ];

    let success = false;
    let logMessages = [];

    // ==========================================
    // MULAI PERANG! (Looping Proxy x Target x Payload)
    // ==========================================
    for (let p = 0; p < proxyList.length; p++) {
        const proxy = proxyList[p];
        const agent = proxy ? new HttpsProxyAgent(proxy) : null;

        // Header Spoofing Total
        const headers = {
            'Cookie': `.ROBLOSECURITY=${cookie}`,
            'Content-Type': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Origin': 'https://create.roblox.com',
            'Referer': 'https://create.roblox.com/',
            'Sec-Ch-Ua': '"Not_A Brand";v="8", "Chromium";v="120", "Google Chrome";v="120"',
            'Sec-Ch-Ua-Mobile': '?0',
            'Sec-Ch-Ua-Platform': '"Windows"',
            'Sec-Fetch-Dest': 'empty',
            'Sec-Fetch-Mode': 'cors',
            'Sec-Fetch-Site': 'same-site'
        };

        const config = {
            headers: headers,
            httpsAgent: agent,
            validateStatus: (status) => status < 500,
            timeout: 10000 // Timeout 10 detik per request
        };

        for (let t = 0; t < targets.length; t++) {
            const targetUrl = targets[t];

            for (let pl = 0; pl < payloads.length; pl++) {
                const payload = payloads[pl];
                logMessages.push(`Mencoba Proxy #${p+1} | URL #${t+1} | Payload #${pl+1}`);

                try {
                    // Jeda Acak (Timing Attack) biar gak dicurigai bot
                    await new Promise(r => setTimeout(r, Math.floor(Math.random() * 800) + 200));

                    // 1. Tembak Pancingan (Dapetin CSRF)
                    let csrfToken = "";
                    try {
                        const probe = await axios.patch(targetUrl, payload, config);
                        if (probe.headers['x-csrf-token']) {
                            csrfToken = probe.headers['x-csrf-token'];
                        }
                    } catch (e) {}

                    if (csrfToken) {
                        config.headers['X-CSRF-TOKEN'] = csrfToken;
                    }

                    // 2. Tembakan Utama (Agresif)
                    const response = await axios.patch(targetUrl, payload, config);

                    if (response.status === 200) {
                        // 3. Cek hasil beneran nyala apa nggak
                        const check = await axios.get(targetUrl, config);
                        const data = check.data;
                        const isAktif = data.permissions?.IsThirdPartyAssetAllowed || data.IsThirdPartyAssetAllowed || data.isThirdPartyAssetAllowed;

                        if (isAktif === true) {
                            success = true;
                            break; // KELUAR DARI LOOPING KARENA SUKSES!
                        }
                    }
                } catch (error) {
                    // Abaikan error proxy mati, lanjut ke proxy berikutnya
                }
            }
            if (success) break;
        }
        if (success) break;
    }

    if (success) {
        res.json({ 
            success: true, 
            message: `🔥 JACKPOT! Tembus di percobaan ke-${logMessages.length}.`, 
            statusSekarang: "✅ NYALA (True)",
            logs: logMessages.slice(-5) // Tampilkan 5 log terakhir
        });
    } else {
        res.status(400).json({ 
            success: false, 
            error: 'Semua proxy dan payload gagal. Roblox memblokir total.', 
            statusSekarang: "❌ MATI (False)",
            logs: logMessages.slice(-5)
        });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
