const express = require('express');
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/custom-bypass', async (req, res) => {
    // cookie di sini adalah string panjang yang lu masukin dari web
    const { cookie, placeId } = req.body;

    if (!cookie || !placeId) {
        return res.status(400).json({ error: 'Cookie dan Place ID wajib diisi.' });
    }

    try {
        // 1. Dapetin Universe ID pakai Fetch bawaan Node.js
        const uniRes = await fetch(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        const uniData = await uniRes.json();
        const universeId = uniData.universeId;

        let logs = [];
        let success = false;

        // 2. HEADER PENYAMARAN TOTAL (Niru Browser Chrome)
        let headers = {
            'Cookie': cookie, // Kirim semua cookie yang lu masukin
            'Content-Type': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Origin': 'https://create.roblox.com',
            'Referer': 'https://create.roblox.com/',
            'Accept': 'application/json, text/plain, */*',
            'Accept-Language': 'en-US,en;q=0.9',
            'Sec-Ch-Ua': '"Chromium";v="122", "Not(A:Brand";v="24", "Google Chrome";v="122"',
            'Sec-Ch-Ua-Mobile': '?0',
            'Sec-Ch-Ua-Platform': '"Windows"',
            'Sec-Fetch-Dest': 'empty',
            'Sec-Fetch-Mode': 'cors',
            'Sec-Fetch-Site': 'same-site'
        };

        // 3. 3 ENDPOINT SAKTI (Kita tembak semua biar WAF bingung)
        const endpoints = [
            `https://develop.roblox.com/v2/universes/${universeId}/configuration`,
            `https://apis.roblox.com/universes/v1/universes/${universeId}/configuration`,
            `https://develop.roblox.com/v1/universes/${universeId}/configuration`
        ];

        const payload = { permissions: { IsThirdPartyAssetAllowed: true } };

        for (let i = 0; i < endpoints.length; i++) {
            const url = endpoints[i];
            logs.push(`[COBA] Nembak Endpoint ${i+1}...`);

            try {
                // 4. Pancing Token (PATCH Pertama)
                let csrfToken = "";
                const probeRes = await fetch(url, {
                    method: 'PATCH',
                    headers: headers,
                    body: JSON.stringify(payload)
                });
                
                if (probeRes.headers.get('x-csrf-token')) {
                    csrfToken = probeRes.headers.get('x-csrf-token');
                    headers['X-CSRF-TOKEN'] = csrfToken;
                }

                // 5. Tembak Beneran (PATCH Kedua pakai Token)
                const finalRes = await fetch(url, {
                    method: 'PATCH',
                    headers: headers,
                    body: JSON.stringify(payload)
                });

                if (finalRes.status === 200) {
                    // 6. Cek Status di Server
                    const cekRes = await fetch(url, { headers });
                    const cekData = await cekRes.json();
                    
                    const isAktif = cekData.permissions?.IsThirdPartyAssetAllowed || 
                                    cekData.IsThirdPartyAssetAllowed || 
                                    cekData.isThirdPartyAssetAllowed;

                    if (isAktif === true) {
                        success = true;
                        logs.push(`[✓] 🔥 JACKPOT! ENDPOINT ${i+1} BERHASIL NEMBUS!`);
                        break;
                    } else {
                        logs.push(`[X] Endpoint ${i+1} 200 OK, tapi status di database masih False.`);
                    }
                } else {
                    logs.push(`[X] Endpoint ${i+1} Gagal Tembak. Status: ${finalRes.status}`);
                }
            } catch (err) {
                logs.push(`[X] Endpoint ${i+1} Error: ${err.message}`);
            }
        }

        if (success) {
            return res.json({ success: true, message: `🔥 TEMBUS! FULL COOKIE BERHASIL!`, statusSekarang: "✅ NYALA (True)", logs });
        } else {
            return res.status(400).json({ success: false, message: `Roblox Tetep Ngeyel.`, statusSekarang: "❌ MATI (False)", logs });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
