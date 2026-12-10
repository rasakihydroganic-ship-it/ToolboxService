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
        // 1. Place ID -> Universe ID
        const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        const universeId = uniRes.data.universeId;

        const configUrl = `https://develop.roblox.com/v2/universes/${universeId}/configuration`;

        // 2. Header Konsisten (Niru Chrome)
        const headers = {
            'Cookie': `.ROBLOSECURITY=${cookie}`,
            'Content-Type': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Origin': 'https://create.roblox.com',
            'Referer': 'https://www.roblox.com/' // Sesuai saran StackOverflow
        };

        // 3. Payload Resmi
        const payload = {
            permissions: {
                isThirdPartyAssetAllowed: true
            }
        };

        let attemptLogs = [];
        let success = false;
        let lastErrorMsg = "";

        // 4. Looping Percobaan (Auto-Refresh Token)
        for (let i = 1; i <= 3; i++) {
            attemptLogs.push(`[PERCOBAAN ${i}]`);

            // 4a. Tembak PATCH pertama (sengaja tanpa token untuk memancing)
            let csrfToken = "";
            try {
                const probeRes = await axios.patch(configUrl, payload, {
                    headers: headers,
                    validateStatus: (s) => s === 403 || s === 200 // Tangkap 403
                });

                // Jika 200, mungkin token sudah ada di cookie, atau Roblox langsung terima
                if (probeRes.status === 200) {
                    success = true;
                    attemptLogs.push(`[✓] Sukses di percobaan pertama (tanpa token baru).`);
                    break;
                }

                // Ambil token dari header respons 403
                if (probeRes.headers['x-csrf-token']) {
                    csrfToken = probeRes.headers['x-csrf-token'];
                    attemptLogs.push(`[✓] Token didapat: ${csrfToken.substring(0, 8)}...`);
                }
            } catch (err) {
                attemptLogs.push(`[X] Gagal pancing token: ${err.message}`);
            }

            if (!csrfToken) {
                attemptLogs.push(`[X] Token kosong. WAF mungkin memblokir IP.`);
                lastErrorMsg = "WAF nolak ngasih token (IP diblokir).";
                continue;
            }

            // 4b. Tembak ulang PATCH pakai token yang baru didapat
            try {
                const finalRes = await axios.patch(configUrl, payload, {
                    headers: {
                        ...headers,
                        'X-CSRF-TOKEN': csrfToken
                    }
                });

                if (finalRes.status === 200) {
                    // 4c. Verifikasi
                    const checkRes = await axios.get(configUrl, { headers });
                    const isAktif = checkRes.data.permissions?.isThirdPartyAssetAllowed;
                    
                    if (isAktif) {
                        success = true;
                        attemptLogs.push(`[✓] SUKSES! Status di server berubah jadi True.`);
                        break;
                    } else {
                        lastErrorMsg = "PATCH 200, tapi status masih False.";
                        attemptLogs.push(`[X] ${lastErrorMsg}`);
                    }
                } else {
                    lastErrorMsg = `PATCH gagal dengan status ${finalRes.status}`;
                    attemptLogs.push(`[X] ${lastErrorMsg}`);
                }
            } catch (err) {
                lastErrorMsg = err.response?.data?.errors?.[0]?.message || err.message;
                attemptLogs.push(`[X] Error saat PATCH final: ${lastErrorMsg}`);
            }

            // Jeda 1 detik sebelum percobaan berikutnya
            await new Promise(r => setTimeout(r, 1000));
        }

        // 5. Kirim Hasil
        if (success) {
            return res.json({ success: true, message: "🔥 TEMBUS! FORMAT & TOKEN SINKRON!", statusSekarang: "✅ NYALA (True)", logs: attemptLogs });
        } else {
            return res.status(400).json({ success: false, message: lastErrorMsg || "Gagal total.", statusSekarang: "❌ MATI (False)", logs: attemptLogs });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error Internal.', details: error.message });
    }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
