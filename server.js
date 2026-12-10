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
            'Referer': 'https://create.roblox.com/'
        };

        const uniRes = await fetch(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        const uniData = await uniRes.json();
        const universeId = uniData.universeId;
        const configUrl = `https://develop.roblox.com/v2/universes/${universeId}/configuration`;

        let logs = [];
        logs.push(`[INFO] Universe ID: ${universeId}`);

        // LANGKAH 1: Ambil konfigurasi saat ini
        logs.push(`[COBA] Mengambil konfigurasi saat ini...`);
        const getRes = await fetch(configUrl, { headers });
        
        if (!getRes.ok) {
            throw new Error(`Gagal mengambil konfigurasi. Status: ${getRes.status}`);
        }

        const currentConfig = await getRes.json();
        logs.push(`[✓] Konfigurasi berhasil diambil.`);

        // LANGKAH 2: Gabungkan perubahan ke dalam konfigurasi
        // Pastikan objek 'permissions' ada, jika tidak, buat baru.
        if (!currentConfig.permissions) {
            currentConfig.permissions = {};
        }
        
        // Set nilai yang diinginkan (coba dua variasi penulisan)
        currentConfig.permissions.IsThirdPartyAssetAllowed = true;
        currentConfig.permissions.isThirdPartyAssetAllowed = true;

        logs.push(`[INFO] Mencoba mengirim PATCH dengan payload lengkap...`);

        // LANGKAH 3: Kirim PATCH dengan payload lengkap
        let csrfToken = "";
        // Pancing token dengan PATCH pertama
        const probeRes = await fetch(configUrl, {
            method: 'PATCH',
            headers: headers,
            body: JSON.stringify(currentConfig)
        });

        if (probeRes.headers.get('x-csrf-token')) {
            csrfToken = probeRes.headers.get('x-csrf-token');
            headers['X-CSRF-TOKEN'] = csrfToken;
        }

        // PATCH kedua (tembakan sebenarnya)
        const finalRes = await fetch(configUrl, {
            method: 'PATCH',
            headers: headers,
            body: JSON.stringify(currentConfig)
        });

        if (finalRes.ok) {
            logs.push(`[✓] PATCH berhasil (Status ${finalRes.status}).`);
            
            // Verifikasi
            const verifyRes = await fetch(configUrl, { headers });
            const verifyData = await verifyRes.json();
            const isAktif = verifyData.permissions?.IsThirdPartyAssetAllowed || verifyData.permissions?.isThirdPartyAssetAllowed;

            if (isAktif === true) {
                return res.json({ success: true, message: `🔥 TEMBUS! FULL PAYLOAD BERHASIL!`, statusSekarang: "✅ NYALA (True)", logs });
            } else {
                return res.status(400).json({ success: false, message: `PATCH 200 OK, tapi status masih False.`, statusSekarang: "❌ MATI (False)", logs });
            }
        } else {
            const errorText = await finalRes.text();
            logs.push(`[X] Gagal PATCH. Status: ${finalRes.status}`);
            logs.push(`[X] Detail: ${errorText}`);
            return res.status(400).json({ success: false, message: `Roblox menolak PATCH.`, statusSekarang: "❌ MATI (False)", logs });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
