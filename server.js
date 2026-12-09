const express = require('express');
const axios = require('axios');
const path = require('path');
const { GraphQLClient, gql } = require('graphql-request');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/custom-bypass', async (req, res) => {
    const { cookie, placeId } = req.body;

    if (!cookie || !placeId) {
        return res.status(400).json({ error: 'Cookie dan Place ID wajib diisi.' });
    }

    try {
        // 1. Dapatkan Universe ID
        let universeId;
        try {
            const uniRes = await axios.get(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
            universeId = uniRes.data.universeId;
        } catch (err) {
            return res.status(400).json({ error: 'Place ID tidak valid.' });
        }

        // 2. Setup GraphQL Client
        const endpoint = 'https://apis.roblox.com/graphql';
        
        // Spoofing Browser Asli
        let headers = {
            'Cookie': `.ROBLOSECURITY=${cookie}`,
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Origin': 'https://create.roblox.com',
            'Referer': 'https://create.roblox.com/'
        };

        // 3. Ambil CSRF Token dari GraphQL
        let csrfToken = "";
        try {
            const getRes = await axios.post(endpoint, { query: '{ __typename }' }, { headers, validateStatus: (s) => s === 403 });
            if (getRes.headers['x-csrf-token']) csrfToken = getRes.headers['x-csrf-token'];
        } catch (e) {}

        if (csrfToken) headers['X-CSRF-TOKEN'] = csrfToken;

        const client = new GraphQLClient(endpoint, { headers });

        // 4. MUTASI GRAPHQL (Trik Nembak Internal)
        // Ini adalah "query" internal yang biasanya dipakai dashboard
        const mutation = gql`
            mutation UpdateUniverseConfiguration($universeId: ID!, $isThirdPartyAssetAllowed: Boolean!) {
                updateUniverseConfiguration(
                    universeId: $universeId, 
                    input: { isThirdPartyAssetAllowed: $isThirdPartyAssetAllowed }
                ) {
                    universeId
                    isThirdPartyAssetAllowed
                }
            }
        `;

        try {
            const data = await client.request(mutation, {
                universeId: universeId,
                isThirdPartyAssetAllowed: true
            });

            if (data && data.updateUniverseConfiguration) {
                return res.json({ success: true, message: `🔥 GRAPHQL TEMBUS!`, statusSekarang: "✅ NYALA (True)" });
            }
        } catch (graphqlErr) {
            // Kalau GraphQL gagal, balikin error detail
            return res.status(400).json({ 
                success: false, 
                message: `GraphQL Gagal: ${graphqlErr.message}`, 
                details: graphqlErr.response?.errors || graphqlErr.response,
                statusSekarang: "❌ MATI (False)" 
            });
        }

    } catch (error) {
        res.status(500).json({ error: 'Sistem Error.', details: error.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
