const express = require('express');
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/custom-bypass', async (req, res) => {
    const { apiKey, placeId } = req.body;
    // 1. Validasi input
    if (!apiKey || !placeId) {
        return res.status(400).json({ error: 'API Key dan Place ID wajib diisi.' });
    }

    try {
        // 2. Dapatkan Universe ID dari Place ID
        const uniRes = await fetch(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        if (!uniRes.ok) {
            throw new Error(`Gagal mendapatkan Universe ID. Place ID mungkin tidak valid atau API Key tidak punya akses.`);
        }
        const uniData = await uniRes.json();
        const universeId = uniData.universeId;
        
        // 3. Inisialisasi variabel untuk log dan status
        let logs = [];
        let success = false;

        // 4. Siapkan header dengan API Key
        let headers = {
            'x-api-key': apiKey,
            'Content-Type': 'application/json'
        };

        // 5. Endpoint API untuk konfigurasi universe (sesuai dokumentasi Open Cloud Configs API)
        const configUrl = `https://apis.roblox.com/cloud/v2/universes/${universeId}`;
        
        // 6. Payload untuk mengaktifkan Third Party Assets
        const payload = { 
            permissions: { 
                isThirdPartyAssetAllowed: true 
            } 
        };
        
        logs.push(`[COBA] Mengirim PATCH ke ${configUrl}...`);

        // 7. Kirim request PATCH
        const response = await fetch(configUrl, {
            method: 'PATCH',
            headers: headers,
            body: JSON.stringify(payload)
        });

        // 8. Periksa hasil respons
        if (response.ok) {
            logs.push(`[✓] Sukses! Status: ${response.status}`);
            success = true;
            const responseData = await response.json();
            logs.push(`[✓] Respons server: ${JSON.stringify(responseData)}`);
        } else {
            const errorData = await response.text();
            logs.push(`[X] Gagal. Status: ${response.status}`);
            logs.push(`[X] Detail error: ${errorData}`);
        }

        // 9. Kirim hasil akhir ke frontend
        if (success) {
            return res.json({ success: true, message: `🔥 BERHASIL VIA OPEN CLOUD API!`, statusSekarang: "✅ NYALA (True)", logs });
        } else {
            return res.status(400).json({ success: false, message: `Roblox Menolak.`, statusSekarang: "❌ MATI (False)", logs });
        }

    } catch (error) {
        console.error("Error Backend:", error);
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
