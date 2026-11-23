import { bridgeErrorToApiError } from './pythonBridge.js';

export class AccountService {
  constructor({ python, quotaService }) {
    this.python = python;
    this.quotaService = quotaService;
  }

  async list() {
    try {
      const data = await this.python.accounts();
      return {
        accounts: data.accounts || [],
        active: data.active || null,
      };
    } catch (error) {
      throw bridgeErrorToApiError(error);
    }
  }

  async add(payload) {
    try {
      const data = await this.python.addAccount(payload);
      this.quotaService?.invalidate();
      return data.account;
    } catch (error) {
      throw bridgeErrorToApiError(error);
    }
  }

  async activate(name) {
    try {
      const data = await this.python.useAccount(name);
      this.quotaService?.invalidate();
      return data;
    } catch (error) {
      throw bridgeErrorToApiError(error);
    }
  }

  async remove(name) {
    try {
      const data = await this.python.removeAccount(name);
      this.quotaService?.invalidate();
      return data;
    } catch (error) {
      throw bridgeErrorToApiError(error);
    }
  }

  async integrationStatus() {
    try {
      const data = await this.python.status();
      return {
        ready: true,
        pythonVersion: data.pythonVersion,
        platform: data.platform,
        configFileExists: Boolean(data.credentialsFileExists),
        accountCount: data.accountCount ?? 0,
      };
    } catch (error) {
      return {
        ready: false,
        error: bridgeErrorToApiError(error).message,
      };
    }
  }
}
