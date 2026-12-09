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
        let universeId = placeId;
        const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        universeId = uniRes.data.universeId;

        // 2. DAFTAR ENDPOINT (4 TARGET)
        const endpoints = [
            `https://develop.roblox.com/v2/universes/${universeId}/configuration`,
            `https://develop.roblox.com/v1/universes/${universeId}/configuration`,
            `https://apis.roblox.com/universes/v1/universes/${universeId}/configuration`,
            `https://develop.roblox.com/v1/universes/${universeId}/settings`
        ];

        // 3. DAFTAR PAYLOAD (10 FORMAT)
        const payloads = [
            { settings: { permissions: { IsThirdPartyAssetAllowed: true } } },
            { permissions: { IsThirdPartyAssetAllowed: true } },
            { IsThirdPartyAssetAllowed: true },
            { settings: { permissions: { isThirdPartyAssetAllowed: true } } },
            { permissions: { isThirdPartyAssetAllowed: true } },
            { universeConfiguration: { isThirdPartyAssetAllowed: true } },
            { data: { IsThirdPartyAssetAllowed: true } },
            [{ op: "replace", path: "/settings/permissions/IsThirdPartyAssetAllowed", value: true }],
            [{ op: "add", path: "/permissions/IsThirdPartyAssetAllowed", value: true }],
            { permissions: { IsThirdPartyAssetAllowed: true, IsThirdPartyPurchaseAllowed: true } }
        ];

        // 4. 50 DAFTAR USER AGENT (BIAR MAKIN GILA)
        const userAgents = [
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:123.0) Gecko/20100101 Firefox/123.0',
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:122.0) Gecko/20100101 Firefox/122.0',
            'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36',
            'Mozilla/5.0 (Linux; Android 13; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Mobile Safari/537.36',
            'Mozilla/5.0 (iPhone; CPU iPhone OS 17_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.3 Mobile/15E148 Safari/604.1',
            'Mozilla/5.0 (iPad; CPU OS 17_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.3 Mobile/15E148 Safari/604.1',
            'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:123.0) Gecko/20100101 Firefox/123.0',
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0',
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36 OPR/107.0.0.0',
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36 Edg/121.0.0.0',
            'Mozilla/5.0 (Linux; Android 12; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36',
            'Mozilla/5.0 (Linux; Android 11; SM-G991B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
            'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1',
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36',
            'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Mozilla/5.0 (Windows NT 6.1; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/109.0.0.0 Safari/537.36',
            'Mozilla/5.0 (Windows NT 6.1; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/110.0.0.0 Safari/537.36',
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.13; rv:109.0) Gecko/20100101 Firefox/115.0',
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.14; rv:109.0) Gecko/20100101 Firefox/115.0',
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Safari/537.36 Edg/118.0.2088.76',
            'Mozilla/5.0 (Linux; Android 14; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Mobile Safari/537.36',
            'Mozilla/5.0 (Linux; Android 13; SM-A536B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36',
            'Mozilla/5.0 (Linux; Android 12; moto g(60)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Mobile Safari/537.36',
            'Mozilla/5.0 (iPhone; CPU iPhone OS 15_7_9 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6.7 Mobile/15E148 Safari/604.1',
            'Mozilla/5.0 (iPad; CPU OS 16_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1',
            'Mozilla/5.0 (X11; Fedora; Linux x86_64; rv:123.0) Gecko/20100101 Firefox/123.0',
            'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:115.0) Gecko/20100101 Firefox/115.0',
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/117.0.0.0 Safari/537.36',
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/116.0.0.0 Safari/537.36',
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:122.0) Gecko/20100101 Firefox/122.0',
            'Mozilla/5.0 (Linux; Android 10; SM-G973F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Mobile Safari/537.36',
            'Mozilla/5.0 (Linux; Android 11; Redmi Note 9 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Mobile Safari/537.36',
            'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Mobile Safari/537.36',
            'Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Mobile/15E148 Safari/604.1',
            'Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.5 Mobile/15E148 Safari/604.1',
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36 Edg/122.0.0.0',
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36 Edg/121.0.0.0',
            'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
            'Mozilla/5.0 (X11; Linux i686; rv:123.0) Gecko/20100101 Firefox/123.0',
            'Mozilla/5.0 (X11; Linux x86_64; rv:122.0) Gecko/20100101 Firefox/122.0',
            'Mozilla/5.0 (Windows NT 6.3; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/108.0.0.0 Safari/537.36',
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Safari/605.1.15'
        ];

        let success = false;
        let lastErr = "";
        let logs = [];

        // Fungsi Jeda (Biar server nggak crash)
        const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

        // 5. EKSEKUSI (50 UA x 4 EP x 10 PL x 2 METHOD = 4000 TEMBAKAN!)
        for (let uaIndex = 0; uaIndex < userAgents.length; uaIndex++) {
            const currentUA = userAgents[uaIndex];

            for (let epIndex = 0; epIndex < endpoints.length; epIndex++) {
                const configUrl = endpoints[epIndex];
                
                let headers = {
                    'Cookie': `.ROBLOSECURITY=${cookie}`,
                    'Content-Type': 'application/json',
                    'User-Agent': currentUA,
                    'Origin': 'https://create.roblox.com',
                    'Referer': 'https://create.roblox.com/',
                    'X-Forwarded-For': '127.0.0.1'
                };

                // Ambil CSRF
                let csrfToken = "";
                try {
                    const getRes = await axios.get(configUrl, { headers, validateStatus: (s) => s === 403 || s === 200 });
                    if (getRes.headers['x-csrf-token']) csrfToken = getRes.headers['x-csrf-token'];
                } catch (e) {}
                if (csrfToken) headers['X-CSRF-TOKEN'] = csrfToken;

                for (let pIndex = 0; pIndex < payloads.length; pIndex++) {
                    for (const method of ['patch', 'post']) {
                        logs.push(`UA ${uaIndex+1} | EP ${epIndex+1} | PL ${pIndex+1} | ${method.toUpperCase()}`);

                        try {
                            // Jeda 5-15ms biar WAF nggak curiga kita bot
                            await sleep(Math.floor(Math.random() * 10) + 5);

                            let response = await axios({
                                method: method,
                                url: configUrl,
                                data: payloads[pIndex],
                                headers: headers,
                                validateStatus: (s) => s < 500
                            });

                            if (response.status === 200 || response.status === 204) {
                                const cek = await axios.get(configUrl, { headers });
                                const data = cek.data;
                                const isAktif = data.settings?.permissions?.IsThirdPartyAssetAllowed || 
                                                data.permissions?.IsThirdPartyAssetAllowed || 
                                                data.IsThirdPartyAssetAllowed || data.isThirdPartyAssetAllowed;

                                if (isAktif) {
                                    success = true;
                                    break;
                                } else {
                                    lastErr = `UA ${uaIndex+1} PL ${pIndex+1} ${method} 200 OK, tapi False.`;
                                }
                            } else {
                                lastErr = `UA ${uaIndex+1} PL ${pIndex+1} ${method} Error ${response.status}`;
                            }
                        } catch (err) {
                            lastErr = `UA ${uaIndex+1} PL ${pIndex+1} ${method} Exception: ${err.message}`;
                        }
                    }
                    if (success) break;
                }
                if (success) break;
            }
            if (success) break;
        }

        // 6. HASIL AKHIR
        if (success) {
            return res.json({ success: true, message: `🔥 TOTAL 4000 TEMBAKAN BERHASIL!`, statusSekarang: "✅ NYALA (True)" });
        } else {
            return res.status(400).json({ 
                success: false, 
                message: `Ditolak Total. Error terakhir: ${lastErr}`, 
                logs: logs.slice(-5),
                statusSekarang: "❌ MATI (False)" 
            });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
