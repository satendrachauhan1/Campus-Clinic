const User = require('../models/User');
const DoctorProfile = require('../models/DoctorProfile');
const Appointment = require('../models/Appointment');
const normalizeTimeSlots = require('../utils/normalizeTimeSlots');
const { normalizeWeeklySchedule } = require('../utils/doctorSchedule');
const Clinic = require('../models/Clinic');
const AuditLog = require('../models/AuditLog');
const writeAuditLog = require('../utils/writeAuditLog');
const staffTitles = require('../utils/staffTitles');
const { getClinicDate } = require('../utils/clinicTime');
const { getPagination, paginationMeta } = require('../utils/pagination');
const SlotReservation = require('../models/SlotReservation');
const ResourceReservation = require('../models/ResourceReservation');
const Waitlist = require('../models/Waitlist');
const Notification = require('../models/Notification');

const ATRIA_CLINIC = {
  name: 'Atria Institute of Technology Campus Clinic',
  location: 'Anand Nagar, Hebbal, Bengaluru',
  address: 'Atria Institute of Technology, Anand Nagar, Hebbal, Bengaluru, Karnataka 560024',
};

const getAtriaClinic = async () => {
  let clinic = await Clinic.findOne({ name: /^Atria Institute of Technology/i });
  if (!clinic) clinic = await Clinic.create(ATRIA_CLINIC);
  return clinic;
};

const getClinics = async (req, res, next) => { try { const atriaClinic = await getAtriaClinic(); await Clinic.updateMany({ _id: { $ne: atriaClinic._id } }, { isActive: false }); res.json({ success: true, clinics: [atriaClinic] }); } catch (error) { next(error); } };

const updateClinic = async (req, res, next) => {
  try {
    const clinic = await Clinic.findById(req.params.id);
    if (!clinic) { res.status(404); throw new Error('Clinic not found'); }
    clinic.name = ATRIA_CLINIC.name;
    for (const field of ['location', 'address', 'phone', 'whatsapp', 'email', 'hours']) {
      if (req.body[field] !== undefined) clinic[field] = String(req.body[field]).trim();
    }
    if (req.body.businessHours !== undefined) {
      if (!req.body.businessHours || typeof req.body.businessHours !== 'object' || Array.isArray(req.body.businessHours)) { res.status(400); throw new Error('Opening hours must be a weekly schedule'); }
      const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
      for (const day of days) {
        const schedule = req.body.businessHours[day];
        if (!schedule || schedule.closed) continue;
        if (!/^\d{2}:\d{2}$/.test(schedule.open || '') || !/^\d{2}:\d{2}$/.test(schedule.close || '') || schedule.open >= schedule.close) { res.status(400); throw new Error(`Set valid opening and closing times for ${day}`); }
      }
      clinic.businessHours = req.body.businessHours;
    }
    if (!clinic.name) { res.status(400); throw new Error('Clinic name is required'); }
    await clinic.save();
    await writeAuditLog(req, { action: 'clinic.updated', entityType: 'Clinic', entityId: clinic._id, summary: `Clinic contact details updated: ${clinic.name}` });
    res.set('Cache-Control', 'no-store').json({ success: true, clinic });
  } catch (error) { next(error); }
};

