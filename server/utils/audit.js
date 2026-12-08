const AuditLog = require('../models/AuditLog');

// Records who did what. Never throws: a logging problem must not break the real action.
module.exports = async function audit(req, action, entity = '', entityId = '', details = '', actor) {
  try {
    const user = actor || req?.user;
    await AuditLog.create({
      actor: user?._id, actorName: user?.name || 'Anonymous', action, entity,
      entityId: entityId ? String(entityId) : '', details: String(details).slice(0, 500), ip: req?.ip || '',
    });
  } catch (e) { console.error('Audit log failed:', e.message); }
};
