/**
 * The contract between the app and its backend. Everything the screens know
 * about the outside world is described here. The mock in `./mock.ts` implements
 * it today; a real service can implement the same `Api` later.
 */
import type { AgeBand } from '@/lib/identity'
import type { AvailabilityBlock, Mode } from '@/lib/booking'

export type { Mode, AvailabilityBlock }

// ---------- people ----------

export type AvatarKind = 'moon' | 'leaf' | 'wave' | 'star' | 'pine' | 'sun' | 'fern' | 'drop'

/** The languages Echo starts with. An Admin can add more in Configuration, and members and therapists choose from that list. */
export const DEFAULT_LANGUAGES = ['English', 'Kiswahili'] as const

export const FORUM_TOPICS = ['Anxiety', 'Grief', 'Loneliness', 'Relationships', 'Family', 'Work stress', 'Life changes', 'Wellbeing'] as const

export interface PublicProfile {
  penName: string
  avatar: AvatarKind
  languages: string[]
  ageBand: AgeBand
  topics: string[]
  openToChats: boolean
  penNameChangedAt: number | null
}

export interface PrivateProfile {
  fullName: string
  phone: string // +2547XXXXXXXX
  email: string
  dob: string // ISO date
  idVerified: boolean
}

export interface Peer {
  id: string
  penName: string
  avatar: AvatarKind
  languages: string[]
  ageBand: AgeBand
  /** Community topics they follow. Only used to break ties, and only if staff turn it on (MAT-7, D17). */
  topics?: string[]
}

// ---------- account ----------

export interface Consents {
  terms: boolean
  privacy: boolean
  guidelines: boolean
  moderation: boolean
  version: string
  at: number
}

export interface Device {
  id: string
  name: string
  kind: 'phone' | 'web'
  lastActiveAt: number
  approxPlace: string
  current: boolean
}

export type StandingState = 'good' | 'restricted' | 'paused'
export type AppealStatus = 'none' | 'pending' | 'upheld' | 'reduced' | 'overturned'

export interface Notice {
  id: string
  /** A removal tells the member that a post or comment of theirs was taken down. It is not a strike. */
  kind: 'warning' | 'restriction' | 'suspension' | 'removal'
  rule: string
  explanation: string
  at: number
  expiresAt: number | null
  appeal: AppealStatus
  appealText?: string
}

export interface Settings {
  notifyMessages: boolean
  notifySessions: boolean
  /** Reminders for community events the member said they are interested in. */
  notifyEvents: boolean
  notifyForum: boolean
  notifyPlan: boolean
  quietHours: boolean
  hideTextOnLockScreen: boolean
  neutralNotifications: boolean
  appLock: boolean
  lockAfterSeconds: number
  hidePenNameOnLock: boolean
  quickExit: boolean
  /** Text a short reminder an hour before a session. Off until the member turns it on. Real backend only. */
  smsReminders: boolean
  disappearingDefault: 'ask' | 'on' | 'off'
}

export interface Account {
  id: string
  public: PublicProfile
  private: PrivateProfile
  consents: Consents
  createdAt: number
  settings: Settings
  notices: Notice[]
  standing: StandingState
  devices: Device[]
  trustedDevice: boolean
  sharedDevice: boolean
  blocked: Peer[]
  deletionRequestedAt: number | null
  mood: { value: 1 | 2 | 3 | 4 | 5; at: number } | null
  hasPostedBefore: boolean
  /** Signs in with Google. Such an account may have no phone number on Echo. */
  hasGoogle?: boolean
  /** Signs in with an email and password. */
  hasPassword?: boolean
}

// ---------- conversations ----------

export interface Message {
  id: string
  from: 'me' | 'them' | 'system'
  text: string
  at: number
}

export type DisappearingState = 'off' | 'proposed-by-me' | 'proposed-by-them' | 'on'

