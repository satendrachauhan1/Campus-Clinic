const cron = require('node-cron');
const Appointment = require('../models/Appointment');
const Notification = require('../models/Notification');
const { sendEmail, buildAppointmentEmail } = require('../utils/sendEmail');

const parseSlotDateTime = (dateStr, slotStr) => {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [timePart, meridiem] = slotStr.split(' ');
  let [hours, minutes] = timePart.split(':').map(Number);

  if (meridiem === 'PM' && hours !== 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;

  return new Date(year, month - 1, day, hours, minutes, 0);
};

const startReminderJob = () => {
  cron.schedule('* * * * *', async () => {
    try {
      const now = new Date();
      const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
        now.getDate()
      ).padStart(2, '0')}`;

      const upcomingAppointments = await Appointment.find({
        appointmentDate: todayStr,
        status: 'Approved',
        reminderSent: false,
      })
        .populate('student', 'name email remindersEmail remindersInApp')
        .populate({
          path: 'doctor',
          select: 'title specialization roomNumber',
          populate: { path: 'user', select: 'name' },
        });

      for (const apt of upcomingAppointments) {
        const slotTime = parseSlotDateTime(apt.appointmentDate, apt.timeSlot);
        const diffMinutes = (slotTime - now) / (1000 * 60);

        if (diffMinutes > 0 && diffMinutes <= 60) {
          const emailEnabled = apt.student.remindersEmail !== false;
          const inAppEnabled = apt.student.remindersInApp !== false;
          if (emailEnabled && !apt.reminderEmailSent) {
            apt.reminderEmailSent = await sendEmail({
            to: apt.student.email,
            subject: `Reminder: Clinic Appointment in ${Math.round(diffMinutes)} mins (${apt.timeSlot})`,
            html: buildAppointmentEmail({
              studentName: apt.student.name,
              doctorTitle: apt.doctor.title,
              doctorName: apt.doctor.user.name,
              specialization: apt.doctor.specialization,
              roomNumber: apt.doctor.roomNumber,
              date: apt.appointmentDate,
              timeSlot: apt.timeSlot,
              status: apt.status,
              heading: 'Upcoming Clinic Appointment Reminder',
              intro: `This is a friendly reminder that your campus clinic appointment starts in approximately <strong>${Math.round(
                diffMinutes
              )} minutes</strong>.`,
            }),
            });
          }
          if (inAppEnabled && !apt.reminderInAppSent) {
            await Notification.create({ user: apt.student._id, title: 'Appointment reminder', message: `Your visit with ${apt.doctor.title} ${apt.doctor.user.name} starts in about ${Math.round(diffMinutes)} minutes (${apt.timeSlot}).`, link: '/student/history' });
            apt.reminderInAppSent = true;
          }
          apt.reminderSent = (!emailEnabled || apt.reminderEmailSent) && (!inAppEnabled || apt.reminderInAppSent);
          await apt.save();
        }
      }
    } catch (error) {
      console.error('Reminder Cron Error:', error.message);
    }
  });

  console.log('Automated Appointment Reminder Cron Job initialized (checks every 1 min).');
};

module.exports = startReminderJob;
