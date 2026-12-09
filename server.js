const express = require('express');
const path = require('path');
const { Session } = require('node-tls-client');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/custom-bypass', async (req, res) => {
    const { cookie, placeId } = req.body;

    if (!cookie || !placeId) {
        return res.status(400).json({ error: 'Cookie dan Place ID wajib diisi.' });
    }

    const session = new Session({ clientIdentifier: 'chrome_122' });

    try {
        // 1. Dapatkan Universe ID
        const uniRes = await session.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        const uniData = JSON.parse(uniRes.body);
        const universeId = uniData.universeId;

        const configUrl = `https://develop.roblox.com/v2/universes/${universeId}/configuration`;

        // 2. Header Brutality
        const headers = {
            'Cookie': `.ROBLOSECURITY=${cookie}`,
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Accept': 'application/json, text/plain, */*',
            'Origin': 'https://create.roblox.com',
            'Referer': `https://create.roblox.com/dashboard/creations/experiences/${universeId}/configure`,
            'Sec-Ch-Ua': '"Chromium";v="122", "Not(A:Brand";v="24", "Google Chrome";v="122"',
            'Sec-Ch-Ua-Mobile': '?0',
            'Sec-Ch-Ua-Platform': '"Windows"',
            'Sec-Fetch-Dest': 'empty',
            'Sec-Fetch-Mode': 'cors',
            'Sec-Fetch-Site': 'same-site'
        };

        // 3. Ambil CSRF Token
        let csrfToken = "";
        const getRes = await session.get(configUrl, { headers });
        if (getRes.headers['x-csrf-token']) {
            csrfToken = getRes.headers['x-csrf-token'];
        }
        if (csrfToken) headers['X-CSRF-TOKEN'] = csrfToken;

        // 4. Payload dari GitHub (Struktur Resmi)
        // Format: { permissions: { isThirdPartyAssetAllowed: true } }
        const payload = {
            permissions: {
                isThirdPartyAssetAllowed: true
            }
        };

        // 5. Tembak!
        const patchRes = await session.patch(configUrl, {
            headers: headers,
            body: JSON.stringify(payload)
        });

        if (patchRes.status === 200) {
            // 6. Verifikasi
            const checkRes = await session.get(configUrl, { headers });
            const checkData = JSON.parse(checkRes.body);
            const isAktif = checkData.permissions?.isThirdPartyAssetAllowed;

            if (isAktif) {
                return res.json({ success: true, message: `🔥 GITHUB FALLBACK TEMBUS!`, statusSekarang: "✅ NYALA (True)" });
            } else {
                return res.status(400).json({ 
                    success: false, 
                    message: `Format benar, tapi Roblox ngeles (False).`, 
                    statusSekarang: "❌ MATI (False)" 
                });
            }
        } else {
            return res.status(400).json({ 
                success: false, 
                message: `Roblox nolak. Status: ${patchRes.status}`, 
                detailError: patchRes.body,
                statusSekarang: "❌ MATI (False)" 
            });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    } finally {
        await session.close();
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