export interface Conversation {
  id: string
  kind: 'peer' | 'therapist'
  peer: Peer | null
  therapistId: string | null
  messages: Message[]
  muted: boolean
  archived: boolean
  ended: boolean
  disappearing: DisappearingState
  unread: number
  createdAt: number
  lastAt: number
  /** The member's private "Did you feel heard?" answer, or 'skipped'. Never shown to the other person (FDB-1). */
  heard?: { score: number; comment: string } | 'skipped'
  /** Set once the "ending soon" note has been added. */
  warned?: boolean
}

export type FeedbackKind = 'idea' | 'bug' | 'other'

/** In-app feedback or a bug report from Settings (FDB-3). */
export interface FeedbackItem {
  id: string
  kind: FeedbackKind
  text: string
  at: number
  /** Whether the member agreed to send the app version and platform with it. */
  withDevice: boolean
  /** Set when a member of staff has read and dealt with it. */
  reviewedBy?: string
}

export type MatchState =
  | { state: 'idle' }
  | { state: 'searching'; startedAt: number }
  | { state: 'found'; conversationId: string }
  /** The search ended without a match: nobody suitable was free in the whole time it ran. */
  | { state: 'none'; at: number }
  | { state: 'paused' }

// ---------- forum ----------

export interface ForumComment {
  id: string
  authorName: string
  authorAvatar: AvatarKind
  therapistId: string | null
  therapistName: string | null
  text: string
  at: number
  hiddenReason: 'contact' | null
  mine: boolean
  /** An opaque key for the author, so their pen name can be tapped for a light card. Not set for therapists. */
  authorKey?: string
  /** Pen names tagged in the comment (only people already in the conversation). */
  mentions?: string[]
  /** The member was tagged in this comment. */
  mentionsMe?: boolean
  /** How many people liked it. Dislikes are never shown to members. */
  likes?: number
  /** The member's own reaction: 1 liked, -1 disliked, 0 none. */
  myReaction?: -1 | 0 | 1
}

export interface ForumPost {
  id: string
  authorName: string
  authorAvatar: AvatarKind
  topic: string
  title: string
  body: string
  createdAt: number
  supports: number
  supportedByMe: boolean
  comments: ForumComment[]
  status: 'published' | 'pending' | 'hidden'
  mine: boolean
  authorKey: string
  /** The support space this post belongs to. Space posts stay out of the general community feed. */
  space?: string
  /** Set on a poll: a quick question with a few answers. */
  poll?: PollState
}

/** The answers to a poll. A count is null while the member may not see it yet (before they vote, so counts can't sway them). */
export interface PollState {
  /** Set on a poll at the bottom of a post (a poll post's question is its title). */
  question?: string
  options: { text: string; votes: number | null }[]
  myVote: number | null
  closesAt: number
}

// ---------- therapists and sessions ----------

export type PortraitTone = 'a' | 'b' | 'c' | 'd'

export interface Therapist {
  id: string
  name: string
  title: string
  tone: PortraitTone
  bio: string
  specialisations: string[]
  languages: string[]
  modes: Mode[]
  priceKes: number | null
  rating: number
  reviews: number
  licenceBody: string
  licenceNumber: string
  licenceValidTo: number
  gender: 'woman' | 'man'
  availability: AvailabilityBlock[]
  acceptingNew: boolean
  /** Start times already booked by other members, when the real backend knows them. */
  takenStarts?: number[]
  /** Set when staff suspend the therapist. They are hidden from the directory and can't be booked. */
  suspended?: boolean
  /** The therapist's own picture. Only therapists have one; members have avatars. Until they add one, a drawn portrait is shown. */
  photoUrl?: string
}

export type SessionStatus = 'booked' | 'completed' | 'cancelled' | 'missed'

