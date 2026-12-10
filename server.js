const express = require('express');
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/custom-bypass', async (req, res) => {
    // Tetep pake nama 'cookie' biar sinkron sama index.html, tapi isinya API Key
    const { cookie: apiKey, placeId } = req.body;

    if (!apiKey || !placeId) {
        return res.status(400).json({ error: 'API Key dan Place ID wajib diisi.' });
    }

    try {
        const uniRes = await fetch(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        const uniData = await uniRes.json();
        const universeId = uniData.universeId;
        
        let logs = [];
        
        // ENDPOINT OPEN CLOUD API (V2)
        const configUrl = `https://apis.roblox.com/cloud/v2/universes/${universeId}`;
        
        let headers = {
            'x-api-key': apiKey,
            'Content-Type': 'application/json'
        };

        const payload = { 
            permissions: { 
                isThirdPartyAssetAllowed: true 
            } 
        };
        
        logs.push(`[COBA] Nembak Open Cloud API...`);

        const response = await fetch(configUrl, {
            method: 'PATCH',
            headers: headers,
            body: JSON.stringify(payload)
        });

        const responseText = await response.text();

        if (response.ok) {
            logs.push(`[✓] Sukses! Status: ${response.status}`);
            return res.json({ success: true, message: `🔥 TEMBUS VIA API KEY!`, statusSekarang: "✅ NYALA (True)", logs });
        } else {
            logs.push(`[X] Gagal. Status: ${response.status}`);
            logs.push(`[X] Pesan Roblox: ${responseText}`);
            return res.status(400).json({ success: false, message: `Roblox Error ${response.status}`, statusSekarang: "❌ MATI (False)", logs });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
