const express = require('express');
const axios = require('axios');
const app = express();
app.use(express.json());

const ROBLOX_API_BASE = 'https://develop.roblox.com';

app.post('/api/enable-third-party', async (req, res) => {
    const { cookie, placeId } = req.body;

    if (!cookie || !placeId) {
        return res.status(400).json({ error: 'Cookie dan Place ID wajib diisi.' });
    }

    try {
        // Langkah 1: Dapatkan CSRF Token
        const getResponse = await axios.get(`${ROBLOX_API_BASE}/v2/places/${placeId}`, {
            headers: { 'Cookie': `.ROBLOSECURITY=${cookie}` },
            validateStatus: (status) => status < 500, // Tangani 403 secara manual
        });

        let csrfToken = getResponse.headers['x-csrf-token'];
        if (!csrfToken && getResponse.status === 403) {
            // Terkadang token ada di respons error
            csrfToken = getResponse.headers['x-csrf-token'];
        }
        if (!csrfToken) {
            // Jika masih tidak ada, coba request POST kosong untuk memicu token
            const csrfResponse = await axios.post(`${ROBLOX_API_BASE}/v2/places/${placeId}`, {}, {
                headers: { 'Cookie': `.ROBLOSECURITY=${cookie}` },
                validateStatus: (status) => status === 403,
            });
            csrfToken = csrfResponse.headers['x-csrf-token'];
        }

        if (!csrfToken) {
            return res.status(500).json({ error: 'Gagal mendapatkan CSRF Token dari Roblox.' });
        }

        // Langkah 2: Kirim PATCH untuk mengaktifkan setting
        const patchResponse = await axios.patch(
            `${ROBLOX_API_BASE}/v2/places/${placeId}`,
            { IsThirdPartyAssetAllowed: true },
            {
                headers: {
                    'Cookie': `.ROBLOSECURITY=${cookie}`,
                    'X-CSRF-TOKEN': csrfToken,
                    'Content-Type': 'application/json',
                },
            }
        );

        res.json({ success: true, data: patchResponse.data });
    } catch (error) {
        console.error(error.response?.data || error.message);
        res.status(500).json({
            error: 'Gagal mengaktifkan setting.',
            details: error.response?.data || error.message,
        });
    }
});

app.listen(3000, () => console.log('Server berjalan di http://localhost:3000'));