export interface Session {
  id: string
  therapistId: string
  mode: Mode
  start: number
  end: number
  status: SessionStatus
  priceKes: number | null
  receiptNo: string
  createdAt: number
  rating: { stars: number; comment: string } | null
  followUpOffer: number | null
  lateChargeApplied: boolean
  /** What goes back (or went back) to the member's M-Pesa number when the session was cancelled or missed. Null while nothing is owed. */
  refundKes?: number | null
  /** The therapist did not join and the member left: it counts as a 1-star rating for the therapist. */
  flaked?: boolean
  /** After a therapist missed this session: the discount on the next booking with them, until when, and whether it has been used. */
  flakeDiscountPct?: number | null
  flakeDiscountUntil?: number | null
  discountUsed?: boolean
}

// ---------- plans and payments ----------

/** 'base' is the one plan on offer: $1 a month. The older ids stay so anyone who has one keeps seeing it. */
export type PlanId = 'base' | 'daily' | 'monthly' | 'yearly'

export interface PlanDef {
  id: PlanId
  label: string
  period: string
  blurb: string
  priceKes: number | null
  /** The price in US cents, when the plan is priced in dollars ($1 = 100). The shilling price follows the day's exchange rate. */
  priceUsdCents?: number | null
  days: number
}

export interface Subscription {
  planId: PlanId
  startedAt: number
  endsAt: number
  autoRenew: boolean
  cancelledAt: number | null
  method: 'mpesa' | 'card' | 'paypal'
  receiptNo: string
  /** True while this is the free first month. */
  trial?: boolean
}

/** Card is Visa or Mastercard through Stripe. */
export type PaymentMethod = 'mpesa' | 'card' | 'paypal'

export type CheckoutItem =
  | { kind: 'plan'; planId: PlanId; autoRenew: boolean }
  | { kind: 'session'; therapistId: string; mode: Mode; start: number }

export interface PaymentResult {
  ok: boolean
  receiptNo?: string
  failure?: 'timeout' | 'insufficient' | 'cancelled' | 'unavailable' | 'taken' | 'declined'
  sessionId?: string
  /** A plain-words reason from the server, when it gave one. */
  message?: string
}

// ---------- help ----------

export interface HelpDepartment {
  id: string
  title: string
  blurb: string
  icon: 'rocket' | 'person' | 'lock' | 'shield' | 'wallet' | 'heart' | 'forum' | 'tool' | 'pencil' | 'ticket'
}

export interface HelpArticle {
  id: string
  deptId: string
  title: string
  intro: string
  steps: string[]
  updatedAt: number
  related: string[]
}

export interface TicketMessage {
  id: string
  from: 'me' | 'staff'
  text: string
  at: number
}

export interface Ticket {
  id: string
  deptId: string
  subject: string
  status: 'open' | 'replied' | 'resolved'
  unread: boolean
  messages: TicketMessage[]
  createdAt: number
  routedToCrisis: boolean
  /** Staff see the pen name of the member who wrote in. Only on the real backend. */
  penName?: string
}

export interface CrisisLine {
  name: string
  phone: string
  hours: string
  languages: string
}

export interface SupportOrg {
  id: string
  name: string
  type: 'Counselling' | 'Helpline' | 'Legal'
  cost: string
  hours: string
  languages: string
  action: 'call' | 'web' | 'contact'
  value: string
}

// ---------- reports ----------

/** A member's report, with the content frozen when it was made (PRD SAF-3). */
export interface ReportRecord {
  id: string
  target: string
  targetId: string
  reason: string
  note: string
  at: number
  /** The pen name of the person reported, when it is known. */
  reportedName?: string
  snapshot?: EvidenceLine[]
  priorReports?: number
  /** Concerns about a therapist go to the clinical queue. */
  queue?: 'clinical'
  therapistId?: string
  /** The chat that was reported, so it is kept past 24 hours. */
  conversationId?: string
  /** The group chat that was reported, so it is kept past 24 hours. */
  groupChatId?: string
}

// ---------- timed group chats ----------

