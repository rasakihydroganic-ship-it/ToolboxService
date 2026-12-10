const bypassService = require('../services/bypassService');
const responseFormatter = require('../utils/responseFormatter');
const logger = require('../utils/logger');

async function handleBypassRequest(req, res) {
    const { cookie, placeId } = req.body;

    if (!cookie || !placeId) {
        return res.status(400).json(responseFormatter.error('Cookie dan Place ID wajib diisi.'));
    }

    logger.log('INFO', `Menerima request untuk Place ID: ${placeId}`);

    try {
        const hasil = await bypassService.execute(cookie, placeId);
        return res.json(hasil);
    } catch (error) {
        logger.log('ERROR', error.message);
        res.status(500).json(responseFormatter.error('Sistem Error di Controller.', error.message));
    }
}

module.exports = { handleBypassRequest };
