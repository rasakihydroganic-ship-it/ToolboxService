(async () => {
    const placeId = "131527527503665"; // Place ID lu
    console.log("🔥 Memulai Operasi Client-Side...");

    try {
        // 1. Dapetin Universe ID
        const uniRes = await fetch(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        const uniData = await uniRes.json();
        const universeId = uniData.universeId;
        console.log(`[INFO] Universe ID: ${universeId}`);

        const configUrl = `https://develop.roblox.com/v2/universes/${universeId}/configuration`;

        // 2. Ambil CSRF Token (Pancingan)
        console.log("[INFO] Minta CSRF Token...");
        const probe = await fetch(configUrl, {
            method: 'PATCH',
            credentials: 'include', // PENTING: Biar cookie lu otomatis kepake
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
        });

        const csrfToken = probe.headers.get('x-csrf-token');
        if (!csrfToken) {
            throw new Error("Gagal dapet CSRF Token. Pastikan lu udah login.");
        }
        console.log(`[✓] Token didapat: ${csrfToken.substring(0, 10)}...`);

        // 3. Tembak PATCH (Nembak dari Browser Lu Sendiri)
        console.log("[INFO] Menembak PATCH...");
        const payload = { permissions: { IsThirdPartyAssetAllowed: true } };
        
        const res = await fetch(configUrl, {
            method: 'PATCH',
            credentials: 'include',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': csrfToken
            },
            body: JSON.stringify(payload)
        });

        if (res.ok) {
            console.log("✅ SERVER MENERIMA (Status 200).");
            
            // 4. Verifikasi
            const verify = await fetch(configUrl, { credentials: 'include' });
            const verifyData = await verify.json();
            
            const isAktif = verifyData.permissions?.IsThirdPartyAssetAllowed;
            
            if (isAktif) {
                console.log("🔥🔥🔥 GOL! STATUS BENERAN NYALA (TRUE)! 🔥🔥🔥");
                alert("BYPASS BERHASIL! CEK ROBLOX STUDIO LU!");
            } else {
                console.warn("❌ PHP LAGI! Roblox nerima tapi tetep False.");
            }
        } else {
            console.error(`❌ Gagal. Status: ${res.status}`);
        }

    } catch (error) {
        console.error("❌ Error:", error.message);
    }
})();