export interface GroupMessage {
  id: string
  name: string
  avatar: AvatarKind
  text: string
  at: number
  mine?: boolean
  facilitator?: boolean
  /** A note from Echo, such as the closing line. */
  system?: boolean
}

/** A facilitated group chat at a set time, on one topic, with a limited number of places. */
export interface GroupChat {
  id: string
  topic: string
  blurb: string
  facilitatorId: string
  startsAt: number
  durationMin: number
  capacity: number
  /** Places already taken by other people (a stand-in; the real service knows). */
  takenOthers: number
  registered: boolean
  messages: GroupMessage[]
  /** How many scripted lines have been posted, so each is posted once. */
  posted: number
  /** Set when the closing note has been posted. */
  closed?: boolean
  warned?: boolean
  /** Set when staff cancel it before it starts. */
  cancelled?: { reason: string; by: string; at: number }
  /** The staff member who scheduled it, when it was not one of the standing topics. */
  createdBy?: string
  /** People a moderator removed from the room. Their messages are hidden and they cannot write or sign up again. */
  removed?: { name: string; reason: string; by: string; at: number }[]
  /** Pen names of the people signed up. Staff get this from the server, which knows who is in the room. */
  roster?: string[]
  /** On the waiting list for a full room. Real backend only. */
  waitlisted?: boolean
}

// ---------- community events ----------

export type EventKind = 'webinar' | 'workshop' | 'walk' | 'meetup' | 'talk'
export type EventMode = 'online' | 'in-person'

/** Something Echo puts on for the community: a webinar, a workshop, a group walk. Members mark themselves interested; nothing more is asked of them. */
export interface CommunityEvent {
  id: string
  title: string
  blurb: string
  kind: EventKind
  mode: EventMode
  /** For an in-person event, a public place. For an online one, a short note such as “The link is sent the day before”. */
  place: string
  startsAt: number
  durationMin: number
  /** Who is running it: a therapist's name, or Echo. */
  host: string
  interested: number
  interestedByMe: boolean
  /** Set when staff cancel it. */
  cancelled?: { reason: string; at: number }
  /** The staff member who scheduled it. Staff only. */
  createdBy?: string
  /** Staff events are live at once. A therapist's proposal is pending until a clinical reviewer decides. Missing means live. */
  status?: EventStatus
  /** The therapist who proposed it. */
  proposedBy?: string
  /** Why a proposal was declined. Staff and the therapist see it. */
  declineReason?: string
}
/** A notice for a therapist in the portal, such as the decision on an event they proposed. */
export interface PortalNote {
  id: string
  title: string
  body: string
  href: string
  at: number
  read: boolean
}
export type EventStatus = 'pending' | 'live' | 'declined' | 'withdrawn'

export type ReportTarget = 'message' | 'post' | 'comment' | 'member' | 'session'
/** The last three are concerns about a therapist, and go to Clinical reviewers. */
export type ReportReason = 'harassment' | 'threats' | 'sexual' | 'scam' | 'self-harm' | 'impersonation' | 'hate' | 'other' | 'therapist-conduct' | 'therapist-boundaries' | 'therapist-privacy'

// ---------- results ----------

export type Res<T = void> = { ok: true; value: T } | { ok: false; error: string; code?: string }

/** What the mock exposes for review and demos. A real backend has none of this. */
export interface DemoControls {
  grantPlan(planId: PlanId): void
  lapsePlan(): void
  setStanding(s: StandingState): void
  failNextPayment(on: boolean): void
  newDeviceAlert(): void
  advanceClock(minutes: number): void
  reset(): void
}

// ---------- therapist portal ----------

export type Attendance = 'attended' | 'late' | 'no-show'
export type ConcernType = 'self-harm' | 'harm-to-others' | 'abuse' | 'behaviour'

