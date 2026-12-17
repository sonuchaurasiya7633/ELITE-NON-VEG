import { RedirectRuleModel } from '../../database/models/index.js';
import { AppError } from '../../middlewares/errorHandler.js';

/** "/Old-Page/?x=1" -> "/old-page". Addresses are compared in this form. */
export function cleanPath(path: string): string {
  let clean = String(path || '/').split(/[?#]/)[0].trim().toLowerCase();
  try {
    clean = decodeURIComponent(clean);
  } catch {
    // Not a valid encoded address: compare it as it is
  }
  return `/${clean.replace(/^\/+|\/+$/g, '')}`;
}

export async function checkRedirect(body: { fromPath?: string; toPath?: string; statusCode?: number; isActive?: boolean }) {
  const toPath = String(body.toPath || '').trim();
  if (!String(body.fromPath || '').trim().startsWith('/')) throw new AppError('The old address must start with /', 400);
  if (!/^(\/(?!\/)|https?:\/\/)/i.test(toPath)) throw new AppError('The new address must start with / or https://', 400);
  const fromPath = cleanPath(String(body.fromPath));
  if (fromPath === '/') throw new AppError('The home page cannot be redirected', 400);

  // Follow the saved rules from the new address. Coming back to the old one would be an endless loop.
  let next = toPath.startsWith('/') ? cleanPath(toPath) : '';
  for (let step = 0; next && step < 10; step += 1) {
    if (next === fromPath) throw new AppError('This redirect would send visitors in a circle', 400);
    const rule = await RedirectRuleModel.findOne({ fromPath: next, isActive: true }).lean();
    next = rule?.toPath.startsWith('/') ? cleanPath(rule.toPath) : '';
  }
  return { fromPath, toPath, statusCode: body.statusCode === 302 ? 302 : 301, isActive: body.isActive !== false };
}

/** Sends visitors of an old page address to the new one after its web address was changed. */
export async function moveAddress(oldPath: string, newPath: string) {
  const fromPath = cleanPath(oldPath);
  const toPath = cleanPath(newPath);
  await RedirectRuleModel.deleteOne({ fromPath: toPath });
  await RedirectRuleModel.updateMany({ toPath: fromPath }, { toPath });
  await RedirectRuleModel.findOneAndUpdate({ fromPath }, { fromPath, toPath, statusCode: 301, isActive: true }, { upsert: true });
}

export async function findRedirect(path: string) {
  return RedirectRuleModel.findOne({ fromPath: cleanPath(path), isActive: true }).lean();
}
