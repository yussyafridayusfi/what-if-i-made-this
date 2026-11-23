import { config } from '../../config.js';
import { TemplateReportGenerator } from '../report/templateReport.js';
import type { ReportGenerator } from '../types.js';
import { AnthropicReportGenerator } from './anthropicReport.js';

/** Which report generator runs, based on AI_PROVIDER. Falls back to the template when unconfigured. */
export function getReportGenerator(): ReportGenerator {
  if (config.aiProvider === 'anthropic' && config.anthropicApiKey) return new AnthropicReportGenerator();
  return new TemplateReportGenerator();
}

export function aiProviderLabel(): string {
  if (config.aiProvider === 'anthropic' && config.anthropicApiKey) return `anthropic (${config.anthropicModel})`;
  if (config.aiProvider === 'anthropic') return 'none (AI_PROVIDER=anthropic but ANTHROPIC_API_KEY is not set)';
  return 'none (rule-based template)';
}
