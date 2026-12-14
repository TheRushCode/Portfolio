import { Router } from 'express';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { loginSchema, passwordSchema } from '../../shared/src/contracts.js';
import { User, Session, PasswordReset, AuditLog } from './models.js';
import {
  ApiError,
  cookieOptions,
  createAccess,
  createRefresh,
  hashPassword,
  hashToken,
  randomToken,
  requireAdmin,
  verifyPassword,
} from './security.js';
import type { Config } from './config.js';
import { durationSeconds } from './config.js';
import { sendEmail } from './email.js';

export function authRouter(config: Config) {
  const router = Router();
  const protectedRoute = requireAdmin(config);
  router.use(
    ['/login', '/forgot-password', '/reset-password'],
    rateLimit({ windowMs: 15 * 60000, limit: config.NODE_ENV === 'test' ? 100 : 25 }),
  );
  async function issue(
    userId: string,
    family: string,
    res: import('express').Response,
    transaction?: mongoose.ClientSession,
  ) {
    const refresh = createRefresh(config, userId, family);
    const [session] = await Session.create(
      [
        {
          userId,
          tokenHash: hashToken(refresh),
          tokenFamilyId: family,
          expiresAt: new Date(Date.now() + durationSeconds(config.JWT_REFRESH_EXPIRY) * 1000),
        },
      ],
      { session: transaction },
    );
    const options = cookieOptions(config);
    res.cookie('access', createAccess(config, userId, session.id), {
      ...options,
      maxAge: durationSeconds(config.JWT_ACCESS_EXPIRY) * 1000,
    });
    res.cookie('refresh', refresh, options);
  }
  router.post('/login', async (req, res) => {
    const data = loginSchema.parse(req.body);
    const user = await User.findOne({ email: data.email, isActive: true, role: 'admin' }).select(
      '+passwordHash',
    );
    // A real hash operation also runs for unknown accounts to reduce timing differences.
    const valid = user
      ? await verifyPassword(user.passwordHash, data.password)
      : (await hashPassword(data.password), false);
    if (!user || !valid) throw new ApiError(401, 'Invalid email or password');
    await issue(user.id, crypto.randomUUID(), res);
    user.lastLoginAt = new Date();
    await user.save();
    await AuditLog.create({ userId: user.id, action: 'login', resource: 'sessions' });
    res.json({ user: { id: user.id, name: user.name, email: user.email } });
  });
  router.get('/me', protectedRoute, (_req, res) => res.json({ user: res.locals.user }));
  router.post('/refresh', async (req, res) => {
    const token: unknown = req.cookies.refresh;
    if (typeof token !== 'string') throw new ApiError(401, 'Please sign in');
    let payload: jwt.JwtPayload;
    try {
      const verified = jwt.verify(token, config.JWT_REFRESH_SECRET, {
        algorithms: ['HS256'],
        issuer: 'therushcode',
        audience: 'refresh',
      });
      if (typeof verified === 'string' || typeof verified.family !== 'string') throw new Error();
      payload = verified;
    } catch {
      throw new ApiError(401, 'Please sign in');
    }
    let reused = false;
    await mongoose.connection.transaction(async (transaction) => {
      const old = await Session.findOneAndUpdate(
        { tokenHash: hashToken(token), revokedAt: null, expiresAt: { $gt: new Date() } },
        { $set: { revokedAt: new Date() } },
        { session: transaction },
      );
      if (!old) {
        reused = true;
        await Session.updateMany(
          { tokenFamilyId: payload.family },
          { $set: { revokedAt: new Date() } },
          { session: transaction },
        );
        return;
      }
      const user = await User.findOne({ _id: old.userId, isActive: true, role: 'admin' }).session(
        transaction,
      );
      if (!user) throw new ApiError(401, 'Please sign in');
      await issue(user.id, old.tokenFamilyId, res, transaction);
    });
    if (reused) throw new ApiError(401, 'Session expired. Please sign in again');
    res.json({ refreshed: true });
  });
  router.post('/logout', async (req, res) => {
    if (typeof req.cookies.refresh === 'string')
      await Session.updateMany(
        { tokenHash: hashToken(req.cookies.refresh) },
        { $set: { revokedAt: new Date() } },
      );
    res.clearCookie('access', cookieOptions(config));
    res.clearCookie('refresh', cookieOptions(config));
    res.json({ loggedOut: true });
  });
  router.post('/forgot-password', async (req, res) => {
    const { email } = z
      .object({ email: z.email().transform((value) => value.toLowerCase()) })
      .parse(req.body);
    if (!config.BREVO_API_KEY || !config.EMAIL_FROM)
      throw new ApiError(
        503,
        'Password recovery email is unavailable. Contact the site administrator.',
      );
    const user = await User.findOne({ email, isActive: true });
    if (user) {
      const token = randomToken();
      const reset = await PasswordReset.create({
        userId: user._id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + 30 * 60000),
      });
      try {
        await sendEmail(
          config,
          user.email,
          'Reset your TheRushCode password',
          'Use this link within 30 minutes to reset your password:\n' +
            config.FRONTEND_URL +
            '/admin/reset-password?token=' +
            token,
        );
      } catch {
        await reset.deleteOne();
      }
    }
    res.json({ message: 'If an eligible account exists, a reset link will be sent.' });
  });
  router.post('/reset-password', async (req, res) => {
    const data = z
      .object({ token: z.string().regex(/^[a-f0-9]{64}$/), password: passwordSchema })
      .parse(req.body);
    const passwordHash = await hashPassword(data.password);
    await mongoose.connection.transaction(async (session) => {
      const reset = await PasswordReset.findOneAndUpdate(
        { tokenHash: hashToken(data.token), usedAt: null, expiresAt: { $gt: new Date() } },
        { $set: { usedAt: new Date() } },
        { session },
      );
      if (!reset) throw new ApiError(400, 'Reset link is invalid or expired');
      await User.updateOne({ _id: reset.userId }, { $set: { passwordHash } }, { session });
      await Session.updateMany(
        { userId: reset.userId },
        { $set: { revokedAt: new Date() } },
        { session },
      );
      await PasswordReset.updateMany(
        { userId: reset.userId },
        { $set: { usedAt: new Date() } },
        { session },
      );
    });
    res.json({ message: 'Password updated. Please sign in again.' });
  });
  router.post('/change-password', protectedRoute, async (req, res) => {
    const data = z
      .object({ currentPassword: z.string().max(128), password: passwordSchema })
      .parse(req.body);
    const user = await User.findById(res.locals.user.id).select('+passwordHash');
    if (!user || !(await verifyPassword(user.passwordHash, data.currentPassword)))
      throw new ApiError(400, 'Current password is incorrect');
    const passwordHash = await hashPassword(data.password);
    await mongoose.connection.transaction(async (session) => {
      await User.updateOne({ _id: user._id }, { $set: { passwordHash } }, { session });
      await Session.updateMany(
        { userId: user._id },
        { $set: { revokedAt: new Date() } },
        { session },
      );
    });
    res.clearCookie('access', cookieOptions(config));
    res.clearCookie('refresh', cookieOptions(config));
    res.json({ message: 'Password updated. Please sign in again.' });
  });
  return router;
}
