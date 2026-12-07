const Medicine = require('../models/Medicine');

const getPharmacyCatalog = async (req, res, next) => {
  try {
    const medicines = await Medicine.find({})
      .select('name firstAdded section sections indications dosageForms atcCodes combinedWith cancer biological url price priceCurrency source sourceUrl attribution lastSyncedAt')
      .sort({ name: 1 })
      .lean();

    if (!medicines.length) {
      return res.status(503).json({ success: false, message: 'The medicine catalogue has not been imported into MongoDB yet.' });
    }
    const lastSyncedAt = medicines.reduce((latest, item) => item.lastSyncedAt && item.lastSyncedAt > latest ? item.lastSyncedAt : latest, medicines[0].lastSyncedAt || null);
    return res.set('Cache-Control', 'public, max-age=300').json({
      success: true,
      count: medicines.length,
      source: 'WHO electronic Essential Medicines List (eEML)',
      sourceUrl: 'https://list.essentialmeds.org/',
      attribution: medicines[0].attribution,
      updated: lastSyncedAt,
      priceNote: 'The source dataset does not provide retail prices.',
      medicines,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = { getPharmacyCatalog };