export interface PortalSession {
  id: string
  clientKey: string
  clientName: string
  clientAvatar: AvatarKind
  mode: Mode
  start: number
  end: number
  number: number
  status: 'booked' | 'in-progress' | 'completed'
  attendance: Attendance | null
  note: string
  followUp: number | null
  grossKes: number | null
  /** The platform fee fixed on the session when it was completed. Only on the real backend. */
  feeKes?: number | null
  /** When the client joined the session (chat, voice or video). A client who joined can't be marked a no-show. */
  clientJoinedAt?: number | null
}

/** A session the client cancelled in the last hour: the therapist's share of the cancellation fee. */
export interface LateCancel {
  id: string
  clientName: string
  mode: Mode
  start: number
  end: number
  grossKes: number | null
  feeKes?: number | null
}

export interface PortalThread {
  id: string
  clientName: string
  clientAvatar: AvatarKind
  messages: Message[]
  unread: number
  closed: boolean
  nextSession: number | null
}

export interface PortalConcern {
  id: string
  sessionId: string | null
  danger: boolean
  type: ConcernType
  detail: string
  at: number
}

export interface PortalProfile {
  bio: string
  specialisations: string[]
  languages: string[]
  modes: Mode[]
  priceKes: number | null
}

export interface PortalState {
  signedIn: boolean
  therapistId: string
  application: 'none' | 'submitted' | 'more-info' | 'approved'
  paused: boolean
  /** Set by a clinical review of a concern about this therapist. A pause set this way is lifted only by a clinical reviewer. */
  review?: { kind: 'warning' | 'paused'; text: string; at: number; by?: string } | null
  caps: { perDay: number; bufferMin: number; newPerWeek: number }
  availability: AvailabilityBlock[]
  timeOff: { id: string; start: number; end: number }[]
  profile: PortalProfile
  sessions: PortalSession[]
  /** Real backend: late cancellations that earned the therapist something. */
  lateCancels?: LateCancel[]
  threads: PortalThread[]
  concerns: PortalConcern[]
  payout: { method: string; schedule: 'weekly' | 'monthly' }
  licenceValidTo: number
  reauthUntil: number
  /** From the server: the decision in force against this therapist and their latest appeal. */
  /** From the server: reminders sent and the latest renewal. */
  licence?: { stage: 60 | 30 | 7 | 0 | null; number: string; renewal: { status: 'pending' | 'approved' | 'rejected'; number: string; newExpiry: number; note: string | null } | null }
  appealState?: { decision: { kind: 'warning' | 'paused' | 'suspended'; by: string; at: number; text: string } | null; latest: AdminAppeal | null }
}

// ---------- admin dashboard ----------

export type StaffRole = 'moderator' | 'clinical' | 'billing' | 'admin'
export type Severity = 'S1' | 'S2' | 'S3'
export type CaseStatus = 'new' | 'in-review' | 'waiting' | 'closed'
export type CaseSource = 'user-report' | 'ai-flag' | 'crisis-flag' | 'appeal'
export type CaseAction = 'dismiss' | 'strike' | 'restrict' | 'suspend' | 'escalate' | 'warn-therapist' | 'pause-therapist'

export interface EvidenceLine {
  id: string
  who: 'reporter' | 'reported'
  text: string
  reported?: boolean
}

export interface AdminCase {
  id: string
  severity: Severity
  source: CaseSource
  type: string
  /** Minutes left on the SLA clock when the case was seeded or created, measured from `openedAt`. */
  slaMinutes: number
  openedAt: number
  owner: string | null
  status: CaseStatus
  reporter: string | null
  reported: string
  evidence: EvidenceLine[]
  snapshotAt: number
  ai: { category: string; confidence: number; model: string } | null
  strikes: number
  priorReports: number
  /** Which team works it. Therapist concerns are for Clinical reviewers; the rest are for moderators. */
  queue?: 'clinical'
  /** For a therapist concern: which therapist it is about. */
  therapistId?: string
  decision: { action: CaseAction; reason: string; by: string; at: number } | null
  escalated: boolean
  /** What a member report was about, so staff can remove just that post or comment. Live service only. */
  target?: string | null
  targetId?: string | null
}

