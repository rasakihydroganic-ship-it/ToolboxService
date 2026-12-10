const express = require('express');
const router = express.Router();
const mainController = require('./controllers/mainController');

router.post('/custom-bypass', mainController.handleBypassRequest);

module.exports = router;
