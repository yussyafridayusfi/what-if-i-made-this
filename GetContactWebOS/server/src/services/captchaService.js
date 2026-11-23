import crypto from 'node:crypto';
import { ApiError } from '../utils/ApiError.js';
import { bridgeErrorToApiError } from './pythonBridge.js';

export class CaptchaService {
  constructor({ python, config }) {
    this.python = python;
    this.maxAttempts = config.captchaMaxAttempts;
    this.sessions = new Map();
    this.timer = setInterval(() => this.cleanup(), 60_000);
    this.timer.unref?.();
  }

  cleanup() {
    const cutoff = Date.now() - 10 * 60 * 1000;
    for (const [id, state] of this.sessions) {
      if (state.createdAt < cutoff) this.sessions.delete(id);
    }
  }

  sanitize(state) {
    return {
      captchaId: state.id,
      account: state.account || null,
      image: state.image ? `data:image/jpeg;base64,${state.image}` : null,
      attempts: state.attempts,
      attemptsRemaining: Math.max(this.maxAttempts - state.attempts, 0),
      createdAt: state.createdAtIso,
    };
  }

  async start({ account } = {}) {
    let data;
    try {
      data = await this.python.captchaStart({ account });
    } catch (error) {
      throw bridgeErrorToApiError(error);
    }
    if (!data.image) {
      throw ApiError.conflict('NO_CAPTCHA', 'No CAPTCHA image was returned by the service.');
    }
    const id = crypto.randomUUID();
    const state = {
      id,
      account: data.account || account || null,
      image: data.image,
      attempts: 0,
      createdAt: Date.now(),
      createdAtIso: new Date().toISOString(),
    };
    this.sessions.set(id, state);
    return this.sanitize(state);
  }

  async verify({ captchaId, answer } = {}) {
    const state = this.sessions.get(captchaId);
    if (!state) {
      throw ApiError.badRequest('CAPTCHA_EXPIRED', 'That CAPTCHA session has expired. Start a new challenge.');
    }
    if (state.attempts >= this.maxAttempts) {
      this.sessions.delete(captchaId);
      throw ApiError.tooManyRequests(
        'CAPTCHA_ATTEMPTS_EXCEEDED',
        'No attempts remain for this challenge. Wait before starting another one.',
      );
    }
    let data;
    try {
      data = await this.python.captchaVerify({ account: state.account, answer });
    } catch (error) {
      throw bridgeErrorToApiError(error);
    }
    state.attempts += 1;
    if (data.verified) {
      this.sessions.delete(captchaId);
      return {
        captchaId,
        verified: true,
        image: null,
        attempts: state.attempts,
        attemptsRemaining: Math.max(this.maxAttempts - state.attempts, 0),
        message: 'CAPTCHA verified. You can retry your lookup.',
      };
    }
    if (data.image) state.image = data.image;
    const exhausted = state.attempts >= this.maxAttempts;
    if (exhausted) this.sessions.delete(captchaId);
    return {
      captchaId,
      verified: false,
      image: data.image ? `data:image/jpeg;base64,${data.image}` : state.image ? `data:image/jpeg;base64,${state.image}` : null,
      attempts: state.attempts,
      attemptsRemaining: Math.max(this.maxAttempts - state.attempts, 0),
      exhausted,
      message:
        data.message ||
        (exhausted
          ? 'No attempts remain. Wait before starting another challenge.'
          : 'That CAPTCHA answer was not accepted. Try the new image if one was issued.'),
    };
  }
}
