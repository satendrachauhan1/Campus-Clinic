const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Notification = require('../models/Notification');
const crypto = require('crypto');
const { sendEmail } = require('../utils/sendEmail');
const writeAuditLog = require('../utils/writeAuditLog');

const generateToken = (user) => {
  return jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '12h' }
  );
};

const registerStudent = async (req, res, next) => {
  try {
    const { name, email, password, studentId, department, phone, bloodGroup } = req.body;

    if (!name || !email || !password) {
      res.status(400);
      throw new Error('Name, email, and password are required');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const allowedDomains = (process.env.CAMPUS_EMAIL_DOMAINS || '').split(',').map((domain) => domain.trim().toLowerCase()).filter(Boolean);
    const emailDomain = normalizedEmail.split('@').pop();
    if (allowedDomains.length && !allowedDomains.includes(emailDomain)) {
      res.status(403);
      throw new Error('Use an email address issued by your campus to register.');
    }
    const approvalRequired = process.env.REQUIRE_STUDENT_APPROVAL === 'true';

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      res.status(400);
      throw new Error('An account with this email already exists');
    }

    const user = await User.create({
      name,
      email: normalizedEmail,
      password,
      role: 'student',
      studentId: studentId || '',
      department: department || '',
      phone: phone || '',
      bloodGroup: bloodGroup || '',
      approvalRequired,
      isActive: !approvalRequired,
    });

    if (approvalRequired) {
      return res.status(202).json({ success: true, approvalPending: true, message: 'Registration received. A clinic administrator must approve the account before sign-in.' });
    }

    res.status(201).json({
      success: true,
      token: generateToken(user),
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        studentId: user.studentId,
        department: user.department,
        phone: user.phone,
        bloodGroup: user.bloodGroup,
        isActive: user.isActive,
        approvalRequired: user.approvalRequired,
        remindersEmail: user.remindersEmail,
        remindersInApp: user.remindersInApp,
      },
    });
  } catch (error) {
    next(error);
  }
};

const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400);
      throw new Error('Please provide both email and password');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('name email role studentId department phone bloodGroup isActive approvalRequired remindersEmail remindersInApp +password');

    if (!user || !(await user.matchPassword(password))) {
      res.status(401);
      throw new Error('Invalid email or password');
    }
    if (!user.isActive) { res.status(403); throw new Error(user.approvalRequired ? 'Your campus account is awaiting clinic administrator approval.' : 'This account is disabled. Contact your clinic administrator.'); }

    res.status(200).json({
      success: true,
      token: generateToken(user),
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        studentId: user.studentId,
        department: user.department,
        phone: user.phone,
        bloodGroup: user.bloodGroup,
        remindersEmail: user.remindersEmail,
        remindersInApp: user.remindersInApp,
      },
    });
  } catch (error) {
    next(error);
  }
};