const getAdminStats = async (req, res, next) => {
  try {
    const appointmentFilter = {};
    if (req.query.from || req.query.to) appointmentFilter.appointmentDate = { ...(req.query.from ? { $gte: req.query.from } : {}), ...(req.query.to ? { $lte: req.query.to } : {}) };
    const clinicDoctorIds = req.query.clinicId ? (await DoctorProfile.find({ clinic: req.query.clinicId }).distinct('_id')) : null;
    if (clinicDoctorIds) appointmentFilter.doctor = { $in: clinicDoctorIds };
    const [
      totalStudents,
      totalDoctors,
      activeDoctors,
      totalAppointments,
      pendingAppointments,
      approvedAppointments,
      completedAppointments,
      cancelledAppointments,
      noShowAppointments,
      monthlyAppointments,
      busiestSlots,
      bySpecialty,
      byDepartment,
      feedbackSummary,
    ] = await Promise.all([
      User.countDocuments({ role: 'student', isActive: { $ne: false } }),
      DoctorProfile.countDocuments(clinicDoctorIds ? { _id: { $in: clinicDoctorIds } } : {}),
      DoctorProfile.countDocuments({ ...(clinicDoctorIds ? { _id: { $in: clinicDoctorIds } } : {}), isActive: true }),
      Appointment.countDocuments(appointmentFilter),
      Appointment.countDocuments({ ...appointmentFilter, status: 'Pending' }),
      Appointment.countDocuments({ ...appointmentFilter, status: 'Approved' }),
      Appointment.countDocuments({ ...appointmentFilter, status: 'Completed' }),
      Appointment.countDocuments({ ...appointmentFilter, status: 'Cancelled' }),
      Appointment.countDocuments({ ...appointmentFilter, status: 'NoShow' }),
      Appointment.aggregate([{ $match: appointmentFilter }, { $group: { _id: { $substr: ['$appointmentDate', 0, 7] }, total: { $sum: 1 } } }, { $sort: { _id: -1 } }, { $limit: 12 }, { $sort: { _id: 1 } }]),
      Appointment.aggregate([{ $match: { ...appointmentFilter, status: { $nin: ['Cancelled', 'NoShow'] } } }, { $group: { _id: { date: '$appointmentDate', slot: '$timeSlot' }, total: { $sum: 1 } } }, { $sort: { total: -1 } }, { $limit: 5 }]),
      Appointment.aggregate([{ $match: appointmentFilter }, { $lookup: { from: 'doctorprofiles', localField: 'doctor', foreignField: '_id', as: 'doctor' } }, { $unwind: '$doctor' }, { $group: { _id: '$doctor.specialization', total: { $sum: 1 } } }, { $sort: { total: -1 } }, { $limit: 8 }]),
      Appointment.aggregate([{ $match: appointmentFilter }, { $lookup: { from: 'users', localField: 'student', foreignField: '_id', as: 'student' } }, { $unwind: '$student' }, { $group: { _id: { $ifNull: ['$student.department', 'Unspecified'] }, total: { $sum: 1 } } }, { $sort: { total: -1 } }, { $limit: 8 }]),
      Appointment.aggregate([{ $match: { ...appointmentFilter, feedbackRating: { $ne: null } } }, { $group: { _id: null, average: { $avg: '$feedbackRating' }, total: { $sum: 1 } } }]),
    ]);

    res.status(200).json({
      success: true,
      stats: {
        totalStudents,
        totalDoctors,
        activeDoctors,
        totalAppointments,
        pendingAppointments,
        approvedAppointments,
        completedAppointments,
        cancelledAppointments,
        noShowAppointments,
        monthlyAppointments,
        busiestSlots,
        bySpecialty,
        byDepartment,
        feedbackSummary: feedbackSummary[0] || { average: null, total: 0 },
      },
    });
  } catch (error) {
    next(error);
  }
};

const getAdminDashboardActivity = async (req, res, next) => {
  try {
    const clinicDate = getClinicDate();
    const [doctors, bookingCounts, appointments] = await Promise.all([
      DoctorProfile.find({ isActive: true })
        .select('user specialization roomNumber clinic')
        .populate('user', 'name')
        .populate('clinic', 'name')
        .sort({ createdAt: 1 })
        .lean(),
      Appointment.aggregate([
        { $match: { status: { $in: ['Pending', 'Approved'] } } },
        { $group: { _id: '$doctor', count: { $sum: 1 } } },
      ]),
      Appointment.find({ appointmentDate: clinicDate })
        .populate('student', 'name studentId')
        .populate({
          path: 'doctor',
          select: 'title specialization roomNumber',
          populate: { path: 'user', select: 'name' },
        })
        .sort({ updatedAt: -1, createdAt: -1 })
        .limit(5)
        .lean(),
    ]);

    const bookingsByDoctor = new Map(bookingCounts.map((item) => [item._id.toString(), item.count]));
    const workload = doctors.map((doctor) => ({
      ...doctor,
      activeBookingCount: bookingsByDoctor.get(doctor._id.toString()) || 0,
    }));

    res.set('Cache-Control', 'no-store').json({
      success: true,
      clinicDate,
      doctors: workload,
      activity: appointments,
    });
  } catch (error) { next(error); }
};

