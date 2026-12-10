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
        const headers = {
            'Cookie': `.ROBLOSECURITY=${cookie}`,
            'Content-Type': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Origin': 'https://create.roblox.com',
            'Referer': `https://create.roblox.com/dashboard/creations/experiences/${placeId}/configure`
        };

        const uniRes = await fetch(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        const uniData = await uniRes.json();
        const universeId = uniData.universeId;

        // KITA PINDAH KE V1 (Karena V2 diblokir WAF pas GET)
        const configUrl = `https://develop.roblox.com/v1/universes/${universeId}/configuration`;

        let logs = [];
        logs.push(`[INFO] Mencoba ambil config dari V1...`);

        // 1. Ambil Konfigurasi V1
        const getRes = await fetch(configUrl, { headers });
        
        if (!getRes.ok) {
            throw new Error(`Gagal ambil data V1. Status: ${getRes.status}`);
        }

        const currentConfig = await getRes.json();
        logs.push(`[✓] Data V1 berhasil diambil.`);

        // 2. Suntik Settingan Third Party Asset
        // Kadang V1 suka naruh settingan di root, atau di dalam permissions
        currentConfig.isThirdPartyAssetAllowed = true;
        if (currentConfig.permissions) {
            currentConfig.permissions.isThirdPartyAssetAllowed = true;
            currentConfig.permissions.IsThirdPartyAssetAllowed = true;
        } else {
            currentConfig.permissions = { isThirdPartyAssetAllowed: true, IsThirdPartyAssetAllowed: true };
        }

        logs.push(`[INFO] Mencoba tembak balik ke V1 (Full Payload)...`);

        // 3. Pancing Token
        let csrfToken = "";
        const probeRes = await fetch(configUrl, {
            method: 'PATCH',
            headers: headers,
            body: JSON.stringify(currentConfig)
        });

        if (probeRes.headers.get('x-csrf-token')) {
            csrfToken = probeRes.headers.get('x-csrf-token');
            headers['X-CSRF-TOKEN'] = csrfToken;
        }

        if (probeRes.status === 200) {
            logs.push(`[!] Pancingan langsung 200 OK.`);
        }

        // 4. Tembakan Utama (PATCH V1)
        const finalRes = await fetch(configUrl, {
            method: 'PATCH',
            headers: headers,
            body: JSON.stringify(currentConfig)
        });

        if (finalRes.ok) {
            logs.push(`[✓] PATCH V1 berhasil (Status ${finalRes.status}).`);
            
            // 5. Verifikasi
            const verifyRes = await fetch(configUrl, { headers });
            const verifyData = await verifyRes.json();
            
            // Cek di root atau di dalam permissions
            const isAktif = verifyData.isThirdPartyAssetAllowed === true || 
                            verifyData.IsThirdPartyAssetAllowed === true ||
                            verifyData.permissions?.isThirdPartyAssetAllowed === true ||
                            verifyData.permissions?.IsThirdPartyAssetAllowed === true;

            if (isAktif) {
                return res.json({ success: true, message: `🔥 JEBOLL! V1 FULL PAYLOAD BERHASIL!`, statusSekarang: "✅ NYALA (True)", logs });
            } else {
                return res.status(400).json({ success: false, message: `PATCH V1 200 OK, tapi status masih False.`, statusSekarang: "❌ MATI (False)", logs });
            }
        } else {
            const errText = await finalRes.text();
            logs.push(`[X] Gagal PATCH V1. Status: ${finalRes.status}`);
            logs.push(`[X] Detail: ${errText}`);
            return res.status(400).json({ success: false, message: `Roblox menolak PATCH V1.`, statusSekarang: "❌ MATI (False)", logs });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