const getMe = async (req, res, next) => {
  try {
    const user = req.user;
    res.status(200).json({
      success: true,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        studentId: user.studentId,
        department: user.department,
        phone: user.phone,
        bloodGroup: user.bloodGroup,
        emailVerified: user.emailVerified,
        approvalRequired: user.approvalRequired,
        remindersEmail: user.remindersEmail,
        remindersInApp: user.remindersInApp,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    next(error);
  }
};

const setupFirstAdmin = async (req, res, next) => {
  try {
    const adminCount = await User.countDocuments({ role: 'admin' });
    if (adminCount > 0) {
      res.status(403);
      throw new Error('An admin account is already configured');
    }
    const { name, email, password, setupKey } = req.body;
    if (!process.env.ADMIN_SETUP_KEY || setupKey !== process.env.ADMIN_SETUP_KEY) {
      res.status(403);
      throw new Error('Invalid admin setup key');
    }
    if (!name || !email || !password || password.length < 8) {
      res.status(400);
      throw new Error('Name, email, and a password of at least 8 characters are required');
    }
    if (await User.exists({ email })) {
      res.status(409);
      throw new Error('An account with this email already exists');
    }
    const user = await User.create({ name, email, password, role: 'admin' });
    res.status(201).json({ success: true, message: 'Initial admin account created', token: generateToken(user), user: { _id: user._id, name: user.name, email: user.email, role: user.role } });
  } catch (error) { next(error); }
};

const updateProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('name email role studentId department phone bloodGroup emailVerified approvalRequired remindersEmail remindersInApp isActive');

    if (!user) {
      res.status(404);
      throw new Error('User not found');
    }

    user.name = req.body.name ?? user.name;
    user.studentId = req.body.studentId ?? user.studentId;
    user.department = req.body.department ?? user.department;
    user.phone = req.body.phone ?? user.phone;
    user.bloodGroup = req.body.bloodGroup ?? user.bloodGroup;
    if (typeof req.body.remindersEmail === 'boolean') user.remindersEmail = req.body.remindersEmail;
    if (typeof req.body.remindersInApp === 'boolean') user.remindersInApp = req.body.remindersInApp;

    const updatedUser = await user.save();
    await writeAuditLog(req, { action: 'profile.updated', entityType: 'User', entityId: updatedUser._id, summary: 'Account profile or notification preferences updated' });

    res.status(200).json({
      success: true,
      user: {
        _id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        role: updatedUser.role,
        studentId: updatedUser.studentId,
        department: updatedUser.department,
        phone: updatedUser.phone,
        bloodGroup: updatedUser.bloodGroup,
        remindersEmail: updatedUser.remindersEmail,
        remindersInApp: updatedUser.remindersInApp,
      },
    });
  } catch (error) {
    next(error);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword || newPassword.length < 8) { res.status(400); throw new Error('Enter your current password and a new password of at least 8 characters'); }
    const user = await User.findById(req.user._id).select('+password');
    if (!await user.matchPassword(currentPassword)) { res.status(401); throw new Error('Current password is incorrect'); }
    user.password = newPassword;
    await user.save();
    await writeAuditLog(req, { action: 'password.changed', entityType: 'User', entityId: user._id, summary: 'Account password changed' });
    res.status(200).json({ success: true, message: 'Password updated successfully' });
  } catch (error) { next(error); }
};

const requestPasswordReset = async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!email) { res.status(400); throw new Error('Enter your account email'); }
    const user = await User.findOne({ email });
    if (user && user.isActive !== false) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      user.passwordResetTokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
      await user.save({ validateBeforeSave: false });
      const resetUrl = `${(process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '')}/reset-password/${rawToken}`;
      const emailSent = await sendEmail({ to: user.email, subject: 'Reset your Campus Clinic password', html: `<p>Hello ${String(user.name).replace(/[&<>"']/g, '')},</p><p>Use this secure link to reset your password. It expires in 30 minutes and can be used once.</p><p><a href="${resetUrl}">Reset password</a></p><p>If you did not request this, ignore this message.</p>` });
      if (!emailSent) {
        user.passwordResetTokenHash = undefined;
        user.passwordResetExpiresAt = undefined;
        await user.save({ validateBeforeSave: false });
        res.status(503);
        throw new Error('Password reset is temporarily unavailable. Please try again later.');
      }
      await writeAuditLog({ user }, { action: 'password.reset_requested', entityType: 'User', entityId: user._id, summary: 'Password reset requested' });
    }
    res.json({ success: true, message: 'If an active account exists for that email, a reset link has been sent.' });
  } catch (error) { next(error); }
};

const resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body;
    if (!token || !password || password.length < 8) { res.status(400); throw new Error('Provide a valid reset token and a password of at least 8 characters'); }
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({ passwordResetTokenHash: tokenHash, passwordResetExpiresAt: { $gt: new Date() } }).select('+passwordResetTokenHash +passwordResetExpiresAt');
    if (!user || user.isActive === false) { res.status(400); throw new Error('This password reset link is invalid or has expired'); }
    user.password = password;
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpiresAt = undefined;
    await user.save();
    await writeAuditLog({ user }, { action: 'password.reset_completed', entityType: 'User', entityId: user._id, summary: 'Password reset completed' });
    res.json({ success: true, message: 'Password reset successfully. You can now sign in.' });
  } catch (error) { next(error); }
};

const getNotifications = async (req, res, next) => {
  try { const notifications = await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(30).lean(); res.set('Cache-Control', 'no-store'); res.json({ success: true, notifications }); }
  catch (error) { next(error); }
};

const readNotification = async (req, res, next) => {
  try { const notification = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { readAt: new Date() }, { new: true }); if (!notification) { res.status(404); throw new Error('Notification not found'); } res.json({ success: true, notification }); }
  catch (error) { next(error); }
};

module.exports = { registerStudent, loginUser, getMe, updateProfile, setupFirstAdmin, changePassword, requestPasswordReset, resetPassword, getNotifications, readNotification };
