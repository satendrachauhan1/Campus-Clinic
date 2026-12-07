const express = require('express');
const { getPharmacyCatalog } = require('../controllers/pharmacyController');

const router = express.Router();
router.get('/catalog', getPharmacyCatalog);

module.exports = router;
