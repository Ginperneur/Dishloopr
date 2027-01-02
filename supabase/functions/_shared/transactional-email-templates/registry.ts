import type { ComponentType } from 'npm:react@18.3.1'
import { template as claimCode } from './claim-code.tsx'
import { template as eventReport } from './event-report.tsx'
import { template as foundingReport } from './founding-report.tsx'
import { template as promoAuction } from './promo-auction.tsx'
import { template as adminDigest } from './admin-digest.tsx'
import { template as teamInvite } from './team-invite.tsx'
import { approved as claimApproved, rejected as claimRejected } from './claim-decision.tsx'
import { reported as reviewReported, removed as reviewRemoved } from './review-decision.tsx'

export interface TemplateEntry {
  component: ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  displayName?: string
  previewData?: Record<string, any>
  /** Fixed recipient — overrides caller-provided recipientEmail when set. */
  to?: string
}

/**
 * Template registry — maps template names to their React Email components.
 * Import and register new templates here after creating them in this directory.
 *
 * Example:
 *   import { template as welcomeTemplate } from './welcome.tsx'
 *   // then add to TEMPLATES: 'welcome': welcomeTemplate
 */
export const TEMPLATES: Record<string, TemplateEntry> = {
  'claim-code': claimCode,
  'event-report': eventReport,
  'founding-report': foundingReport,
  'promo-auction': promoAuction,
  'admin-digest': adminDigest,
  'team-invite': teamInvite,
  'claim-approved': claimApproved,
  'claim-rejected': claimRejected,
  'review-reported': reviewReported,
  'review-removed': reviewRemoved,
}
