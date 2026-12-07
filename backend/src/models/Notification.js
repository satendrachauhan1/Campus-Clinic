const mongoose = require('mongoose');
const notificationSchema = new mongoose.Schema({ user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true }, title: { type: String, required: true }, message: { type: String, required: true }, readAt: { type: Date, default: null }, link: { type: String, default: '' } }, { timestamps: true });
module.exports = mongoose.model('Notification', notificationSchema);