const createDoctor = async (req, res, next) => {
  try {
    const {
      name, email, password, specialization, qualification, roomNumber,
      licenseNumber, experienceYears, bio, languages, consultationType,
      appointmentDurationMinutes, maxAppointmentsPerSlot, phone,
      isPubliclyVisible, credentialsVerifiedAt, joinedAt,
    } = req.body;
    const title = req.body.title || 'Dr.';

    if (!name || !email || !password || !specialization) {
      res.status(400);
      throw new Error('Name, email, password, and specialization are required');
    }
    if (!staffTitles.includes(title)) {
      res.status(400);
      throw new Error('Choose a valid staff title');
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      res.status(400);
      throw new Error('A user with this email already exists');
    }

    const doctorUser = await User.create({
      name,
      email,
      password,
      role: 'doctor',
    });

    const atriaClinic = await getAtriaClinic();
    let doctorProfile;
    try {
      doctorProfile = await DoctorProfile.create({
        user: doctorUser._id,
        title,
        specialization,
        qualification: qualification || 'MBBS',
        roomNumber: roomNumber || 'Room 101',
        clinic: atriaClinic._id,
        licenseNumber: licenseNumber || '',
        experienceYears: experienceYears ?? 0,
        bio: bio || '',
        languages: Array.isArray(languages) ? languages : [],
        consultationType: consultationType || 'In-person',
        appointmentDurationMinutes: appointmentDurationMinutes ?? 60,
        maxAppointmentsPerSlot: maxAppointmentsPerSlot ?? 1,
        phone: phone || '',
        isPubliclyVisible: isPubliclyVisible !== false,
        credentialsVerifiedAt: credentialsVerifiedAt || null,
        joinedAt: joinedAt || undefined,
      });
    } catch (profileError) {
      await User.findByIdAndDelete(doctorUser._id);
      throw profileError;
    }

    const populatedProfile = await DoctorProfile.findById(doctorProfile._id).populate(
      'user',
      'name email'
    );
    await writeAuditLog(req, { action: 'doctor.created', entityType: 'DoctorProfile', entityId: doctorProfile._id, summary: `Doctor account created: ${doctorUser.name}` });

    res.status(201).json({
      success: true,
      message: 'Doctor account created successfully',
      doctor: populatedProfile,
    });
  } catch (error) {
    next(error);
  }
};

const getAllDoctorsAdmin = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const total = await DoctorProfile.countDocuments();
    const doctors = await DoctorProfile.find()
      .populate('user', 'name email')
      .populate('clinic', 'name location')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    for (const doctor of doctors) {
      const normalized = normalizeTimeSlots(doctor.timeSlots);
      if (JSON.stringify(normalized) !== JSON.stringify(doctor.timeSlots)) {
        doctor.timeSlots = normalized;
        await doctor.save();
      }
    }

    res.status(200).json({
      success: true,
      doctors,
      pagination: paginationMeta(total, page, limit),
    });
  } catch (error) {
    next(error);
  }
};

const toggleDoctorStatus = async (req, res, next) => {
  try {
    const doctor = await DoctorProfile.findById(req.params.id);
    if (!doctor) {
      res.status(404);
      throw new Error('Doctor profile not found');
    }

    doctor.isActive = !doctor.isActive;
    await doctor.save();
    await writeAuditLog(req, { action: 'doctor.status_changed', entityType: 'DoctorProfile', entityId: doctor._id, summary: `Doctor ${doctor.isActive ? 'activated' : 'deactivated'}` });

    res.status(200).json({
      success: true,
      message: `Doctor ${doctor.isActive ? 'activated' : 'deactivated'}`,
      doctor,
    });
  } catch (error) {
    next(error);
  }
};

