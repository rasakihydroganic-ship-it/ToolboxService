const express = require('express');
const axios = require('axios');
const path = require('path');
const { HttpsProxyAgent } = require('https-proxy-agent');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/custom-bypass', async (req, res) => {
    const { cookie, placeId } = req.body;

    if (!cookie || !placeId) {
        return res.status(400).json({ error: 'Cookie dan Place ID wajib diisi.' });
    }

    try {
        let universeId;
        try {
            const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
            universeId = uniRes.data.universeId;
        } catch (err) {
            return res.status(400).json({ error: 'Place ID tidak valid.' });
        }

        const proxies = [null, 'http://172.67.137.235:80', 'http://104.16.132.229:80'];
        let success = false;
        let lastError = "";

        for (let i = 0; i < proxies.length; i++) {
            const agent = proxies[i] ? new HttpsProxyAgent(proxies[i]) : undefined;

            let headers = {
                'Cookie': `.ROBLOSECURITY=${cookie}`,
                'Content-Type': 'application/json',
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
                'Origin': 'https://create.roblox.com',
                'Referer': `https://create.roblox.com/dashboard/creations/experiences/${universeId}/configure`
            };

            const configUrl = `https://develop.roblox.com/v2/universes/${universeId}/configuration`;

            // KITA COBA 3 FORMAT PAYLOAD YANG BERBEDA
            const payloads = [
                // Format 1: JSON Patch (Paling sering dipakai internal Roblox)
                [{ op: "replace", path: "/permissions/IsThirdPartyAssetAllowed", value: true }],
                // Format 2: Nested murni
                { permissions: { IsThirdPartyAssetAllowed: true } },
                // Format 3: Lowercase
                { permissions: { isThirdPartyAssetAllowed: true } }
            ];

            for (let p = 0; p < payloads.length; p++) {
                const payload = payloads[p];
                try {
                    const getRes = await axios.get(configUrl, { headers, httpsAgent: agent, validateStatus: (s) => s === 403 || s === 200 });
                    if (getRes.headers['x-csrf-token']) {
                        headers['X-CSRF-TOKEN'] = getRes.headers['x-csrf-token'];
                    }

                    let resPatch = await axios.patch(configUrl, payload, { headers, httpsAgent: agent, validateStatus: (s) => s < 500 });

                    if (resPatch.status === 200) {
                        const cek = await axios.get(configUrl, { headers, httpsAgent: agent });
                        const isAktif = cek.data.permissions?.IsThirdPartyAssetAllowed || cek.data.IsThirdPartyAssetAllowed;
                        
                        if (isAktif) {
                            success = true;
                            break; 
                        } else {
                            lastError = `Format ${p+1} jalan tapi False.`;
                        }
                    } else {
                        lastError = `Format ${p+1} Error: ${resPatch.status}`;
                    }
                } catch (err) {
                    lastError = `Format ${p+1} Exception: ${err.message}`;
                }
            }
            if (success) break;
        }

        if (success) {
            return res.json({ success: true, message: `🔥 JACKPOT! FORMAT DITERIMA!`, statusSekarang: "✅ NYALA (True)" });
        } else {
            return res.status(400).json({ 
                success: false, 
                message: `Cangcut Terancam. Error: ${lastError}`, 
                statusSekarang: "❌ MATI (False)" 
            });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
