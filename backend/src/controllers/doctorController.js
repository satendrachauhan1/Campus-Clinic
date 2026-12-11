const DoctorProfile = require('../models/DoctorProfile');
const Clinic = require('../models/Clinic');
const Appointment = require('../models/Appointment');
const SlotReservation = require('../models/SlotReservation');
const Notification = require('../models/Notification');
const normalizeTimeSlots = require('../utils/normalizeTimeSlots');
const { sendEmail, buildAppointmentEmail } = require('../utils/sendEmail');
const writeAuditLog = require('../utils/writeAuditLog');
const { getClinicDate, getClinicTimeZone, isSlotInPast, isValidClinicDate } = require('../utils/clinicTime');
const isDoctorPausedForDate = require('../utils/isDoctorPausedForDate');
const ClinicClosure = require('../models/ClinicClosure');
const ResourceReservation = require('../models/ResourceReservation');
const { getSlotsForDay, normalizeWeeklySchedule, weekdayForDate } = require('../utils/doctorSchedule');

const getAllDoctors = async (req, res, next) => {
  try {
    const filter = { isActive: true, isPubliclyVisible: { $ne: false } };
    if (req.query.specialization) filter.specialization = new RegExp(req.query.specialization.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    if (req.query.clinicId === 'none') filter.clinic = null;
    else if (req.query.clinicId) filter.clinic = req.query.clinicId;
    const doctors = await DoctorProfile.find(filter).populate(
      'user',
      'name'
    ).populate('clinic', 'name location');
    for (const doctor of doctors) {
      const normalized = normalizeTimeSlots(doctor.timeSlots);
      if (JSON.stringify(normalized) !== JSON.stringify(doctor.timeSlots)) {
        doctor.timeSlots = normalized;
        await doctor.save();
      }
    }

    res.set('Cache-Control', 'no-store').status(200).json({
      success: true,
      count: doctors.length,
      doctors,
    });
  } catch (error) {
    next(error);
  }
};

const getPublicClinics = async (req, res, next) => {
  try {
    const clinics = await Clinic.find({ isActive: true }).select('name location address phone whatsapp email hours businessHours').sort({ name: 1 }).lean();
    const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    const result = clinics.map((clinic) => ({ ...clinic, hours: clinic.hours || weekdays.filter((day) => clinic.businessHours?.[day] && !clinic.businessHours[day].closed).map((day) => `${day.slice(0, 3)} ${clinic.businessHours[day].open}–${clinic.businessHours[day].close}`).join(' · ') }));
    res.set('Cache-Control', 'no-store').json({ success: true, clinics: result });
  } catch (error) { next(error); }
};

const getPublicClosures = async (req, res, next) => {
  try {
    const closures = await ClinicClosure.find({ date: { $gte: getClinicDate() } }).select('clinic date reason').populate('clinic', 'name').sort({ date: 1 }).lean();
    res.set('Cache-Control', 'no-store').json({ success: true, closures });
  } catch (error) { next(error); }
};

const getPublicAvailability = async (req, res, next) => {
  try {
    const { date } = req.query;
    if (!isValidClinicDate(date) || date < getClinicDate()) {
      res.status(400); throw new Error('Choose a valid date from today onward');
    }
    const day = weekdayForDate(date);
    const profiles = await DoctorProfile.find({ isActive: true }).select('availableDays timeSlots weeklySchedule unavailableDates isPausedToday pauseDate').lean();
    const eligible = profiles.filter((profile) => profile.availableDays?.includes(day) && !profile.unavailableDates?.includes(date) && !isDoctorPausedForDate(profile, date));
    const booked = eligible.length ? await Appointment.find({ doctor: { $in: eligible.map((profile) => profile._id) }, appointmentDate: date, status: { $nin: ['Cancelled', 'NoShow'] } }).select('doctor timeSlot').lean() : [];
    const bookedByDoctor = new Map();
    for (const appointment of booked) {
      const id = appointment.doctor.toString();
      if (!bookedByDoctor.has(id)) bookedByDoctor.set(id, new Set());
      bookedByDoctor.get(id).add(appointment.timeSlot);
    }
    const availability = profiles.map((profile) => {
      const isWorking = profile.availableDays?.includes(day) && !profile.unavailableDates?.includes(date) && !isDoctorPausedForDate(profile, date);
      const bookedSlots = bookedByDoctor.get(profile._id.toString()) || new Set();
      return {
        doctorId: profile._id,
        freeSlots: isWorking
          ? getSlotsForDay(profile, day).filter((slot) => !bookedSlots.has(slot) && !isSlotInPast(date, slot))
          : [],
        timeSlots: isWorking ? getSlotsForDay(profile, day) : [],
      };
    });
    res.set('Cache-Control', 'no-store').json({ success: true, date, availability });
  } catch (error) { next(error); }
};

const getMyDoctorProfile = async (req, res, next) => {
  try {
    const clinicDate = getClinicDate();
    const profile = await DoctorProfile.findOne({ user: req.user._id }).populate(
      'user',
      'name email'
    );

    if (!profile) {
      res.status(404);
      throw new Error('Doctor profile not found');
    }

    let profileChanged = false;
    if (profile.isPausedToday && profile.pauseDate && profile.pauseDate !== clinicDate) {
      profile.isPausedToday = false;
      profile.pauseDate = null;
      profileChanged = true;
    } else if (profile.isPausedToday && !profile.pauseDate) {
      profile.pauseDate = clinicDate;
      profileChanged = true;
    }

    const normalized = normalizeTimeSlots(profile.timeSlots);
    if (JSON.stringify(normalized) !== JSON.stringify(profile.timeSlots)) {
      profile.timeSlots = normalized;
      profileChanged = true;
    }
    if (profileChanged) await profile.save();

    res.status(200).json({
      success: true,
      profile,
      clinicDate,
      clinicTimeZone: getClinicTimeZone(),
    });
  } catch (error) {
    next(error);
  }
};

const toggleDoctorPause = async (req, res, next) => {
  try {
    if (typeof req.body.isPausedToday !== 'boolean') {
      res.status(400);
      throw new Error('isPausedToday must be true or false');
    }
    const profile = await DoctorProfile.findOne({ user: req.user._id });
    if (!profile) {
      res.status(404);
      throw new Error('Doctor profile not found');
    }

    const clinicDate = getClinicDate();
    profile.isPausedToday = req.body.isPausedToday;
    profile.pauseDate = req.body.isPausedToday ? clinicDate : null;
    await profile.save();
    await writeAuditLog(req, {
      action: `doctor.slots_${profile.isPausedToday ? 'paused' : 'resumed'}`,
      entityType: 'DoctorProfile',
      entityId: profile._id,
      summary: `Remaining same-day slots ${profile.isPausedToday ? 'paused' : 'resumed'}`,
    });

    res.set('Cache-Control', 'no-store').json({
      success: true,
      isPausedToday: profile.isPausedToday,
      pauseDate: profile.pauseDate,
      clinicDate,
    });
  } catch (error) { next(error); }
};

const updateDoctorAvailability = async (req, res, next) => {
  try {
    const { availableDays, timeSlots, weeklySchedule, roomNumber, unavailableDates } = req.body;

    const profile = await DoctorProfile.findOne({ user: req.user._id });
    if (!profile) {
      res.status(404);
      throw new Error('Doctor profile not found');
    }

    if (weeklySchedule !== undefined) {
      profile.weeklySchedule = normalizeWeeklySchedule(weeklySchedule, availableDays || [], timeSlots || profile.timeSlots || []);
      profile.availableDays = profile.weeklySchedule.map((entry) => entry.day);
      profile.timeSlots = [...new Set(profile.weeklySchedule.flatMap((entry) => entry.timeSlots))].sort((a, b) => a.localeCompare(b));
    } else {
      if (availableDays) profile.availableDays = availableDays;
      if (timeSlots) profile.timeSlots = normalizeTimeSlots(timeSlots);
      profile.weeklySchedule = normalizeWeeklySchedule([], profile.availableDays, profile.timeSlots);
    }
    if (roomNumber) profile.roomNumber = roomNumber;
    const addedLeaveDates = unavailableDates
      ? unavailableDates.filter((date) => !profile.unavailableDates.includes(date) && date >= getClinicDate())
      : [];
    if (unavailableDates) profile.unavailableDates = unavailableDates;

    const updatedProfile = await profile.save();

    let affectedAppointments = [];
    if (addedLeaveDates.length) {
      affectedAppointments = await Appointment.find({ doctor: profile._id, appointmentDate: { $in: addedLeaveDates }, status: { $in: ['Pending', 'Approved'] } })
        .populate('student', 'name email');
      for (const appointment of affectedAppointments) {
        appointment.status = 'Cancelled';
        await appointment.save();
        await Promise.all([SlotReservation.deleteOne({ appointment: appointment._id }), ResourceReservation.deleteMany({ appointment: appointment._id })]);
        if (appointment.student?._id) {
          await Notification.create({ user: appointment.student._id, title: 'Appointment cancelled - doctor unavailable', message: `Your appointment on ${appointment.appointmentDate} at ${appointment.timeSlot} was cancelled because the doctor is unavailable. Please choose another slot.`, link: '/student/history' });
        }
        if (appointment.student?.email) {
          await sendEmail({ to: appointment.student.email, subject: `Appointment Cancelled - ${appointment.appointmentDate}`, html: buildAppointmentEmail({ studentName: appointment.student.name, doctorTitle: profile.title, doctorName: req.user.name, specialization: profile.specialization, roomNumber: profile.roomNumber, date: appointment.appointmentDate, timeSlot: appointment.timeSlot, status: 'Cancelled', heading: 'Doctor Unavailability', intro: 'Your appointment was cancelled because the doctor marked this date as leave. Please sign in to select another available time.' }) });
        }
      }
    }

    res.set('Cache-Control', 'no-store');
    res.status(200).json({
      success: true,
      message: affectedAppointments.length
        ? `Availability updated. ${affectedAppointments.length} affected appointment${affectedAppointments.length === 1 ? '' : 's'} cancelled and students notified.`
        : 'Availability schedule updated',
      profile: updatedProfile,
    });
  } catch (error) {
    next(error);
  }
};

const updateDoctorProfile = async (req, res, next) => {
  try {
    const profile = await DoctorProfile.findOne({ user: req.user._id });
    if (!profile) {
      res.status(404);
      throw new Error('Doctor profile not found');
    }

    const { name, profilePicture, bio, languages, phone, consultationType } = req.body;
    if (name !== undefined && (typeof name !== 'string' || !name.trim())) {
      res.status(400);
      throw new Error('Name cannot be empty');
    }
    if (profilePicture !== undefined) {
      if (typeof profilePicture !== 'string') {
        res.status(400);
        throw new Error('Profile picture must be an image');
      }
      if (profilePicture && !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(profilePicture)) {
        res.status(400);
        throw new Error('Upload a JPG, PNG, or WebP image');
      }
      const base64Image = profilePicture.split(',')[1] || '';
      if (Buffer.from(base64Image, 'base64').length > 2 * 1024 * 1024) {
        res.status(413);
        throw new Error('Profile picture must be 2 MB or smaller');
      }
    }
    if (consultationType !== undefined && !['In-person', 'In-person and teleconsultation'].includes(consultationType)) {
      res.status(400);
      throw new Error('Choose a valid consultation type');
    }
    if (languages !== undefined && !Array.isArray(languages)) {
      res.status(400);
      throw new Error('Languages must be an array');
    }

    if (name !== undefined) {
      req.user.name = name.trim();
      await req.user.save();
    }
    if (profilePicture !== undefined) {
      profile.profilePicture = profilePicture;
    }
    if (bio !== undefined) profile.bio = String(bio).trim();
    if (languages !== undefined) profile.languages = languages.map((language) => String(language).trim()).filter(Boolean);
    if (phone !== undefined) profile.phone = String(phone).trim();
    if (consultationType !== undefined) profile.consultationType = consultationType;

    await profile.save();
    const updatedProfile = await DoctorProfile.findById(profile._id)
      .populate('user', 'name email')
      .populate('clinic', 'name location');
    res.set('Cache-Control', 'no-store');
    res.status(200).json({ success: true, profile: updatedProfile });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllDoctors,
  getPublicClinics,
  getPublicClosures,
  getPublicAvailability,
  getMyDoctorProfile,
  updateDoctorAvailability,
  updateDoctorProfile,
  toggleDoctorPause,
};
