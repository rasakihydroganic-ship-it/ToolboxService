const express = require('express');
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
        // 1. Dapatkan Universe ID pakai fetch bawaan Node.js
        const uniRes = await fetch(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        const uniData = await uniRes.json();
        const universeId = uniData.universeId;

        const configUrl = `https://develop.roblox.com/v2/universes/${universeId}/configuration`;

        let logs = [];
        let success = false;

        // Headers Lengkap (Niru 100% Chrome)
        let headers = {
            'Cookie': `.ROBLOSECURITY=${cookie}`,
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

        const payload = { permissions: { IsThirdPartyAssetAllowed: true } };

        logs.push("[COBA] Pancing Token pakai Fetch...");

        // 2. Pancing Token (PATCH kosongan)
        let csrfToken = "";
        const probeRes = await fetch(configUrl, {
            method: 'PATCH',
            headers: headers,
            body: JSON.stringify(payload)
        });
        
        if (probeRes.headers.get('x-csrf-token')) {
            csrfToken = probeRes.headers.get('x-csrf-token');
            headers['X-CSRF-TOKEN'] = csrfToken;
            logs.push(`[✓] Token didapat: ${csrfToken.substring(0, 8)}...`);
        }

        if (probeRes.status === 200) {
            logs.push(`[!] Langsung 200 OK tanpa token.`);
            // Lanjut ke cek
        }

        // 3. Tembak Beneran
        logs.push("[COBA] Tembak PATCH beneran...");
        const finalRes = await fetch(configUrl, {
            method: 'PATCH',
            headers: headers,
            body: JSON.stringify(payload)
        });

        if (finalRes.status === 200) {
            // 4. Cek Hasil
            const cekRes = await fetch(configUrl, { headers });
            const cekData = await cekRes.json();
            
            const isAktif = cekData.permissions?.IsThirdPartyAssetAllowed || cekData.IsThirdPartyAssetAllowed;

            if (isAktif === true) {
                success = true;
                logs.push(`[✓] 🔥 JACKPOT! NATIVE FETCH BERHASIL TEMBUS!`);
            } else {
                logs.push(`[X] 200 OK, tapi status di database masih False.`);
            }
        } else {
            logs.push(`[X] Gagal Tembak. Status: ${finalRes.status}`);
        }

        if (success) {
            return res.json({ success: true, message: `🔥 TEMBUS!`, statusSekarang: "✅ NYALA (True)", logs });
        } else {
            return res.status(400).json({ success: false, message: `Gagal Tembus.`, statusSekarang: "❌ MATI (False)", logs });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
