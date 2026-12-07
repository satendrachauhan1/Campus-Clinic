const Appointment = require('../models/Appointment');
const DoctorProfile = require('../models/DoctorProfile');
const Waitlist = require('../models/Waitlist');
const SlotReservation = require('../models/SlotReservation');
const Notification = require('../models/Notification');
const writeAuditLog = require('../utils/writeAuditLog');
const { sendEmail, emailConfigured, buildAppointmentEmail, buildDoctorAppointmentEmail } = require('../utils/sendEmail');
const { getClinicDate, isSlotInPast, isValidClinicDate } = require('../utils/clinicTime');
const isDoctorPausedForDate = require('../utils/isDoctorPausedForDate');
const ClinicClosure = require('../models/ClinicClosure');
const ClinicResource = require('../models/ClinicResource');
const Clinic = require('../models/Clinic');
const ClinicSettings = require('../models/ClinicSettings');
const mongoose = require('mongoose');
const ResourceReservation = require('../models/ResourceReservation');

const SERVICE_DURATIONS = { Consultation: 30, 'Follow-up': 20, Vaccination: 20, 'Wound care': 30, Counseling: 45, 'Walk-in': 30 };
const slotMinutes = (slot) => {
  const [start, end] = String(slot).split(/\s+-\s+/);
  const parse = (value) => {
    const match = value?.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!match) return null;
    let hour = Number(match[1]) % 12;
    if (match[3].toUpperCase() === 'PM') hour += 12;
    return hour * 60 + Number(match[2]);
  };
  const a = parse(start); const b = parse(end);
  return a === null || b === null ? 60 : Math.max(0, b - a);
};
const timeOfDayMinutes = (value) => { const text = String(value || ''); const twentyFour = text.match(/^(\d{2}):(\d{2})$/); if (twentyFour) return Number(twentyFour[1]) * 60 + Number(twentyFour[2]); const match = text.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i); if (!match) return null; let hour = Number(match[1]) % 12; if (match[3].toUpperCase() === 'PM') hour += 12; return hour * 60 + Number(match[2]); };
const slotWithinClinicHours = (slot, date, hours) => {
  if (!hours || !Object.keys(hours).length) return true;
  const day = new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' }).toLowerCase();
  const schedule = hours[day];
  if (!schedule || schedule.closed) return false;
  const [startText, endText] = String(slot).split(/\s+-\s+/);
  const start = timeOfDayMinutes(startText); const end = timeOfDayMinutes(endText);
  const open = timeOfDayMinutes(schedule.open); const close = timeOfDayMinutes(schedule.close);
  return [start, end, open, close].every((item) => item !== null) && start >= open && end <= close;
};

const reserveResources = async (resources, appointmentDate, timeSlot, appointmentId) => {
  const created = [];
  try {
    for (const resource of resources) {
      let reserved = false;
      for (let unitNumber = 0; unitNumber < resource.quantity; unitNumber += 1) {
        try {
          const reservation = await ResourceReservation.create({ resource: resource._id, appointmentDate, timeSlot, unitNumber, appointment: appointmentId });
          created.push(reservation._id);
          reserved = true;
          break;
        } catch (error) { if (error.code !== 11000) throw error; }
      }
      if (!reserved) { const error = new Error(`${resource.name} is already reserved for that time.`); error.statusCode = 409; throw error; }
    }
    return created;
  } catch (error) {
    if (created.length) await ResourceReservation.deleteMany({ _id: { $in: created } });
    throw error;
  }
};

const notifyWaitlist = async ({ doctor, appointmentDate, timeSlot }) => {
  const waiter = await Waitlist.findOne({ doctor, appointmentDate, timeSlot, notifiedAt: null })
    .sort({ createdAt: 1 }).populate('student', 'name email');
  if (!waiter) return;
  waiter.notifiedAt = new Date();
  await waiter.save();
  if (waiter.student?.email) {
    sendEmail({ to: waiter.student.email, subject: 'A clinic appointment slot opened',
      html: `<p>Hi ${waiter.student.name},</p><p>A slot opened for ${appointmentDate} at ${timeSlot}. Please sign in to Campus Clinic and book it. The slot is offered on a first come, first served basis.</p>` });
  }
};

