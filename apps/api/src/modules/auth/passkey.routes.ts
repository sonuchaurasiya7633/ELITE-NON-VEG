import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { Router, type Request } from 'express';
import mongoose from 'mongoose';
import { passkeyResponseSchema, passkeySignupSchema } from '@elite/validation';
import { env } from '../../config/env.js';
import { PasskeyChallengeModel, PasskeyModel, UserModel } from '../../database/models/index.js';
import { AppError, asyncHandler } from '../../middlewares/errorHandler.js';
import { validateBody } from '../../middlewares/validate.js';
import { assertCustomerLoginAllowed, generateReferralCode } from './customerAccount.js';
import { startCustomerSession } from './customerSession.js';

/**
 * Fingerprint login for website customers (WebAuthn passkeys). The fingerprint never leaves the
 * phone: the phone checks it and signs our one-time challenge, and only a public key is stored here.
 */
export const passkeyRouter = Router();

const CHALLENGE_MINUTES = 5;

interface Website {
  origin: string;
  rpID: string;
}

/**
 * Passkeys belong to one domain. The page says which address it is open on, because a tunnel or proxy in
 * between may rewrite the Origin header. A false address gains nothing: the browser signs the real one.
 */
function requestWebsite(req: Request): Website {
  const origin = String(req.body?.website || req.headers.origin || '');
  const websites = [env.storefrontUrl, 'https://elitenonveg.com', ...(env.isProd ? [] : ['http://localhost:3000'])];
  for (const website of websites) {
    if (!URL.canParse(website)) continue;
    const { protocol, hostname, port } = new URL(website);
    const rpID = hostname.replace(/^www\./, '');
    const suffix = port ? `:${port}` : '';
    if ([rpID, `www.${rpID}`].some((host) => origin === `${protocol}//${host}${suffix}`)) return { origin, rpID };
  }
  // VS Code port forwarding, for trying the website on a phone during development
  const tunnel = !env.isProd && /^https:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)*\.devtunnels\.ms)$/.exec(origin);
  if (tunnel) return { origin, rpID: tunnel[1] };
  throw new AppError('Fingerprint login is only available on the Elite Nonveg website', 403);
}

async function saveChallenge(
  challenge: string,
  website: Website,
  signup?: { userId: mongoose.Types.ObjectId; name: string; phone: string }
) {
  await PasskeyChallengeModel.create({
    challenge,
    ...website,
    signup,
    expiresAt: new Date(Date.now() + CHALLENGE_MINUTES * 60 * 1000),
  });
}

/** Each challenge works once: it is deleted before the answer is checked. */
async function takeChallenge(clientDataJSON: string, isSignup: boolean) {
  let challenge = '';
  try {
    challenge = String(JSON.parse(Buffer.from(clientDataJSON, 'base64url').toString('utf8')).challenge || '');
  } catch {
    // Handled below
  }
  const saved =
    challenge &&
    (await PasskeyChallengeModel.findOneAndDelete({
      challenge,
      'signup.userId': { $exists: isSignup },
      expiresAt: { $gt: new Date() },
    }).lean());
  if (!saved) throw new AppError('This took too long. Please try your fingerprint again.', 400);
  return saved;
}

/** The library throws when an answer is forged or does not belong to this website. */
async function checked<T extends { verified: boolean }>(verification: Promise<T>): Promise<T> {
  const result = await verification.catch((err: Error) => {
    console.warn('[PASSKEY] rejected:', err.message);
    return null;
  });
  if (!result?.verified) throw new AppError('Your fingerprint could not be verified. Please try again.', 401);
  return result;
}

// POST /api/v1/auth/passkey/signup/options
passkeyRouter.post(
  '/signup/options',
  validateBody(passkeySignupSchema),
  asyncHandler(async (req, res) => {
    const website = requestWebsite(req);
    const { name, thisDevice } = req.body;
    const phone = req.body.phone.slice(-10);
    const userId = new mongoose.Types.ObjectId();
    const options = await generateRegistrationOptions({
      rpName: 'Elite Nonveg',
      rpID: website.rpID,
      userID: new TextEncoder().encode(String(userId)),
      userName: `${name} (${phone})`,
      userDisplayName: name,
      attestationType: 'none',
      authenticatorSelection: {
        residentKey: 'required',
        userVerification: 'required',
        // The device's own fingerprint sensor. Without one, the browser offers a phone by QR code.
        ...(thisDevice ? { authenticatorAttachment: 'platform' as const } : {}),
      },
    });
    await saveChallenge(options.challenge, website, { userId, name, phone });
    res.json({ success: true, data: options });
  })
);

// POST /api/v1/auth/passkey/signup/verify
passkeyRouter.post(
  '/signup/verify',
  validateBody(passkeyResponseSchema),
  asyncHandler(async (req, res) => {
    const response = req.body.response as RegistrationResponseJSON;
    const { challenge, origin, rpID, signup } = await takeChallenge(response.response.clientDataJSON, true);
    const { registrationInfo } = await checked(
      verifyRegistrationResponse({
        response,
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
        requireUserVerification: true,
      })
    );
    const { credential, credentialBackedUp } = registrationInfo!;

    await PasskeyModel.create({
      userId: signup!.userId,
      credentialId: credential.id,
      publicKey: Buffer.from(credential.publicKey),
      counter: credential.counter,
      transports: credential.transports,
      isBackedUp: credentialBackedUp,
    });
    const user = await UserModel.create({
      _id: signup!.userId,
      name: signup!.name,
      // Nobody has checked that this number is theirs, so it is not stored as `phone`.
      contactPhone: signup!.phone,
      roleCode: 'CUSTOMER',
      isVerified: false,
      lastLoginAt: new Date(),
      referralCode: generateReferralCode(signup!.name!),
    }).catch(async (err) => {
      await PasskeyModel.deleteOne({ credentialId: credential.id });
      throw err;
    });

    res.status(201).json({ success: true, message: 'Account created', data: await startCustomerSession(req, res, user) });
  })
);

// POST /api/v1/auth/passkey/login/options
passkeyRouter.post(
  '/login/options',
  asyncHandler(async (req, res) => {
    const website = requestWebsite(req);
    const options = await generateAuthenticationOptions({ rpID: website.rpID, userVerification: 'required' });
    await saveChallenge(options.challenge, website);
    res.json({ success: true, data: options });
  })
);

// POST /api/v1/auth/passkey/login/verify
passkeyRouter.post(
  '/login/verify',
  validateBody(passkeyResponseSchema),
  asyncHandler(async (req, res) => {
    const response = req.body.response as AuthenticationResponseJSON;
    const { challenge, origin, rpID } = await takeChallenge(response.response.clientDataJSON, false);
    const passkey = await PasskeyModel.findOne({ credentialId: response.id });
    const user = passkey && (await UserModel.findById(passkey.userId));
    if (!passkey || !user) {
      throw new AppError('No account was found for this fingerprint. Please create a new account.', 404);
    }
    const { authenticationInfo } = await checked(
      verifyAuthenticationResponse({
        response,
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
        requireUserVerification: true,
        credential: {
          id: passkey.credentialId,
          publicKey: new Uint8Array(passkey.publicKey),
          counter: passkey.counter,
        },
      })
    );
    assertCustomerLoginAllowed(user);

    passkey.counter = authenticationInfo.newCounter;
    passkey.lastUsedAt = new Date();
    user.lastLoginAt = new Date();
    await Promise.all([passkey.save(), user.save()]);

    res.json({ success: true, message: 'Login successful', data: await startCustomerSession(req, res, user) });
  })
);