export interface AdminUser {
  id: string
  penName: string
  joined: string
  languages: string
  ageBand: string
  standing: StandingState
  strikes: { id: string; at: number; rule: string; kind: string }[]
  reportsAgainst: number
  reportsMade: number
  blocksReceived: number
  plan: string
  matches: number
  skips: number
  /** True for the member signed in on this device. Staff actions on them change the real member app. */
  isMember: boolean
}

export interface AdminLicence {
  id: string
  name: string
  validTo: number
  number: string
  /** 60, 30 or 7 days left, 0 once expired, or null while there is more than 60 days. */
  stage: 60 | 30 | 7 | 0 | null
  lastReminderAt: number | null
  renewal: { id: string; number: string; newExpiry: number } | null
}

export interface AdminAppeal {
  id: string
  noticeId: string | null
  caseId: string
  penName: string
  decision: string
  decidedBy: string
  statement: string
  openedAt: number
  slaHours: number
  status: 'open' | 'upheld' | 'reduced' | 'overturned'
  reviewer: string | null
  /** Set when a therapist is appealing a clinical decision about them. */
  therapistId?: string
  /** The reviewer's explanation, shown to a therapist. Members see theirs on the notice. */
  response?: string
}

export interface BreakGlassRequest {
  id: string
  caseId: string
  target: string
  reasonCode: 'imminent-risk' | 'legal' | 'fraud'
  justification: string
  requestedBy: string
  requestedAt: number
  status: 'pending' | 'approved' | 'declined' | 'expired'
  approvedBy: string | null
  expiresAt: number | null
}

export interface AdminRefund {
  id: string
  penName: string
  plan: string
  reason: string
  status: 'pending' | 'approved' | 'declined'
  decidedBy: string | null
  /** For a refund made by a cancelled or missed session: how much to send back to the member's number. */
  amountKes?: number | null
  automatic?: boolean
  /** For an automatic refund: waiting to be sent, on its way, sent, failed, or to be sent by hand. */
  sendStatus?: 'queued' | 'sending' | 'processing' | 'sent' | 'failed' | 'manual' | null
  sendError?: string | null
}

export interface AdminFlag {
  id: string
  category: string
  confidence: number
  model: string
  outcome: 'upheld' | 'overturned' | 'open'
  reviewMinutes: number | null
}

export interface Applicant {
  id: string
  name: string
  licenceNo: string
  licenceExpiry: number
  checklist: { name: boolean; licence: boolean; expiry: boolean; qualification: boolean }
  status: 'pending' | 'approved' | 'info' | 'rejected'
  message: string
}

export interface StrikePolicy {
  expiryDays: number
  restrictionHours: number
}

export interface AuditEntry {
  id: string
  at: number
  actor: string
  role: StaffRole | 'system'
  action: string
  target: string
  reason: string
}