const validateSlot = (doctor, appointmentDate, timeSlot) => {
  if (!isValidClinicDate(appointmentDate) || appointmentDate < getClinicDate()) {
    return 'Choose a valid date from today onward';
  }
  if (isDoctorPausedForDate(doctor, appointmentDate)) {
    return 'This doctor has paused remaining appointment slots for today';
  }
  const day = new Date(`${appointmentDate}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
  if (!doctor.availableDays.includes(day)) return 'The doctor is not available on that day';
  if (doctor.unavailableDates?.includes(appointmentDate)) return 'The doctor is unavailable on this date';
  if (!doctor.timeSlots.includes(timeSlot)) return 'Choose one of the doctor’s listed time slots';
  if (isSlotInPast(appointmentDate, timeSlot)) return 'This time slot has already passed. Choose a future slot.';
  return null;
};

const joinWaitlist = async (req, res, next) => {
  try {
    const { doctorId, appointmentDate, timeSlot, reason = '' } = req.body;
    const doctor = await DoctorProfile.findOne({ _id: doctorId, isActive: true }).populate('clinic', 'businessHours');
    if (!doctor || !appointmentDate || !timeSlot) {
      res.status(400); throw new Error('Choose an active doctor, date, and time slot');
    }
    const slotError = validateSlot(doctor, appointmentDate, timeSlot);
    if (slotError) { res.status(400); throw new Error(slotError); }
    const clinicId = doctor.clinic?._id || doctor.clinic || null;
    if (await ClinicClosure.exists({ date: appointmentDate, $or: [{ clinic: null }, { clinic: clinicId }] })) { res.status(409); throw new Error('The clinic is closed on this date.'); }
    if (doctor.clinic?.businessHours && !slotWithinClinicHours(timeSlot, appointmentDate, doctor.clinic.businessHours)) { res.status(400); throw new Error('The selected time is outside this clinic’s opening hours.'); }
    const booked = await Appointment.exists({ doctor: doctorId, appointmentDate, timeSlot, status: { $nin: ['Cancelled', 'NoShow'] } });
    if (!booked) { res.status(409); throw new Error('That slot is open now. Book it directly.'); }
    const entry = await Waitlist.findOneAndUpdate(
      { student: req.user._id, doctor: doctorId, appointmentDate, timeSlot },
      { $setOnInsert: { student: req.user._id, doctor: doctorId, appointmentDate, timeSlot, reason } },
      { upsert: true, new: true }
    );
    res.status(201).json({ success: true, entry });
  } catch (error) { next(error); }
};

const getMyWaitlist = async (req, res, next) => {
  try {
    const entries = await Waitlist.find({ student: req.user._id }).populate({ path: 'doctor', select: 'title specialization roomNumber', populate: { path: 'user', select: 'name' } }).sort({ createdAt: -1 });
    res.status(200).json({ success: true, entries });
  } catch (error) { next(error); }
};

const leaveWaitlist = async (req, res, next) => {
  try {
    const entry = await Waitlist.findOneAndDelete({ _id: req.params.id, student: req.user._id });
    if (!entry) { res.status(404); throw new Error('Waitlist entry not found'); }
    res.json({ success: true, message: 'Removed from the waitlist' });
  } catch (error) { next(error); }
};

const checkInAppointment = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) { res.status(404); throw new Error('Appointment not found'); }
    if (appointment.student.toString() !== req.user._id.toString()) { res.status(403); throw new Error('Not authorized to check in'); }
    if (!['Pending', 'Approved'].includes(appointment.status)) { res.status(400); throw new Error('Only upcoming appointments can be checked in'); }
    if (appointment.appointmentDate !== getClinicDate()) { res.status(400); throw new Error('Check-in is available on the appointment date'); }
    appointment.checkedInAt = appointment.checkedInAt || new Date();
    await appointment.save();
    const checkedInAhead = await Appointment.countDocuments({
      doctor: appointment.doctor, appointmentDate: appointment.appointmentDate,
      checkedInAt: { $lt: appointment.checkedInAt }, status: { $in: ['Pending', 'Approved'] },
    });
    const queuePosition = checkedInAhead + 1;
    res.status(200).json({ success: true, appointment, queue: { position: queuePosition, estimatedWaitMinutes: checkedInAhead * 10 } });
  } catch (error) { next(error); }
};

const getAppointmentQueue = async (req, res, next) => {
  try {
    const appointment = await Appointment.findOne({ _id: req.params.id, student: req.user._id });
    if (!appointment || !appointment.checkedInAt || appointment.appointmentDate !== getClinicDate() || !['Pending', 'Approved'].includes(appointment.status)) { res.status(404); throw new Error('Active check-in not found'); }
    const ahead = await Appointment.countDocuments({ doctor: appointment.doctor, appointmentDate: appointment.appointmentDate, checkedInAt: { $lt: appointment.checkedInAt }, status: { $in: ['Pending', 'Approved'] } });
    res.set('Cache-Control', 'no-store').json({ success: true, queue: { position: ahead + 1, estimatedWaitMinutes: ahead * 10 } });
  } catch (error) { next(error); }
};

const getBookedSlots = async (req, res, next) => {
  try {
    const { doctorId, date } = req.query;

    if (!doctorId || !date) {
      res.status(400);
      throw new Error('doctorId and date query parameters are required');
    }

    if (!isValidClinicDate(date) || date < getClinicDate()) {
      res.status(400);
      throw new Error('Choose a valid date from today onward');
    }

    const doctor = await DoctorProfile.findOne({ _id: doctorId, isActive: true }).select('timeSlots isPausedToday pauseDate clinic roomNumber');
    if (!doctor) {
      res.status(404);
      throw new Error('Selected doctor is not available');
    }

    const closure = await ClinicClosure.findOne({ date, $or: [{ clinic: null }, { clinic: doctor.clinic || null }] }).lean();
    if (closure) return res.status(200).json({ success: true, bookedSlots: doctor.timeSlots, pastSlots: [], isPausedToday: true, closure: { reason: closure.reason } });
    const clinic = doctor.clinic ? await Clinic.findById(doctor.clinic).select('businessHours').lean() : null;

    const room = doctor.roomNumber ? await ClinicResource.findOne({ kind: 'Room', name: doctor.roomNumber, isActive: true, clinic: doctor.clinic ? { $in: [doctor.clinic, null] } : null }).select('_id quantity').lean() : null;
    const roomDoctorIds = !room && doctor.roomNumber ? await DoctorProfile.find({ _id: { $ne: doctor._id }, roomNumber: doctor.roomNumber, clinic: doctor.clinic || null, isActive: true }).distinct('_id') : [];
    const activeAppointments = await Appointment.find({
      $or: [{ doctor: doctorId }, ...(roomDoctorIds.length ? [{ doctor: { $in: roomDoctorIds } }] : [])],
      appointmentDate: date,
      status: { $nin: ['Cancelled', 'NoShow'] },
    }).select('timeSlot');

    const roomReservations = room ? await ResourceReservation.find({ resource: room._id, appointmentDate: date }).select('timeSlot').lean() : [];
    const roomBusySlots = room ? [...new Set(roomReservations.filter((item) => roomReservations.filter((entry) => entry.timeSlot === item.timeSlot).length >= room.quantity).map((item) => item.timeSlot))] : [];
    const bookedSlots = [...new Set([...activeAppointments.map((apt) => apt.timeSlot), ...roomBusySlots])];
    const pastSlots = (doctor.timeSlots || []).filter((slot) => isSlotInPast(date, slot));
    const unavailableSlots = clinic?.businessHours ? (doctor.timeSlots || []).filter((slot) => !slotWithinClinicHours(slot, date, clinic.businessHours)) : [];

    res.status(200).json({
      success: true,
      bookedSlots,
      pastSlots,
      unavailableSlots,
      isPausedToday: isDoctorPausedForDate(doctor, date),
    });
  } catch (error) {
    next(error);
  }
};

const getBookableResources = async (req, res, next) => {
  try {
    const resources = await ClinicResource.find({ kind: { $in: ['Room', 'Equipment'] }, isActive: true, quantity: { $gt: 0 } }).select('name kind quantity clinic').populate('clinic', 'name').sort({ kind: 1, name: 1 }).lean();
    res.set('Cache-Control', 'no-store').json({ success: true, resources });
  } catch (error) { next(error); }
};

const bookAppointment = async (req, res, next) => {
  try {
    const { doctorId, appointmentDate, timeSlot, reason, appointmentType = 'Consultation', resourceIds = [] } = req.body;

    if (!doctorId || !appointmentDate || !timeSlot || !reason) {
      res.status(400);
      throw new Error('Doctor, date, time slot, and reason are all required');
    }

    const doctorProfile = await DoctorProfile.findById(doctorId).populate('user', 'name email').populate('clinic', 'businessHours');
    if (!doctorProfile || !doctorProfile.isActive) {
      res.status(404);
      throw new Error('Selected doctor is not available');
    }
    if (!Object.hasOwn(SERVICE_DURATIONS, appointmentType)) { res.status(400); throw new Error('Choose a valid appointment type'); }
    if (SERVICE_DURATIONS[appointmentType] > slotMinutes(timeSlot)) { res.status(400); throw new Error('This appointment type needs a longer time slot.'); }
    if (!Array.isArray(resourceIds) || resourceIds.length > 5) { res.status(400); throw new Error('Choose up to five rooms or equipment resources'); }
    const clinicId = doctorProfile.clinic?._id || doctorProfile.clinic || null;
    const room = doctorProfile.roomNumber ? await ClinicResource.findOne({ kind: 'Room', name: doctorProfile.roomNumber, isActive: true, clinic: clinicId ? { $in: [clinicId, null] } : null }).select('_id').lean() : null;
    const uniqueResourceIds = [...new Set([...resourceIds.map(String), ...(room ? [String(room._id)] : [])])];
    if (uniqueResourceIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) { res.status(400); throw new Error('One or more selected resources are invalid'); }
    const resources = uniqueResourceIds.length ? await ClinicResource.find({ _id: { $in: uniqueResourceIds }, kind: { $in: ['Room', 'Equipment'] }, isActive: true, quantity: { $gt: 0 } }) : [];
    if (resources.length !== uniqueResourceIds.length) { res.status(400); throw new Error('One or more selected resources are unavailable'); }
    for (const resource of resources) {
      if (resource.clinic && String(resource.clinic) !== String(doctorProfile.clinic?._id || doctorProfile.clinic || '')) { res.status(400); throw new Error(`${resource.name} belongs to another clinic location.`); }
    }
    const closure = await ClinicClosure.findOne({ date: appointmentDate, $or: [{ clinic: null }, { clinic: clinicId }] });
    if (closure) { res.status(409); throw new Error(`The clinic is closed on this date: ${closure.reason}`); }
    const slotError = validateSlot(doctorProfile, appointmentDate, timeSlot);
    if (slotError) { res.status(400); throw new Error(slotError); }
    if (doctorProfile.clinic && !slotWithinClinicHours(timeSlot, appointmentDate, doctorProfile.clinic.businessHours)) { res.status(400); throw new Error('The selected time is outside this clinic’s opening hours.'); }

    const duplicateRequest = await Appointment.exists({ student: req.user._id, doctor: doctorId, appointmentDate, timeSlot, status: { $nin: ['Cancelled', 'NoShow'] } });
    if (duplicateRequest) { res.status(409); throw new Error('You already have an appointment request for this doctor and time. Check My Appointments.'); }
    const existingSlot = await Appointment.exists({ doctor: doctorId, appointmentDate, timeSlot, status: { $nin: ['Cancelled', 'NoShow'] } });
    if (existingSlot) { res.status(409); throw new Error('This time slot was just booked. Please select another slot.'); }
    if (doctorProfile.roomNumber && !room) {
      const roomDoctors = await DoctorProfile.find({ _id: { $ne: doctorProfile._id }, roomNumber: doctorProfile.roomNumber, clinic: clinicId, isActive: true }).distinct('_id');
      if (roomDoctors.length && await Appointment.exists({ doctor: { $in: roomDoctors }, appointmentDate, timeSlot, status: { $nin: ['Cancelled', 'NoShow'] } })) { res.status(409); throw new Error('The assigned room is already in use for that time. Please choose another slot.'); }
    }

    const appointmentId = new Appointment()._id;
    try {
      await SlotReservation.create({ doctor: doctorId, appointmentDate, timeSlot, appointment: appointmentId });
    } catch (error) {
      if (error.code === 11000) { res.status(409); throw new Error('This time slot was just booked. Please select another slot.'); }
      throw error;
    }
    try { await reserveResources(resources, appointmentDate, timeSlot, appointmentId); }
    catch (error) { await SlotReservation.deleteOne({ appointment: appointmentId }); if (error.statusCode) res.status(error.statusCode); throw error; }
    const retentionSettings = await ClinicSettings.findOne({ key: 'global' }).select('appointmentRetentionDays').lean();
    const retentionDays = retentionSettings?.appointmentRetentionDays || Number(process.env.APPOINTMENT_RETENTION_DAYS) || 0;
    let appointment;
    try { appointment = await Appointment.create({
      _id: appointmentId,
      student: req.user._id,
      doctor: doctorId,
      appointmentDate,
      timeSlot,
      reason,
      appointmentType,
      durationMinutes: SERVICE_DURATIONS[appointmentType],
      resourceIds: uniqueResourceIds,
      retentionUntil: retentionDays > 0 ? new Date(Date.now() + retentionDays * 86400000) : null,
      status: 'Pending',
    }); } catch (error) { await Promise.all([SlotReservation.deleteOne({ appointment: appointmentId }), ResourceReservation.deleteMany({ appointment: appointmentId })]); throw error; }
    await writeAuditLog(req, { action: 'appointment.booked', entityType: 'Appointment', entityId: appointment._id, summary: `Appointment request created for ${appointmentDate} ${timeSlot}` });

    const notifications = { configured: emailConfigured(), queued: emailConfigured() };
    const sendBookingEmails = async () => {
      const emailResults = await Promise.all([
        sendEmail({
      to: req.user.email,
      subject: `Appointment Booked - ${appointmentDate} at ${timeSlot}`,
      html: buildAppointmentEmail({
        studentName: req.user.name,
        doctorTitle: doctorProfile.title,
        doctorName: doctorProfile.user.name,
        specialization: doctorProfile.specialization,
        roomNumber: doctorProfile.roomNumber,
        date: appointmentDate,
        timeSlot,
        status: 'Pending',
        heading: 'Appointment Request Received',
        intro: 'Your campus clinic slot has been reserved and is awaiting doctor approval.',
      }),
        }),
        doctorProfile.user?.email ? sendEmail({
        to: doctorProfile.user.email,
        subject: `New Appointment Request - ${appointmentDate} at ${timeSlot}`,
        html: buildDoctorAppointmentEmail({
          doctorTitle: doctorProfile.title,
          doctorName: doctorProfile.user.name,
          studentName: req.user.name,
          studentEmail: req.user.email,
          specialization: doctorProfile.specialization,
          roomNumber: doctorProfile.roomNumber,
          date: appointmentDate,
          timeSlot,
          reason,
        }),
        }) : Promise.resolve(false),
      ]);
      return emailResults;
    };
    if (notifications.configured) {
      sendBookingEmails().catch((error) => console.error('Booking email notifications failed:', error.message));
    }
    const notificationWrites = [Notification.create({ user: req.user._id, title: 'Appointment request sent', message: `Your appointment request for ${appointmentDate} at ${timeSlot} was sent to ${doctorProfile.title} ${doctorProfile.user.name}.`, link: '/student/history' })];
    if (doctorProfile.user?._id) notificationWrites.push(Notification.create({ user: doctorProfile.user._id, title: 'New appointment request', message: `${req.user.name} requested ${appointmentDate} at ${timeSlot}.`, link: '/doctor/appointments?status=Pending' }));
    await Promise.all(notificationWrites);

    res.status(201).json({
      success: true,
      message: 'Appointment booked successfully!',
      appointment,
      emailNotifications: { ...notifications, doctorEmailAvailable: Boolean(doctorProfile.user?.email) },
    });
  } catch (error) {
    next(error);
  }
};

const getMyAppointments = async (req, res, next) => {
  try {
    const appointments = await Appointment.find({ student: req.user._id }).select('-accessibilityNeeds -preferredLanguage -medicalDisclosureConsent -followUpDraft')
      .populate({
        path: 'doctor',
        select: 'title specialization roomNumber timeSlots',
        populate: { path: 'user', select: 'name email' },
      })
      .populate('resourceIds', 'name kind')
      .sort({ appointmentDate: -1, createdAt: -1 });

    res.status(200).json({
      success: true,
      appointments,
    });
  } catch (error) {
    next(error);
  }
};

const cancelAppointment = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id).populate({
      path: 'doctor',
      select: 'title specialization roomNumber',
      populate: { path: 'user', select: 'name' },
    });

    if (!appointment) {
      res.status(404);
      throw new Error('Appointment not found');
    }

    if (appointment.student.toString() !== req.user._id.toString()) {
      res.status(403);
      throw new Error('Not authorized to cancel this appointment');
    }

    if (!['Pending', 'Approved'].includes(appointment.status)) {
      res.status(400);
      throw new Error(`Cannot cancel an appointment that is already ${appointment.status}`);
    }

    appointment.status = 'Cancelled';
    await appointment.save();
    await writeAuditLog(req, { action: 'appointment.cancelled', entityType: 'Appointment', entityId: appointment._id, summary: 'Student cancelled appointment' });
    await SlotReservation.deleteOne({ appointment: appointment._id });
    await ResourceReservation.deleteMany({ appointment: appointment._id });
    await Notification.create({ user: appointment.student._id, title: 'Appointment cancelled', message: `Your visit on ${appointment.appointmentDate} at ${appointment.timeSlot} was cancelled.`, link: '/student/history' });
    const doctorUserId = appointment.doctor?.user?._id;
    if (doctorUserId) await Notification.create({ user: doctorUserId, title: 'Student cancelled appointment', message: `${req.user.name} cancelled the appointment on ${appointment.appointmentDate} at ${appointment.timeSlot}.`, link: '/doctor/appointments' });
    await notifyWaitlist({ doctor: appointment.doctor._id, appointmentDate: appointment.appointmentDate, timeSlot: appointment.timeSlot });

    sendEmail({
      to: req.user.email,
      subject: `Appointment Cancelled - ${appointment.appointmentDate}`,
      html: buildAppointmentEmail({
        studentName: req.user.name,
        doctorTitle: appointment.doctor.title,
        doctorName: appointment.doctor.user.name,
        specialization: appointment.doctor.specialization,
        roomNumber: appointment.doctor.roomNumber,
        date: appointment.appointmentDate,
        timeSlot: appointment.timeSlot,
        status: 'Cancelled',
        heading: 'Appointment Cancelled',
        intro: 'Your scheduled campus clinic appointment has been cancelled as requested.',
      }),
    });

    res.status(200).json({
      success: true,
      message: 'Appointment cancelled successfully',
      appointment,
    });
  } catch (error) {
    next(error);
  }
};

const rescheduleAppointment = async (req, res, next) => {
  try {
    const { appointmentDate, timeSlot } = req.body;

    if (!appointmentDate || !timeSlot) {
      res.status(400);
      throw new Error('New appointment date and time slot are required');
    }

    const appointment = await Appointment.findById(req.params.id).populate({
      path: 'doctor',
      select: 'title specialization roomNumber availableDays timeSlots unavailableDates clinic',
      populate: { path: 'user', select: 'name' },
    }).populate('doctor.clinic', 'businessHours');

    if (!appointment) {
      res.status(404);
      throw new Error('Appointment not found');
    }

    if (appointment.student.toString() !== req.user._id.toString()) {
      res.status(403);
      throw new Error('Not authorized to reschedule this appointment');
    }

    if (!['Pending', 'Approved'].includes(appointment.status)) {
      res.status(400);
      throw new Error(`Cannot reschedule a ${appointment.status} appointment`);
    }

    const slotError = validateSlot(appointment.doctor, appointmentDate, timeSlot);
    if (slotError) { res.status(400); throw new Error(slotError); }
    const closure = await ClinicClosure.findOne({ date: appointmentDate, $or: [{ clinic: null }, { clinic: appointment.doctor.clinic?._id || appointment.doctor.clinic || null }] });
    if (closure) { res.status(409); throw new Error(`The clinic is closed on this date: ${closure.reason}`); }
    if (appointment.doctor.clinic?.businessHours && !slotWithinClinicHours(timeSlot, appointmentDate, appointment.doctor.clinic.businessHours)) { res.status(400); throw new Error('The selected time is outside this clinic’s opening hours.'); }
    if (SERVICE_DURATIONS[appointment.appointmentType] > slotMinutes(timeSlot)) { res.status(400); throw new Error('This appointment type needs a longer time slot.'); }

    const releasedSlot = { doctor: appointment.doctor._id, appointmentDate: appointment.appointmentDate, timeSlot: appointment.timeSlot };
    const slotChanged = releasedSlot.appointmentDate !== appointmentDate || releasedSlot.timeSlot !== timeSlot;
    if (slotChanged) {
      const occupied = await Appointment.exists({ _id: { $ne: appointment._id }, doctor: appointment.doctor._id, appointmentDate, timeSlot, status: { $nin: ['Cancelled', 'NoShow'] } });
      if (occupied) { res.status(409); throw new Error('The chosen time slot is already booked. Please pick another.'); }
      if (appointment.doctor.roomNumber && !(await ClinicResource.exists({ kind: 'Room', name: appointment.doctor.roomNumber, isActive: true, clinic: appointment.doctor.clinic?._id || appointment.doctor.clinic || null }))) {
        const roomDoctors = await DoctorProfile.find({ _id: { $ne: appointment.doctor._id }, roomNumber: appointment.doctor.roomNumber, clinic: appointment.doctor.clinic?._id || appointment.doctor.clinic || null, isActive: true }).distinct('_id');
        if (roomDoctors.length && await Appointment.exists({ doctor: { $in: roomDoctors }, appointmentDate, timeSlot, status: { $nin: ['Cancelled', 'NoShow'] } })) { res.status(409); throw new Error('The assigned room is already in use for that time. Please pick another slot.'); }
      }
      try { await reserveResources(await ClinicResource.find({ _id: { $in: appointment.resourceIds || [] }, isActive: true }), appointmentDate, timeSlot, appointment._id); }
      catch (error) { await SlotReservation.deleteOne({ doctor: appointment.doctor._id, appointmentDate, timeSlot, appointment: appointment._id }); if (error.statusCode) res.status(error.statusCode); throw error; }
    try { await SlotReservation.create({ doctor: appointment.doctor._id, appointmentDate, timeSlot, appointment: appointment._id }); }
      catch (error) { if (error.code === 11000) { res.status(409); throw new Error('The chosen time slot is already booked. Please pick another.'); } throw error; }
    }
    appointment.appointmentDate = appointmentDate;
    appointment.timeSlot = timeSlot;
    appointment.status = 'Pending';
    appointment.reminderSent = false;
    appointment.reminderEmailSent = false;
    appointment.reminderInAppSent = false;
    try { await appointment.save(); }
    catch (error) {
      if (slotChanged) await SlotReservation.deleteOne({ doctor: appointment.doctor._id, appointmentDate, timeSlot, appointment: appointment._id });
      if (slotChanged) await ResourceReservation.deleteMany({ appointment: appointment._id, appointmentDate, timeSlot });
      throw error;
    }
    await writeAuditLog(req, { action: 'appointment.rescheduled', entityType: 'Appointment', entityId: appointment._id, summary: `Appointment moved to ${appointmentDate} ${timeSlot}` });
    if (slotChanged) await Promise.all([SlotReservation.deleteOne({ doctor: appointment.doctor._id, appointmentDate: releasedSlot.appointmentDate, timeSlot: releasedSlot.timeSlot, appointment: appointment._id }), ResourceReservation.deleteMany({ appointment: appointment._id, appointmentDate: releasedSlot.appointmentDate, timeSlot: releasedSlot.timeSlot })]);
    if (releasedSlot.appointmentDate !== appointmentDate || releasedSlot.timeSlot !== timeSlot) await notifyWaitlist(releasedSlot);

    const doctorUserId = appointment.doctor.user?._id;
    if (doctorUserId) await Notification.create({ user: doctorUserId, title: 'Appointment rescheduled', message: `${req.user.name} moved their appointment to ${appointmentDate} at ${timeSlot}.`, link: '/doctor/appointments?status=Pending' });
    await Notification.create({ user: req.user._id, title: 'Appointment rescheduled', message: `Your appointment was moved to ${appointmentDate} at ${timeSlot} and is awaiting doctor confirmation.`, link: '/student/history' });

    sendEmail({
      to: req.user.email,
      subject: `Appointment Rescheduled - ${appointmentDate} at ${timeSlot}`,
      html: buildAppointmentEmail({
        studentName: req.user.name,
        doctorTitle: appointment.doctor.title,
        doctorName: appointment.doctor.user.name,
        specialization: appointment.doctor.specialization,
        roomNumber: appointment.doctor.roomNumber,
        date: appointmentDate,
        timeSlot,
        status: 'Pending',
        heading: 'Appointment Rescheduled',
        intro: 'Your appointment has been moved to the new date and slot below and is pending doctor confirmation.',
      }),
    });

    res.status(200).json({
      success: true,
      message: 'Appointment rescheduled successfully',
      appointment,
    });
  } catch (error) {
    next(error);
  }
};

const getDoctorAppointments = async (req, res, next) => {
  try {
    const doctorProfile = await DoctorProfile.findOne({ user: req.user._id });
    if (!doctorProfile) {
      res.status(404);
      throw new Error('Doctor profile not found');
    }

    const appointments = await Appointment.find({ doctor: doctorProfile._id }).select('-accessibilityNeeds -preferredLanguage -medicalDisclosureConsent')
      .populate('student', 'name email studentId department phone bloodGroup')
      .populate('resourceIds', 'name kind')
      .sort({ appointmentDate: 1, timeSlot: 1 });

    res.status(200).json({
      success: true,
      appointments,
    });
  } catch (error) {
    next(error);
  }
};

const bookWalkIn = async (req, res, next) => {
  try {
    const { name, email = '', phone = '', reason, consent, triagePriority = 'Routine' } = req.body;
    if (consent !== true) { res.status(400); throw new Error('Record the patient consent before adding a walk-in visit.'); }
    if (!String(name || '').trim() || !String(reason || '').trim()) { res.status(400); throw new Error('Patient name and visit reason are required'); }
    if (!['Routine', 'Soon', 'Urgent'].includes(triagePriority)) { res.status(400); throw new Error('Choose a valid triage priority'); }
    const doctor = await DoctorProfile.findOne({ user: req.user._id, isActive: true });
    if (!doctor) { res.status(404); throw new Error('Active clinician profile not found'); }
    const appointment = await Appointment.create({ doctor: doctor._id, appointmentDate: getClinicDate(), timeSlot: 'Walk-in', reason: String(reason).trim().slice(0, 1000), appointmentType: 'Walk-in', durationMinutes: 30, triagePriority, isWalkIn: true, walkInPatient: { name: String(name).trim().slice(0, 120), email: String(email).trim().slice(0, 160), phone: String(phone).trim().slice(0, 40), consentRecordedAt: new Date() }, status: 'Approved' });
    await writeAuditLog(req, { action: 'appointment.walk_in_created', entityType: 'Appointment', entityId: appointment._id, summary: `Walk-in visit created (${triagePriority})` });
    res.status(201).json({ success: true, appointment });
  } catch (error) { next(error); }
};

const updateAppointmentStatusByDoctor = async (req, res, next) => {
  try {
    const { status, doctorNotes, followUpNotes, followUpDraft, followUpTitle, triagePriority, visitRecord, referral } = req.body;
    const shouldSendFollowUpInstructions = req.body.sendFollowUpInstructions === true;
    const validStatuses = ['Pending', 'Approved', 'Completed', 'Cancelled', 'NoShow'];

    if (!validStatuses.includes(status)) {
      res.status(400);
      throw new Error('Invalid status value');
    }

    const doctorProfile = await DoctorProfile.findOne({ user: req.user._id });
    const appointment = await Appointment.findById(req.params.id);

    if (!appointment) {
      res.status(404);
      throw new Error('Appointment not found');
    }

    if (!doctorProfile || appointment.doctor.toString() !== doctorProfile._id.toString()) {
      res.status(403);
      throw new Error('Not authorized to manage this appointment');
    }

    const allowedTransitions = {
      Pending: ['Approved', 'Cancelled'],
      Approved: ['Completed', 'Cancelled', 'NoShow'],
      Completed: [],
      Cancelled: [],
      NoShow: [],
    };
    if (status !== appointment.status && !allowedTransitions[appointment.status]?.includes(status)) {
      res.status(409);
      throw new Error(`Cannot change an appointment from ${appointment.status} to ${status}. Approve it before marking it complete.`);
    }

    if (shouldSendFollowUpInstructions) {
      const instructions = followUpNotes === undefined ? appointment.followUpNotes : followUpNotes;
      if (status !== 'Completed' || appointment.status !== 'Completed') {
        res.status(409);
        throw new Error('Follow-up instructions can only be sent for completed appointments.');
      }
      if (!appointment.student) {
        res.status(400);
        throw new Error('Follow-up instructions can only be sent to a registered student.');
      }
      if (typeof instructions !== 'string' || !instructions.trim()) {
        res.status(400);
        throw new Error('Add follow-up instructions before sending them.');
      }
      if (typeof followUpTitle !== 'string' || !followUpTitle.trim()) {
        res.status(400);
        throw new Error('Add a recipient or title before sending instructions.');
      }
    }
    if (followUpDraft !== undefined && status !== 'Completed') {
      res.status(400);
      throw new Error('Follow-up drafts can only be saved for completed appointments.');
    }

    const statusChanged = appointment.status !== status;
    appointment.status = status;
    if (doctorNotes !== undefined) {
      appointment.doctorNotes = doctorNotes;
    }
    if (followUpNotes !== undefined) appointment.followUpNotes = followUpNotes;
    if (followUpTitle !== undefined) appointment.followUpTitle = followUpTitle;
    if (followUpDraft !== undefined) appointment.followUpDraft = followUpDraft;
    if (shouldSendFollowUpInstructions) {
      appointment.followUpInstructionHistory.push({
        title: typeof followUpTitle === 'string' && followUpTitle.trim() ? followUpTitle.trim() : 'Follow-up instructions',
        message: followUpNotes.trim(),
        sentAt: new Date(),
      });
      appointment.followUpDraft = '';
    }
    if (triagePriority !== undefined) {
      if (!['Routine', 'Soon', 'Urgent'].includes(triagePriority)) { res.status(400); throw new Error('Choose Routine, Soon, or Urgent triage priority'); }
      appointment.triagePriority = triagePriority;
    }
    if (visitRecord && typeof visitRecord === 'object') {
      for (const field of ['bloodPressure', 'pulse', 'temperature', 'assessment', 'treatment', 'prescription']) {
        if (visitRecord[field] !== undefined) appointment.visitRecord[field] = String(visitRecord[field]).trim().slice(0, 2000);
      }
    }
    if (referral && typeof referral === 'object') {
      if (referral.status && !['Not referred', 'Recommended', 'Scheduled', 'Completed'].includes(referral.status)) { res.status(400); throw new Error('Choose a valid referral status'); }
      for (const field of ['destination', 'reason', 'status', 'followUpDate']) if (referral[field] !== undefined) appointment.referral[field] = String(referral[field]).trim().slice(0, 500);
    }
    if (status === 'Cancelled' || status === 'NoShow') await notifyWaitlist({ doctor: appointment.doctor, appointmentDate: appointment.appointmentDate, timeSlot: appointment.timeSlot });
    if (status === 'Completed' || status === 'Cancelled' || status === 'NoShow') await Promise.all([SlotReservation.deleteOne({ appointment: appointment._id }), ResourceReservation.deleteMany({ appointment: appointment._id })]);

    await appointment.save();
    if (statusChanged) await writeAuditLog(req, { action: `appointment.${status.toLowerCase()}`, entityType: 'Appointment', entityId: appointment._id, summary: `Doctor changed appointment status to ${status}` });

    const fullAppointment = await Appointment.findById(appointment._id)
      .populate('student', 'name email')
      .populate({
        path: 'doctor',
        select: 'title specialization roomNumber',
        populate: { path: 'user', select: 'name' },
      });

    if (shouldSendFollowUpInstructions && !fullAppointment?.student?._id) {
      res.status(409);
      throw new Error('The student account for this appointment could not be found.');
    }

    if (statusChanged && fullAppointment?.student?._id) await Notification.create({ user: fullAppointment.student._id, title: `Appointment ${status.toLowerCase()}`, message: `${fullAppointment.doctor.title} ${fullAppointment.doctor.user.name} ${status.toLowerCase()} your appointment on ${fullAppointment.appointmentDate} at ${fullAppointment.timeSlot}.`, link: '/student/history' });
    if (statusChanged && fullAppointment?.student?.email) {
      await sendEmail({
        to: fullAppointment.student.email,
        subject: `Appointment ${status} - ${fullAppointment.appointmentDate}`,
        html: buildAppointmentEmail({
          studentName: fullAppointment.student.name,
          doctorTitle: fullAppointment.doctor.title,
          doctorName: fullAppointment.doctor.user.name,
          specialization: fullAppointment.doctor.specialization,
          roomNumber: fullAppointment.doctor.roomNumber,
          date: fullAppointment.appointmentDate,
          timeSlot: fullAppointment.timeSlot,
          status,
          heading: `Appointment ${status}`,
          intro: `Your clinic appointment status has been updated to <strong>${status}</strong>.${
            doctorNotes ? `<br/><strong>Doctor Notes:</strong> ${doctorNotes}` : ''
          }`,
        }),
      });
    }
    if (shouldSendFollowUpInstructions && fullAppointment?.student?._id) {
      await Notification.create({
        user: fullAppointment.student._id,
        title: 'Follow-up instructions from your clinician',
        message: `${fullAppointment.doctor.title} ${fullAppointment.doctor.user.name} shared follow-up instructions for your completed appointment on ${fullAppointment.appointmentDate}. Sign in to view them.`,
        link: '/student/history',
      });
      await writeAuditLog(req, { action: 'appointment.follow_up_instructions_sent', entityType: 'Appointment', entityId: appointment._id, summary: 'Doctor sent follow-up instructions to student' });
    }
    if (req.body.doctorNotes !== undefined || req.body.followUpNotes !== undefined || req.body.followUpDraft !== undefined || req.body.visitRecord !== undefined || req.body.referral !== undefined || req.body.triagePriority !== undefined) {
      await writeAuditLog(req, { action: 'appointment.clinical_record_updated', entityType: 'Appointment', entityId: appointment._id, summary: 'Doctor updated visit record or triage details' });
    }

    res.status(200).json({
      success: true,
      message: shouldSendFollowUpInstructions ? 'Follow-up instructions sent to the student' : `Appointment marked as ${status}`,
      appointment,
    });
  } catch (error) {
    next(error);
  }
};

const submitFeedback = async (req, res, next) => {
  try {
    const { rating, answers = {} } = req.body;
    const choices = {
      listened: ['Yes, completely', 'Mostly', 'No'],
      nextSteps: ['Very clearly', 'Somewhat', 'Not clearly'],
      waitTime: ['Short', 'Reasonable', 'Long'],
      respect: ['Always', 'Mostly', 'No'],
    };
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) { res.status(400); throw new Error('Choose a rating from 1 to 5'); }
    if (Object.entries(choices).some(([key, allowed]) => !allowed.includes(answers[key]))) {
      res.status(400); throw new Error('Please answer each feedback question');
    }
    const feedbackComment = [
      `Doctor listened: ${answers.listened}`,
      `Next steps explained: ${answers.nextSteps}`,
      `Wait time: ${answers.waitTime}`,
      `Treated with respect: ${answers.respect}`,
    ].join(' · ');
    const appointment = await Appointment.findOneAndUpdate(
      { _id: req.params.id, student: req.user._id, status: 'Completed', feedbackRating: null },
      {
        $set: {
          feedbackRating: rating,
          feedbackComment,
          feedbackAnswers: answers,
          feedbackEmailSent: false,
        },
      },
      { new: true, runValidators: true }
    ).populate({ path: 'doctor', populate: { path: 'user', select: 'name email' } }).populate('student', 'name email');
    if (!appointment) {
      const alreadySubmitted = await Appointment.exists({
        _id: req.params.id,
        student: req.user._id,
        status: 'Completed',
        feedbackRating: { $ne: null },
      });
      if (alreadySubmitted) {
        res.status(409);
        throw new Error('Feedback has already been submitted for this appointment');
      }
      res.status(404);
      throw new Error('Completed appointment not found');
    }
    const escapeHtml = (value) => String(value || '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
    const doctor = appointment.doctor?.user;
    const studentName = appointment.student?.name || 'A student';
    const questions = [
      ['Did the doctor listen to your concern?', answers.listened],
      ['Were next steps explained clearly?', answers.nextSteps],
      ['How was your wait time?', answers.waitTime],
      ['Were you treated with respect?', answers.respect],
    ];
    const emailNotificationQueued = Boolean(doctor?.email && emailConfigured());
    res.json({ success: true, appointment, emailNotificationQueued, emailConfigured: emailConfigured(), doctorEmailAvailable: Boolean(doctor?.email) });
    if (emailNotificationQueued) {
      sendEmail({
        to: doctor.email,
        subject: 'Patient feedback received for a completed visit',
        html: `<h2>Visit feedback received</h2><p>${escapeHtml(studentName)} shared feedback for the completed appointment on ${escapeHtml(appointment.appointmentDate)} at ${escapeHtml(appointment.timeSlot)}.</p><p>Overall rating: ${rating} / 5 stars</p><ul>${questions.map(([question, answer]) => `<li><strong>${escapeHtml(question)}</strong> ${escapeHtml(answer)}</li>`).join('')}</ul>`,
      }).then(async (sent) => {
        if (sent) await Appointment.updateOne({ _id: appointment._id }, { $set: { feedbackEmailSent: true } });
      }).catch((error) => console.error('Feedback email notification failed:', error.message));
    }
  } catch (error) { next(error); }
};

module.exports = {
  getBookedSlots,
  getBookableResources,
  bookAppointment,
  getMyAppointments,
  cancelAppointment,
  rescheduleAppointment,
  getDoctorAppointments,
  bookWalkIn,
  updateAppointmentStatusByDoctor,
  joinWaitlist,
  getMyWaitlist,
  leaveWaitlist,
  checkInAppointment,
  getAppointmentQueue,
  submitFeedback,
};
