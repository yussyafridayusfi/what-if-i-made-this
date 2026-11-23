import { AccountService } from './accountService.js';
import { BatchService } from './batchService.js';
import { CaptchaService } from './captchaService.js';
import { HistoryStore } from './historyStore.js';
import { LookupService } from './lookupService.js';
import { PythonBridge } from './pythonBridge.js';
import { QuotaService } from './quotaService.js';
import { RegistrationService } from './registrationService.js';

export function createServices(config, overrides = {}) {
  const python = overrides.python || new PythonBridge(config);
  const history = overrides.history || new HistoryStore(config);
  const quota = overrides.quota || new QuotaService({ python });
  const accounts = overrides.accounts || new AccountService({ python, quotaService: quota });
  const lookups = overrides.lookups || new LookupService({ python, history, quotaService: quota });
  const captcha = overrides.captcha || new CaptchaService({ python, config });
  const batch = overrides.batch || new BatchService({ python, history, config });
  const registration = overrides.registration || new RegistrationService({ config });

  return {
    python,
    history,
    quota,
    accounts,
    lookups,
    captcha,
    batch,
    registration,
    integration: { status: () => accounts.integrationStatus() },
  };
}
