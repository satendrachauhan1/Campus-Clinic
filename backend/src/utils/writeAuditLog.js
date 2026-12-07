const AuditLog = require('../models/AuditLog');

module.exports = async function writeAuditLog(req, { action, entityType, entityId = '', summary, metadata = {} }) {
  try {
    await AuditLog.create({ actor: req.user?._id || null, actorEmail: req.user?.email || '', action, entityType, entityId: String(entityId || ''), summary, metadata });
  } catch (error) {
    console.error('Audit log write failed:', error.message);
  }
};