const updateDoctor = async (req, res, next) => {
  try {
    const doctor = await DoctorProfile.findById(req.params.id).populate('user', 'name email');
    if (!doctor) { res.status(404); throw new Error('Doctor profile not found'); }
    const {
      name, email, specialization, qualification, roomNumber, availableDays,
      timeSlots, unavailableDates, licenseNumber, experienceYears, bio,
      languages, consultationType, appointmentDurationMinutes,
      maxAppointmentsPerSlot, phone, isPubliclyVisible,
      credentialsVerifiedAt, joinedAt,
    } = req.body;
    if (req.body.title !== undefined && !staffTitles.includes(req.body.title)) {
      res.status(400);
      throw new Error('Choose a valid staff title');
    }
    if (req.body.title !== undefined) doctor.title = req.body.title;
    if (email && email.toLowerCase() !== doctor.user.email) {
      const duplicate = await User.findOne({ email: email.toLowerCase(), _id: { $ne: doctor.user._id } });
      if (duplicate) { res.status(409); throw new Error('That email is already in use'); }
      doctor.user.email = email;
    }
    if (name !== undefined) doctor.user.name = name;
    if (specialization !== undefined) doctor.specialization = specialization;
    if (qualification !== undefined) doctor.qualification = qualification;
    if (roomNumber !== undefined) doctor.roomNumber = roomNumber;
    if (availableDays !== undefined) doctor.availableDays = availableDays;
    if (timeSlots !== undefined) doctor.timeSlots = normalizeTimeSlots(timeSlots);
    if (availableDays !== undefined || timeSlots !== undefined) {
      doctor.weeklySchedule = normalizeWeeklySchedule([], doctor.availableDays, doctor.timeSlots);
    }
    if (unavailableDates !== undefined) doctor.unavailableDates = unavailableDates;
    if (licenseNumber !== undefined) doctor.licenseNumber = licenseNumber;
    if (experienceYears !== undefined) doctor.experienceYears = experienceYears;
    if (bio !== undefined) doctor.bio = bio;
    if (languages !== undefined) doctor.languages = Array.isArray(languages) ? languages : [];
    if (consultationType !== undefined) doctor.consultationType = consultationType;
    if (appointmentDurationMinutes !== undefined) doctor.appointmentDurationMinutes = appointmentDurationMinutes;
    if (maxAppointmentsPerSlot !== undefined) doctor.maxAppointmentsPerSlot = maxAppointmentsPerSlot;
    if (phone !== undefined) doctor.phone = phone;
    if (isPubliclyVisible !== undefined) doctor.isPubliclyVisible = isPubliclyVisible;
    if (credentialsVerifiedAt !== undefined) doctor.credentialsVerifiedAt = credentialsVerifiedAt || null;
    if (joinedAt !== undefined) doctor.joinedAt = joinedAt || null;
    const atriaClinic = await getAtriaClinic();
    doctor.clinic = atriaClinic._id;
    await doctor.user.save();
    await doctor.save();
    await writeAuditLog(req, { action: 'doctor.updated', entityType: 'DoctorProfile', entityId: doctor._id, summary: `Doctor profile updated: ${doctor.user.name}` });
    const updatedDoctor = await DoctorProfile.findById(doctor._id).populate('user', 'name email').populate('clinic', 'name location');
    res.set('Cache-Control', 'no-store');
    res.status(200).json({ success: true, message: 'Doctor details updated', doctor: updatedDoctor });
  } catch (error) { next(error); }
};

const deleteDoctor = async (req, res, next) => {
  try {
    const doctor = await DoctorProfile.findById(req.params.id);
    if (!doctor) { res.status(404); throw new Error('Doctor profile not found'); }
    const hasAppointments = await Appointment.exists({ doctor: doctor._id });
    if (hasAppointments) {
      res.status(409);
      throw new Error('This doctor has appointment history and cannot be permanently deleted. Deactivate the account instead.');
    }
    await Promise.all([DoctorProfile.findByIdAndDelete(doctor._id), User.findByIdAndDelete(doctor.user)]);
    await writeAuditLog(req, { action: 'doctor.deleted', entityType: 'DoctorProfile', entityId: doctor._id, summary: 'Doctor account permanently deleted' });
    res.status(200).json({ success: true, message: 'Doctor account permanently deleted' });
  } catch (error) { next(error); }
};

const getAllAppointmentsAdmin = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.from || req.query.to) filter.appointmentDate = { ...(req.query.from ? { $gte: req.query.from } : {}), ...(req.query.to ? { $lte: req.query.to } : {}) };
    if (req.query.clinicId) filter.doctor = { $in: await DoctorProfile.find({ clinic: req.query.clinicId }).distinct('_id') };
    const { page, limit, skip } = getPagination(req.query);
    const total = await Appointment.countDocuments(filter);
    const appointments = await Appointment.find(filter).select('-reason -doctorNotes -followUpNotes -visitRecord -referral -accessibilityNeeds -preferredLanguage -medicalDisclosureConsent -walkInPatient')
      .populate('student', 'name studentId department')
      .populate({
        path: 'doctor',
        select: 'title specialization roomNumber clinic',
        populate: [{ path: 'user', select: 'name email' }, { path: 'clinic', select: 'name location' }],
      })
      .sort({ appointmentDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit);

    res.status(200).json({
      success: true,
      appointments,
      pagination: paginationMeta(total, page, limit),
    });
  } catch (error) {
    next(error);
  }
};