export interface AdminState {
  signedIn: boolean
  role: StaffRole
  staffName: string
  /** Reveals each reviewer has made today, and when they last took a break (ADM-5). */
  exposure: Record<string, Exposure>
  /** Keys are `name|caseId:lineId`, so each reviewer reveals for themselves. */
  revealed: string[]
  staff: StaffAccount[]
  pendingStaff: { change: StaffChange; requestedBy: string } | null
  wellbeing: WellbeingCfg
  /** Therapists staff have suspended, by therapist id. */
  therapistStanding?: Record<string, { reason: string; by: string; at: number }>
  /** Real backend: how many sessions each therapist missed in the last 60 days, and whose new clients are paused. */
  therapistMissed?: Record<string, number>
  therapistPausedIds?: string[]
  /** Who works the heavy queue (Severity-1 and crisis cases) each week. */
  rota: RotaWeek[]
  cases: AdminCase[]
  users: AdminUser[]
  appeals: AdminAppeal[]
  breakGlass: BreakGlassRequest[]
  refunds: AdminRefund[]
  unmatchedPayments: number
  flags: AdminFlag[]
  applicants: Applicant[]
  policy: StrikePolicy
  policyChange: { policy: StrikePolicy; requestedBy: string; approvals: string[]; id?: string; mine?: boolean } | null
  audit: AuditEntry[]
  /** Posts waiting for a moderator. Only on the real backend. */
  held?: HeldPost[]
  /** Which therapists have a phone number linked, by therapist id. Only on the real backend. */
  /** People invited by phone who haven't signed in yet, and who is on the heavy-queue rota. Only on the real backend. */
  /** A team change waiting for a second Admin. Only on the real backend. */
  staffPending?: { id: string; summary: string; requestedBy: string; mine: boolean; at: number } | null
  staffInvites?: { name: string; role: StaffRole; tail: string; hint?: string; by: string; at: number; emailed?: boolean }[]
  heavy?: Record<string, boolean>
  /** Live analytics from the server. Only on the real backend. */
  analytics?: { days: import('@/lib/analytics').Day[]; cohorts: import('@/lib/analytics').Cohort[]; who: import('@/lib/analytics').Breakdown; reviewMinutes: number[] }
  failedPayments?: number
  /** Felt-heard shares worked out by the server, with small groups hidden. Only on the real backend. */
  heardSummary?: { answered: number | null; skipped: number | null; shares: (number | null)[]; positive: number | null }
  therapistLinks?: Record<string, { linked: boolean; pending: boolean; tail: string; via?: 'phone' | 'email'; hint?: string }>
  /** From the server, for clinical reviewers and Admins: every therapist's licence and any renewal waiting. */
  licences?: AdminLicence[]
}

export interface HeldPost {
  id: string
  title: string
  body: string
  author: string
  topic: string
  at: number
  /** Why it was held automatically: a scanner category, or “Reported by members”. Not set for a first post that is only waiting. */
  reason?: string | null
  /** How sure the scanner is (0 to 1). The list is worst first. */
  score?: number | null
}

// ---------- editable content and configuration (admin: Resources, Configuration) ----------

export type DepartmentOwner = 'Support' | 'Billing' | 'Moderation' | 'Clinical' | 'Tech'

export interface DepartmentCfg extends HelpDepartment {
  owner: DepartmentOwner
  /** Response-time target for tickets, in hours (HLP-1a). */
  slaHours: number
  enabled: boolean
}

export interface ArticleCfg extends HelpArticle {
  published: boolean
}

export interface CrisisLineCfg extends CrisisLine {
  id: string
}

export interface SupportOrgCfg extends SupportOrg {
  archived: boolean
}

export interface ServiceSuggestion {
  id: string
  name: string
  note: string
  at: number
  status: 'new' | 'accepted' | 'declined'
}

export interface PlanCfg extends PlanDef {
  enabled: boolean
  entitlements: { disappearing: boolean; therapistDiscountPct: number }
}

export interface MatchingCfg {
  /** If nobody in the same age range is free, look in the neighbouring ranges (MAT-1). */
  neighbourFallback: boolean
  /** 0 means topics are never used. Above 0 they break ties between people who already share an age range and a language (MAT-7, D17). */
  softTopicWeight: number
  /** Days before two people who ended a match can be matched again (MAT-4). */
  rematchCooldownDays: number
}

export interface FlagsCfg {
  forum: boolean
  moodCheckin: boolean
  disappearing: boolean
  therapistVideo: boolean
}

/** The session money numbers an Admin sets in Configuration. The server holds the same ones. */
export interface SessionMoneyCfg {
  /** Cancelling inside this many minutes of the start is a late cancellation (and a session can no longer be moved). */
  lateCancelMinutes: number
  lateCancelFeePct: number
  /** Of the late-cancellation fee, the share that goes to the therapist. */
  lateCancelTherapistSharePct: number
  noShowRefundPct: number
  noShowTherapistPct: number
  /** How long a member waits for a therapist to join before they may leave with everything back. */
  therapistWaitMinutes: number
  flakeDiscountPct: number
  flakeDiscountDays: number
  flakeWindowDays: number
  flakeWarnAt: number
  flakePauseAt: number
}

