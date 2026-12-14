import mongoose from 'mongoose';
const { Schema } = mongoose;
mongoose.set('bufferTimeoutMS', 1000);
export const User = mongoose.model(
  'User',
  new Schema(
    {
      name: { type: String, required: true },
      email: { type: String, unique: true, required: true },
      passwordHash: { type: String, required: true, select: false },
      role: { type: String, enum: ['admin'], default: 'admin', unique: true },
      isActive: { type: Boolean, default: true },
      lastLoginAt: Date,
    },
    { timestamps: true },
  ),
);
const sessionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, required: true, index: true },
    tokenHash: { type: String, unique: true, required: true },
    tokenFamilyId: { type: String, required: true, index: true },
    expiresAt: { type: Date, required: true },
    revokedAt: Date,
  },
  { timestamps: true },
);
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const Session = mongoose.model('Session', sessionSchema);
const resetSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    usedAt: Date,
  },
  { timestamps: true },
);
resetSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const PasswordReset = mongoose.model('PasswordReset', resetSchema);
const contentSchema = new Schema(
  {
    kind: { type: String, required: true },
    data: { type: Schema.Types.Mixed, required: true },
    publishedAt: Date,
    version: { type: Number, default: 1 },
  },
  { timestamps: true, minimize: false },
);
contentSchema.index({ kind: 1, 'data.slug': 1 }, { unique: true });
contentSchema.index({ kind: 1, 'data.publicationStatus': 1, 'data.displayOrder': 1 });
contentSchema.index(
  { kind: 1 },
  { unique: true, partialFilterExpression: { kind: { $in: ['profile', 'settings'] } } },
);
contentSchema.index(
  { kind: 1, 'data.publicationStatus': 1 },
  {
    unique: true,
    partialFilterExpression: { kind: 'resumes', 'data.publicationStatus': 'published' },
  },
);
export const Content = mongoose.model('Content', contentSchema);
export const Message = mongoose.model(
  'Message',
  new Schema(
    {
      name: String,
      email: String,
      company: String,
      inquiryType: String,
      subject: String,
      message: String,
      budget: String,
      timeline: String,
      privacy: Boolean,
      status: { type: String, default: 'new' },
      notes: { type: String, default: '' },
      notification: { type: String, default: 'pending' },
      acknowledgement: { type: String, default: 'pending' },
      notificationAttempts: { type: Number, default: 0 },
      deliveryLeaseUntil: Date,
      fingerprint: { type: String, unique: true, sparse: true },
      idempotencyKey: { type: String, unique: true, sparse: true },
    },
    { timestamps: true },
  ),
);
export const Media = mongoose.model(
  'Media',
  new Schema(
    {
      name: String,
      alt: { type: String, default: '' },
      publicId: { type: String, unique: true },
      resourceType: String,
      format: String,
      bytes: Number,
      contentType: String,
      deletingAt: Date,
      referenceVersion: { type: Number, default: 0 },
    },
    { timestamps: true },
  ),
);
export const AuditLog = mongoose.model(
  'AuditLog',
  new Schema(
    { userId: String, action: String, resource: String, resourceId: String },
    { timestamps: true },
  ),
);
const analyticsSchema = new Schema({
  day: String,
  path: String,
  type: String,
  count: { type: Number, default: 0 },
});
analyticsSchema.index({ day: 1, path: 1, type: 1 }, { unique: true });
export const Analytics = mongoose.model('Analytics', analyticsSchema);
export function publicRecord(document: { toObject: () => Record<string, unknown> }) {
  const record = document.toObject();
  return {
    id: String(record._id),
    kind: record.kind,
    data: record.data,
    version: record.version,
    publishedAt: record.publishedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}
