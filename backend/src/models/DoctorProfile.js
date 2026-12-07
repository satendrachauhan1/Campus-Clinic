const mongoose = require('mongoose');
const staffTitles = require('../utils/staffTitles');

const doctorProfileSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      enum: staffTitles,
      default: 'Dr.',
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    specialization: {
      type: String,
      required: [true, 'Specialization is required'],
      trim: true,
    },
    qualification: {
      type: String,
      default: 'MBBS',
      trim: true,
    },
    profilePicture: {
      type: String,
      default: '',
    },
    roomNumber: {
      type: String,
      default: 'Room 101',
      trim: true,
    },
    availableDays: {
      type: [String],
      default: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
    },
    unavailableDates: { type: [String], default: [] },
    isPausedToday: { type: Boolean, default: false },
    pauseDate: { type: String, default: null },
    clinic: { type: mongoose.Schema.Types.ObjectId, ref: 'Clinic', default: null },
    timeSlots: {
      type: [String],
      default: [
        '09:00 AM - 10:00 AM',
        '10:00 AM - 11:00 AM',
        '11:00 AM - 12:00 PM',
        '02:00 PM - 03:00 PM',
        '03:00 PM - 04:00 PM',
      ],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('DoctorProfile', doctorProfileSchema);
