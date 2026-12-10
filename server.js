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
        
        // KITA KEMBALI KE V2 (Endpoint yang bener buat Write)
        const configUrl = `https://develop.roblox.com/v2/universes/${universeId}/configuration`;

        let logs = [];
        logs.push(`[INFO] Mencoba V2 Token Scoping...`);

        // 1. PANCING TOKEN LANGSUNG DARI V2 (Nembak GET/PATCH kosongan)
        let csrfToken = "";
        const probeRes = await fetch(configUrl, { 
            method: 'PATCH', 
            headers: headers, 
            body: JSON.stringify({}) 
        });
        
        // WAF bakal nendang kita (403), tapi kita curi tokennya!
        if (probeRes.headers.get('x-csrf-token')) {
            csrfToken = probeRes.headers.get('x-csrf-token');
            headers['X-CSRF-TOKEN'] = csrfToken;
            logs.push(`[✓] Token V2 didapat: ${csrfToken.substring(0, 8)}...`);
        } else {
            logs.push(`[X] Gagal dapet token V2.`);
            throw new Error("Gagal dapet token V2. WAF terlalu ketat.");
        }

        // 2. TEMBAK PATCH DENGAN PAYLOAD NESTED (Format Resmi)
        const payload = {
            permissions: {
                IsThirdPartyAssetAllowed: true
            }
        };

        logs.push(`[COBA] Tembak PATCH V2...`);
        const finalRes = await fetch(configUrl, {
            method: 'PATCH',
            headers: headers,
            body: JSON.stringify(payload)
        });

        if (finalRes.ok) {
            logs.push(`[✓] PATCH V2 200 OK.`);
            
            // 3. VERIFIKASI
            // Karena GET V2 diblokir WAF (403), kita verifikasi lewat V1 aja
            const verifyUrl = `https://develop.roblox.com/v1/universes/${universeId}/configuration`;
            const verifyRes = await fetch(verifyUrl, { headers });
            const verifyData = await verifyRes.json();
            
            const isAktif = verifyData.isThirdPartyAssetAllowed === true || 
                            verifyData.permissions?.IsThirdPartyAssetAllowed === true;

            if (isAktif) {
                return res.json({ success: true, message: `🔥 JEBOLL! V2 TOKEN SCOPING BERHASIL!`, statusSekarang: "✅ NYALA (True)", logs });
            } else {
                return res.status(400).json({ success: false, message: `PATCH V2 200 OK, tapi V1 bilang False. (PHP)`, statusSekarang: "❌ MATI (False)", logs });
            }
        } else {
            const errText = await finalRes.text();
            logs.push(`[X] Gagal PATCH V2. Status: ${finalRes.status}`);
            logs.push(`[X] Detail: ${errText}`);
            return res.status(400).json({ success: false, message: `Roblox menolak PATCH V2.`, statusSekarang: "❌ MATI (False)", logs });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
