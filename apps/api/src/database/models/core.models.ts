import mongoose, { Schema, type Document } from 'mongoose';

export interface IUser extends Document {
  name: string;
  email?: string;
  phone?: string;
  contactPhone?: string;
  passwordHash?: string;
  roleCode: string;
  customPermissions: string[];
  isActive: boolean;
  isBlocked: boolean;
  isVerified: boolean;
  mfaEnabled: boolean;
  tags: string[];
  membershipPlan?: string;
  membershipExpiresAt?: Date;
  walletBalancePaise: number;
  loyaltyPoints: number;
  referralCode: string;
  referredBy?: mongoose.Types.ObjectId;
  firebaseUid?: string;
  fcmTokens: string[];
  wishlist: mongoose.Types.ObjectId[];
  recentlyViewed: mongoose.Types.ObjectId[];
  communicationPrefs: {
    whatsapp: boolean;
    sms: boolean;
    email: boolean;
    push: boolean;
  };
  deletionRequestedAt?: Date;
  lastLoginAt?: Date;
  isDemoData?: boolean;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true, sparse: true, unique: true },
    phone: { type: String, trim: true, sparse: true, unique: true },
    // Typed in at fingerprint sign-up and never verified. Must not give access to anything tied to a number.
    contactPhone: { type: String, trim: true },
    passwordHash: { type: String, select: false },
    roleCode: { type: String, required: true, default: 'CUSTOMER', index: true },
    customPermissions: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
    isBlocked: { type: Boolean, default: false },
    isVerified: { type: Boolean, default: false },
    mfaEnabled: { type: Boolean, default: false },
    tags: { type: [String], default: [], index: true },
    membershipPlan: { type: String },
    membershipExpiresAt: { type: Date },
    walletBalancePaise: { type: Number, default: 0, min: 0 },
    loyaltyPoints: { type: Number, default: 0, min: 0 },
    referralCode: { type: String, unique: true, sparse: true },
    referredBy: { type: Schema.Types.ObjectId, ref: 'User' },
    firebaseUid: { type: String, unique: true, sparse: true },
    fcmTokens: { type: [String], default: [] },
    wishlist: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
    recentlyViewed: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
    communicationPrefs: {
      whatsapp: { type: Boolean, default: true },
      sms: { type: Boolean, default: true },
      email: { type: Boolean, default: true },
      push: { type: Boolean, default: true },
    },
    deletionRequestedAt: { type: Date },
    lastLoginAt: { type: Date },
    isDemoData: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const UserModel = mongoose.model<IUser>('User', userSchema);

const roleSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    permissions: { type: [String], default: [] },
    isSystem: { type: Boolean, default: false },
  },
  { timestamps: true }
);
export const RoleModel = mongoose.model('Role', roleSchema);

const sessionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    refreshTokenHash: { type: String, required: true, index: true },
    userAgent: { type: String },
    ipAddress: { type: String },
    revokedAt: { type: Date },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  { timestamps: true }
);
export const SessionModel = mongoose.model('Session', sessionSchema);

const passkeySchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    credentialId: { type: String, required: true, unique: true },
    publicKey: { type: Buffer, required: true },
    counter: { type: Number, default: 0 },
    transports: { type: [String], default: [] },
    isBackedUp: { type: Boolean, default: false },
    lastUsedAt: { type: Date },
  },
  { timestamps: true }
);
export const PasskeyModel = mongoose.model('Passkey', passkeySchema);

const passkeyChallengeSchema = new Schema({
  challenge: { type: String, required: true, unique: true },
  /** The website that asked, and the domain its passkeys belong to. */
  origin: { type: String, required: true },
  rpID: { type: String, required: true },
  /** The account to create. Only set for a sign-up. */
  signup: {
    userId: { type: Schema.Types.ObjectId },
    name: { type: String },
    phone: { type: String },
  },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
});
export const PasskeyChallengeModel = mongoose.model('PasskeyChallenge', passkeyChallengeSchema);

const otpRequestSchema = new Schema(
  {
    identifier: { type: String, required: true, index: true },
    channel: { type: String, enum: ['SMS', 'WHATSAPP', 'EMAIL'], default: 'SMS' },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    consumedAt: { type: Date },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  { timestamps: true }
);
export const OtpRequestModel = mongoose.model('OtpRequest', otpRequestSchema);

const addressSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    label: { type: String, default: 'Home' },
    recipientName: { type: String, required: true },
    phone: { type: String, required: true },
    line1: { type: String, required: true },
    line2: { type: String },
    landmark: { type: String },
    city: { type: String, required: true },
    state: { type: String, default: 'Telangana' },
    pincode: { type: String, required: true, index: true },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);
export const AddressModel = mongoose.model('Address', addressSchema);

const auditLogSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    userName: { type: String },
    userRole: { type: String, required: true },
    action: { type: String, required: true, index: true },
    module: { type: String, required: true, index: true },
    entityId: { type: String },
    previousValue: { type: Schema.Types.Mixed },
    updatedValue: { type: Schema.Types.Mixed },
    requestId: { type: String },
    ipAddress: { type: String },
    userAgent: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
auditLogSchema.index({ createdAt: -1 });
export const AuditLogModel = mongoose.model('AuditLog', auditLogSchema);

const approvalRequestSchema = new Schema(
  {
    type: {
      type: String,
      enum: [
        'PRICE_CHANGE',
        'REFUND',
        'CAMPAIGN',
        'BLOG_PUBLISH',
        'SOCIAL_PUBLISH',
        'INVENTORY_ADJUSTMENT',
        'CUSTOMER_EXPORT',
        'PERMISSION_CHANGE',
      ],
      required: true,
      index: true,
    },
    title: { type: String, required: true },
    entityId: { type: String },
    module: { type: String, required: true },
    payload: { type: Schema.Types.Mixed },
    requestedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    requestedByName: { type: String },
    status: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED'], default: 'PENDING', index: true },
    decidedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    decidedAt: { type: Date },
    decisionNote: { type: String },
  },
  { timestamps: true }
);
export const ApprovalRequestModel = mongoose.model('ApprovalRequest', approvalRequestSchema);

const systemSettingSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    category: { type: String, required: true, index: true },
    value: { type: Schema.Types.Mixed, required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);
export const SystemSettingModel = mongoose.model('SystemSetting', systemSettingSchema);
