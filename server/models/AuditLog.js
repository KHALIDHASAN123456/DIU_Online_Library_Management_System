const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  actorName: { type: String, default: 'System' },
  action: { type: String, required: true, index: true },
  entity: { type: String, default: '' },
  entityId: { type: String, default: '' },
  details: { type: String, default: '' },
  ip: { type: String, default: '' },
}, { timestamps: { createdAt: true, updatedAt: false } });

schema.index({ createdAt: -1 });

module.exports = mongoose.model('AuditLog', schema);