export interface LimitsCfg {
  graceDays: number
  penNameChangeDays: number
  deletionHoldDays: number
}

export interface ContentState {
  /** Testing only: the server has opened everything that needs a plan. */
  openPlans?: boolean
  departments: DepartmentCfg[]
  articles: ArticleCfg[]
  popular: string[]
  emergency: CrisisLine
  crisisLines: CrisisLineCfg[]
  /** When a Clinical Reviewer last checked the numbers (CRS-2, HLP-8). Null means never. */
  crisisVerifiedAt: number | null
  supportOrgs: SupportOrgCfg[]
  suggestions: ServiceSuggestion[]
  topics: string[]
  /** The languages members and therapists can choose. Admins add to it. */
  languages: string[]
  plans: PlanCfg[]
  pendingPlans: { plans: PlanCfg[]; requestedBy: string; approvals: string[]; id?: string; mine?: boolean } | null
  matching: MatchingCfg
  flags: FlagsCfg
  limits: LimitsCfg
  sessionMoney: SessionMoneyCfg
}

export interface StaffAccount {
  id: string
  name: string
  role: StaffRole
  active: boolean
  lastSignInAt: number | null
}

export type StaffChange =
  | { kind: 'add'; name: string; role: StaffRole }
  | { kind: 'role'; id: string; role: StaffRole }
  | { kind: 'active'; id: string; active: boolean }

export interface Exposure {
  /** Reveals made today. */
  count: number
  /** Reveals since the last break. */
  sinceBreak: number
  /** While this is in the future, the reviewer is on a break and can't reveal. */
  breakUntil: number | null
}

export interface WellbeingCfg {
  dailyLimit: number
  /** Suggest a break after this many reveals in a row. */
  breakEvery: number
  breakMinutes: number
}

export interface RotaWeek {
  weekStart: number
  heavy: string[]
}

/** Where to go after signing in: signed in, or on to the next registration step. 'redirecting' means the browser page is leaving for Google. */
export type SignInNext = 'trust-device' | 'consent' | 'register' | 'apply' | 'reauth-ok' | 'linked' | 'portal' | 'admin' | 'mobile-app' | 'redirecting'

// ---------- watch (podcast video episodes) ----------

/** A published episode, as a member sees it. */
export interface Episode {
  id: string
  title: string
  blurb: string
  durationSec: number | null
  publishedAt: number
  /** A short-lived picture link. Null when the episode has no picture. */
  posterUrl: string | null
  /** How many members liked it. Dislikes are never shown to members. */
  likes: number
  comments: number
  /** This member's own reaction: 1 like, -1 dislike, 0 none. */
  myReaction: -1 | 0 | 1
}

/** What a member needs to play one episode. The video link stops working after a couple of hours. */
export interface EpisodePlay {
  title: string
  blurb: string
  durationSec: number | null
  videoUrl: string
  posterUrl: string | null
  likes: number
  comments: number
  myReaction: -1 | 0 | 1
}

/** A comment under an episode. */
export interface EpisodeComment {
  id: string
  authorName: string
  authorAvatar: AvatarKind
  /** An opaque key for the author ("me" for this member), so the pen name can be tapped for the light card. */
  authorKey: string
  text: string
  at: number
  mine: boolean
}

/** An episode as staff see it, published or not. */
export interface StaffEpisode {
  id: string
  title: string
  blurb: string
  status: 'draft' | 'published'
  durationSec: number | null
  sizeBytes: number | null
  publishedAt: number | null
  createdBy: string
  createdAt: number
  likes: number
  /** Only staff see this. */
  dislikes: number
  comments: number
}
