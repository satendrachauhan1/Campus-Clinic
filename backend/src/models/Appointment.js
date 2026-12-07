const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: function requireRegisteredStudent() { return !this.isWalkIn; },
    },
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DoctorProfile',
      required: true,
    },
    appointmentDate: {
      type: String,
      required: [true, 'Appointment date is required'],
    },
    timeSlot: {
      type: String,
      required: [true, 'Time slot is required'],
    },
    appointmentType: { type: String, enum: ['Consultation', 'Follow-up', 'Vaccination', 'Wound care', 'Counseling', 'Walk-in'], default: 'Consultation' },
    durationMinutes: { type: Number, min: 10, max: 180, default: 30 },
    resourceIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'ClinicResource' }],
    triagePriority: { type: String, enum: ['Routine', 'Soon', 'Urgent'], default: 'Routine' },
    reason: {
      type: String,
      required: [true, 'Reason for visit is required'],
      trim: true,
    },
    isWalkIn: { type: Boolean, default: false },
    walkInPatient: {
      name: { type: String, default: '', trim: true },
      email: { type: String, default: '', trim: true, lowercase: true },
      phone: { type: String, default: '', trim: true },
      consentRecordedAt: { type: Date, default: null },
    },
    status: {
      type: String,
      enum: ['Pending', 'Approved', 'Completed', 'Cancelled', 'NoShow'],
      default: 'Pending',
    },
    doctorNotes: {
      type: String,
      default: '',
      trim: true,
    },
    followUpNotes: { type: String, default: '', trim: true },
    followUpDraft: { type: String, default: '', trim: true },
    followUpTitle: { type: String, default: '', trim: true },
    followUpInstructionHistory: [{
      title: { type: String, default: 'Follow-up instructions', trim: true },
      message: { type: String, required: true, trim: true },
      sentAt: { type: Date, default: Date.now },
    }],
    visitRecord: {
      bloodPressure: { type: String, default: '', trim: true },
      pulse: { type: String, default: '', trim: true },
      temperature: { type: String, default: '', trim: true },
      assessment: { type: String, default: '', trim: true },
      treatment: { type: String, default: '', trim: true },
      prescription: { type: String, default: '', trim: true },
    },
    referral: {
      destination: { type: String, default: '', trim: true },
      reason: { type: String, default: '', trim: true },
      status: { type: String, enum: ['Not referred', 'Recommended', 'Scheduled', 'Completed'], default: 'Not referred' },
      followUpDate: { type: String, default: '' },
    },
    feedbackRating: { type: Number, min: 1, max: 5, default: null },
    feedbackComment: { type: String, default: '', trim: true },
    feedbackAnswers: {
      listened: { type: String, enum: ['', 'Yes, completely', 'Mostly', 'No'], default: '' },
      nextSteps: { type: String, enum: ['', 'Very clearly', 'Somewhat', 'Not clearly'], default: '' },
      waitTime: { type: String, enum: ['', 'Short', 'Reasonable', 'Long'], default: '' },
      respect: { type: String, enum: ['', 'Always', 'Mostly', 'No'], default: '' },
    },
    feedbackEmailSent: { type: Boolean, default: false },
    checkedInAt: { type: Date, default: null },
    reminderSent: {
      type: Boolean,
      default: false,
    },
    reminderEmailSent: { type: Boolean, default: false },
    reminderInAppSent: { type: Boolean, default: false },
    retentionUntil: { type: Date, default: null },
  },
  { timestamps: true }
);

appointmentSchema.set('toJSON', {
  transform(_document, returned) {
    delete returned.accessibilityNeeds;
    delete returned.preferredLanguage;
    delete returned.medicalDisclosureConsent;
    return returned;
  },
});

appointmentSchema.index({ doctor: 1, appointmentDate: 1, timeSlot: 1 });

module.exports = mongoose.model('Appointment', appointmentSchema);