const exportAppointmentsAdmin = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.from || req.query.to) filter.appointmentDate = { ...(req.query.from ? { $gte: req.query.from } : {}), ...(req.query.to ? { $lte: req.query.to } : {}) };
    const appointments = await Appointment.find(filter).select('appointmentDate timeSlot appointmentType durationMinutes status triagePriority retentionUntil isWalkIn walkInPatient')
      .populate('student', 'name studentId department')
      .populate({ path: 'doctor', select: 'title specialization', populate: { path: 'user', select: 'name' } })
      .sort({ appointmentDate: 1, timeSlot: 1 }).lean();
    await writeAuditLog(req, { action: 'appointments.exported', entityType: 'Appointment', summary: `Admin exported ${appointments.length} appointment rows` });
    const fields = ['date', 'time', 'appointmentType', 'durationMinutes', 'status', 'triagePriority', 'studentName', 'studentId', 'department', 'walkIn', 'walkInPatient', 'clinician', 'specialty', 'retentionUntil'];
    const quote = (value) => { const text = String(value ?? ''); const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text; return `"${safe.replace(/"/g, '""')}"`; };
    const rows = appointments.map((item) => [item.appointmentDate, item.timeSlot, item.appointmentType, item.durationMinutes, item.status, item.triagePriority, item.student?.name, item.student?.studentId, item.student?.department, item.isWalkIn ? 'Yes' : 'No', item.walkInPatient?.name, item.doctor?.user?.name, item.doctor?.specialization, item.retentionUntil?.toISOString()]);
    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set('Content-Disposition', 'attachment; filename="clinic-appointments-export.csv"');
    res.send([fields, ...rows].map((row) => row.map(quote).join(',')).join('\r\n'));
  } catch (error) { next(error); }
};

const updateAppointmentStatusAdmin = async (req, res, next) => {
  try {
    const { status } = req.body;
    const validStatuses = ['Pending', 'Approved', 'Completed', 'Cancelled', 'NoShow'];

    if (!validStatuses.includes(status)) {
      res.status(400);
      throw new Error('Invalid status');
    }

    const appointment = await Appointment.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );

    if (!appointment) {
      res.status(404);
      throw new Error('Appointment not found');
    }

    if (['Completed', 'Cancelled', 'NoShow'].includes(status)) await Promise.all([SlotReservation.deleteOne({ appointment: appointment._id }), ResourceReservation.deleteMany({ appointment: appointment._id })]);

    res.status(200).json({
      success: true,
      message: `Appointment status updated to ${status}`,
      appointment,
    });
  } catch (error) {
    next(error);
  }
};

const getAuditLogs = async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
    const filter = {};
    if (req.query.action) filter.action = req.query.action;
    if ((req.query.from && !/^\d{4}-\d{2}-\d{2}$/.test(req.query.from)) || (req.query.to && !/^\d{4}-\d{2}-\d{2}$/.test(req.query.to))) { res.status(400); throw new Error('Use YYYY-MM-DD dates for the audit filter'); }
    if (req.query.from || req.query.to) filter.createdAt = { ...(req.query.from ? { $gte: new Date(`${req.query.from}T00:00:00.000Z`) } : {}), ...(req.query.to ? { $lte: new Date(`${req.query.to}T23:59:59.999Z`) } : {}) };
    const [logs, total] = await Promise.all([AuditLog.find(filter).populate('actor', 'name role').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), AuditLog.countDocuments(filter)]);
    res.set('Cache-Control', 'no-store').json({ success: true, logs, page, pages: Math.ceil(total / limit), total });
  } catch (error) { next(error); }
};

const getManagedAccounts = async (req, res, next) => {
  try {
    const users = (await User.find({ _id: { $ne: req.user._id } }).select('name email role isActive approvalRequired createdAt').sort({ role: 1, name: 1 }).lean()).map((user) => ({ ...user, isActive: user.isActive !== false }));
    res.set('Cache-Control', 'no-store').json({ success: true, users });
  } catch (error) { next(error); }
};

