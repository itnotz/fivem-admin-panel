import { Ban, AlertTriangle, LogOut, MessageSquare } from 'lucide-react'

/**
 * Shared sanction config — used by the Sanctions page and the player History tab.
 * Server escalation order: Verbal → Kick (red card) → Warning (yellow card) → Ban.
 * Tone carries meaning: kick = red (red card), warning = amber (yellow card),
 * ban = red (most severe), verbal = neutral (informal).
 */
export const SANCTION_TYPES = {
  verbal:  { label: 'Verbal',  tone: 'neutral', icon: MessageSquare },
  kick:    { label: 'Kick',    tone: 'danger',  icon: LogOut },        // red card
  warning: { label: 'Warning', tone: 'warning', icon: AlertTriangle }, // yellow card
  ban:     { label: 'Ban',     tone: 'danger',  icon: Ban },
}

export const SANCTION_STATUS = {
  active:  { label: 'Active',  tone: 'danger' },
  expired: { label: 'Expired', tone: 'neutral' },
  revoked: { label: 'Revoked', tone: 'neutral' },
}
