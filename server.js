const express = require('express');
const axios = require('axios');
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/custom-bypass', async (req, res) => {
    const { placeId } = req.body;

    if (!placeId) {
        return res.status(400).json({ error: 'Place ID wajib diisi.' });
    }

    try {
        let universeId = placeId;
        const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        universeId = uniRes.data.universeId;

        // Cuma nampilin Info Game
        const infoRes = await axios.get(`https://games.roblox.com/v1/games?universeIds=${universeId}`);
        const gameData = infoRes.data.data[0];

        return res.json({ 
            success: true, 
            message: `Ini Info Game Lu:`,
            infoGame: {
                Nama: gameData.name,
                Pemain: gameData.playing,
                Kunjungan: gameData.visits,
                Deskripsi: gameData.description || "Tidak ada deskripsi"
            }
        });
    } catch (error) {
        res.status(500).json({ error: 'Gagal mengambil Info Game.', details: error.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