const setManagedAccountStatus = async (req, res, next) => {
  try {
    const { isActive } = req.body;
    if (typeof isActive !== 'boolean') { res.status(400); throw new Error('isActive must be true or false'); }
    const user = await User.findById(req.params.id);
    if (!user) { res.status(404); throw new Error('Account not found'); }
    if (user._id.equals(req.user._id)) { res.status(400); throw new Error('You cannot deactivate your own account'); }
    if (user.role === 'admin' && !isActive && await User.countDocuments({ role: 'admin', isActive: true }) <= 1) { res.status(409); throw new Error('At least one active administrator must remain'); }
    user.isActive = isActive;
    if (isActive) user.approvalRequired = false;
    await user.save();
    if (user.role === 'doctor') await DoctorProfile.updateOne({ user: user._id }, { isActive });
    await writeAuditLog(req, { action: `account.${isActive ? 'activated' : 'deactivated'}`, entityType: 'User', entityId: user._id, summary: `${user.role} account ${isActive ? 'activated' : 'deactivated'}: ${user.email}` });
    res.json({ success: true, user: { _id: user._id, name: user.name, email: user.email, role: user.role, isActive: user.isActive } });
  } catch (error) { next(error); }
};

const deleteManagedAccount = async (req, res, next) => {
  try {
    if (req.body.confirmation !== 'DELETE') { res.status(400); throw new Error('Type DELETE to confirm permanent account deletion'); }
    const user = await User.findById(req.params.id);
    if (!user) { res.status(404); throw new Error('Account not found'); }
    if (user._id.equals(req.user._id)) { res.status(400); throw new Error('You cannot delete your own account'); }
    if (user.role === 'admin' && user.isActive && await User.countDocuments({ role: 'admin', isActive: true }) <= 1) {
      res.status(409); throw new Error('The last active administrator account cannot be deleted');
    }

    const doctorProfile = user.role === 'doctor' ? await DoctorProfile.findOne({ user: user._id }).select('_id') : null;
    const appointmentHistory = user.role === 'doctor' && doctorProfile
      ? await Appointment.exists({ doctor: doctorProfile._id })
      : user.role === 'student'
        ? await Appointment.exists({ student: user._id })
        : null;
    if (appointmentHistory) {
      res.status(409); throw new Error('This account has appointment history and cannot be permanently deleted. Disable access instead to preserve clinic records.');
    }

    await writeAuditLog(req, { action: 'account.deleted', entityType: 'User', entityId: user._id, summary: `${user.role} account permanently deleted: ${user.email}` });
    const cleanup = [
      Notification.deleteMany({ user: user._id }),
      Waitlist.deleteMany(user.role === 'doctor' && doctorProfile ? { doctor: doctorProfile._id } : { student: user._id }),
      User.findByIdAndDelete(user._id),
    ];
    if (doctorProfile) {
      cleanup.push(DoctorProfile.findByIdAndDelete(doctorProfile._id));
      cleanup.push(SlotReservation.deleteMany({ doctor: doctorProfile._id }));
    }
    await Promise.all(cleanup);
    res.json({ success: true, message: 'Account permanently deleted', deletedUserId: user._id });
  } catch (error) { next(error); }
};

const createManagedAdmin = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!name?.trim() || !normalizedEmail || !password || password.length < 8) { res.status(400); throw new Error('Name, email, and a password of at least 8 characters are required'); }
    if (await User.exists({ email: normalizedEmail })) { res.status(409); throw new Error('An account with this email already exists'); }
    const user = await User.create({ name: name.trim(), email: normalizedEmail, password, role: 'admin' });
    await writeAuditLog(req, { action: 'admin.created', entityType: 'User', entityId: user._id, summary: `Administrator account created: ${user.email}` });
    res.status(201).json({ success: true, user: { _id: user._id, name: user.name, email: user.email, role: user.role, isActive: user.isActive } });
  } catch (error) { next(error); }
};

module.exports = {
  getAdminStats,
  getAdminDashboardActivity,
  getClinics,
  updateClinic,
  createDoctor,
  getAllDoctorsAdmin,
  toggleDoctorStatus,
  updateDoctor,
  deleteDoctor,
  getAllAppointmentsAdmin,
  exportAppointmentsAdmin,
  updateAppointmentStatusAdmin,
  getAuditLogs,
  getManagedAccounts,
  setManagedAccountStatus,
  deleteManagedAccount,
  createManagedAdmin,
};
