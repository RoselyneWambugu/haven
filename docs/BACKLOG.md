# Echo: backlog for review

Everything that has not been built, every placeholder, and every decision still open, gathered in one place from the PRD build notes and the README. It is for a regular review: for each item, choose **Build**, **Defer** or **Drop**, and give it a priority.

Last updated at PRD v0.38 (backend slices 1 to 6, accounts and privacy, peer matching and chat, the forum and support spaces, plans and billing, the member's side of therapists and sessions, and the therapist portal, are built on Supabase; the rest of the mobile app, therapist portal and admin dashboard are built on a mock backend that lives on the device).

**How to read it.** *Source* is the PRD version whose build notes mention it, and a requirement ID where there is one. *Needs* says what blocks it: a decision, a provider, or just build time.

---

## 1. Needs a real service (the demo simulates these)

| # | Item | Source | Needs |
|---|---|---|---|
| S-01 | The rest of the real backend. **Accounts and privacy (v0.33), peer matching and chat (v0.34), and the forum and support spaces (v0.35) are built** (`docs/BACKEND.md`). Group chats (v0.49) and the admin data are also built. Still on the device mock: therapist appeals, AI flags | v0.8 | Next slices; decision D6 (encryption and retention) |
| S-02 | Real SMS one-time codes for sign-up and sign-in (the backend is ready; it uses test numbers with fixed codes until a provider is chosen) | v0.8, D51 | SMS provider; D44 (SMS cost) |
| S-03 | Real M-Pesa and card payments, refunds, reconciliation. The server side is ready (orders, plan, `confirm_payment` for a provider's webhook); no provider is connected, and payments work only for listed test numbers | v0.8, D51 | Payment provider and an edge function for its webhook; D2, D3 |
| S-04 | Real push notifications, and SMS and email delivery (NTF-1) | v0.19 | Push, SMS and email providers |
| S-05 | Real voice and video calls | v0.8, D40, D51 | Call provider that works on mobile data in Kenya |
| S-06 | Real therapist sign-in and document upload (licence, ID, certificate) | v0.9 | Backend; secure document storage; D33 |
| S-07 | Single sign-on and a real second-factor enrolment for staff | v0.14 | Identity provider |
| S-08 | Booking confirmations and receipts by email | v0.19 | Email provider |
| S-09 | Statements and receipts as PDF (therapist earnings) | v0.9 | Build time |
| S-10 | Real release builds, app-store listing and billing-rule check (BIL-10) | D50 | Store accounts; D9 |

## 2. Placeholders waiting for a decision

| # | Item | Source | Needs |
|---|---|---|---|
| P-01 | Plan prices and entitlements show blank until "sample prices" is on | v0.8 | D2 |
| P-02 | Therapist fee is a 15% placeholder | v0.9 | D3 |
| P-03 | Crisis numbers and support organisations are unverified | v0.8 | D29 (who verifies, how often) |
| P-04 | Reveal limit of 20 a day and a 30-minute break-glass window | v0.10 | D27 |
| P-05 | Minimum of 10 reviews before a therapist rating shows | v0.20 | Decision |
| P-06 | Grace period of 7 days after a plan lapses | D26 | Decision |
| P-07 | Account deletion holding period of 14 days | D34 | Counsel |
| P-08 | A reply to a therapist appeal within 72 hours | v0.24 | Decision |
| P-09 | Staff wellbeing line number is a placeholder | v0.14 | Number |
| P-10 | Number of places in group chats | v0.29, v0.31 | Decision |
| P-11 | Real therapist photographs (illustrated placeholders today) | D49 | Consent and licensing |

## 3. Member app

| # | Item | Source |
|---|---|---|
| M-01 | Reporting one chosen message instead of the latest few | v0.18 |
| M-02 | Reporting a therapist from a chat when there is no session | v0.21 |
| M-03 | Telling a member the outcome of a concern in more detail than "action was taken" (a deliberate limit; confirm it) | v0.22 |
| M-04 | Notification settings per conversation | v0.19 |
| M-05 | A Help centre link before sign-in (it needs an account; only urgent help is open signed out) | v0.17 |
| M-06 | Dark mode | D46 |
| M-07 | Neutral app name or icon (discreet mode) | D43 |
| M-08 | A "help me choose a therapist" questionnaire | D37 |
| M-09 | Per-post setting to turn replies off | v0.26 |
| M-10 | Replies to a member's comments, and replies from several different people to one post | v0.26 |
| M-11 | Pricing and outcome claims on the landing page (not approved) | v0.17 |
| M-12 | A free trial or free taste, since the whole platform needs a plan (decide; none built) | v0.32 |
| M-13 | Different plans unlocking different things (every plan unlocks everything today) | v0.32 |
| M-14 | A real backend must enforce the plan check for reading the community. **Done at v0.36**: the server enforces the plan for matching, chat, the community and spaces | v0.32 |

## 4. Community: forum and support spaces

| # | Item | Source |
|---|---|---|
| C-01 | Admin screens to create or edit spaces (they are defined in code) | v0.28 |
| C-02 | A therapist's view of a space's reports | v0.28 |
| C-03 | Pinned posts that the leading therapist can edit | v0.28 |
| C-04 | Member counts for spaces (held back so a small space cannot point at a few people) | v0.28 |
| C-05 | Content-note wording for trauma spaces | v0.28, D32 |
| C-06 | Hiding a therapist's forum replies when they are suspended | v0.23 |

## 5. Group chats and chat rules

| # | Item | Source |
|---|---|---|
| G-01 | A screen for staff to pick and remove a single line from a group chat (a facilitator can already remove lines from the portal) | v0.63 |
| G-03 | Repeating weekly series | v0.29 |
| G-05 | A staff list of who signed up (only the count shows) | v0.31 |
| G-06 | A script beyond the leader's welcome for staff-scheduled chats (a real service has real people) | v0.31 |
| G-07 | Group chats for sensitive spaces such as domestic violence | v0.29 |
| G-08 | Whether group chats count towards the five open chats (they do not today) | v0.29 |
| G-09 | A way for someone removed from a group chat to ask for a review | v0.32 |

## 6. Therapist portal

| # | Item | Source |
|---|---|---|
| T-01 | The on-call clinical lead's own side of a concern a therapist raises | v0.9 |
| T-02 | A page for a therapist to see their own ratings (aggregate only) | v0.20 |
| T-03 | Appealing a licence-verification rejection | v0.24 |
| T-04 | A second appeal after an outcome | v0.24 |
| T-05 | Telling a therapist by message when an outcome or a reason arrives | v0.23, v0.24 |
| T-06 | Moving a suspended therapist's existing clients to someone else | v0.23 |
| T-07 | A suspension that ends on a date, and a pause that lifts on its own | v0.22, v0.23 |
| T-08 | An independent panel for suspensions | v0.24 |
| T-09 | A mobile app for therapists (web first) | D23 |

## 7. Admin dashboard

| # | Item | Source |
|---|---|---|
| A-01 | Replying to, tagging or assigning member feedback notes | v0.16 |
| A-02 | A staff view of ratings per therapist beyond the roster summary | v0.20 |
| A-03 | Hiding a rating that falls below a quality threshold | v0.20 |
| A-04 | A therapist's full strike and report history beyond the earlier-report count | v0.18 |
| A-05 | A reviewer rota for the support directory, and department-level staff accounts | v0.12 |
| A-06 | Shift scheduling beyond the weekly heavy-queue rota | v0.14 |
| A-07 | The weekly pilot review pack, and consent controls for non-essential analytics | v0.10 |
| A-08 | Real data behind Analytics (the figures are generated, except AI-flag and appeal figures) | v0.10 |
| A-09 | NPS and CSAT, and willingness-to-pay findings (no source yet) | v0.10 |
| A-10 | Staff accounts and permissions: roles are demo identities | v0.14 |

## 8. Safety and moderation

| # | Item | Source |
|---|---|---|
| X-01 | AI moderation (the demo uses keyword rules; the AI flags are sample data) | D1 |
| X-02 | Clinical crisis protocol, SLAs and on-call lead staffing | D8, D31 |
| X-03 | Moderation tuned and tested for Kiswahili and Sheng | SAF-10, D52 |
| X-04 | A real snapshot store and retention rules (the demo keeps snapshots on the device) | D6 |
| X-05 | Live moderation of voice and video, and consent-based review of reported calls | D19 |

## 9. Brand and web

| # | Item | Source |
|---|---|---|
| B-01 | Replace the redrawn logo with the original file if an exact match is needed | v0.30 |
| B-02 | A wordmark lockup with the word "echo" in the logo files | v0.30 |
| B-03 | Print and app-store listing artwork | v0.30 |
| B-04 | Real photography on the landing page (drawn scenes today) | D45 |
| B-05 | Kiswahili translation of the app (removed; English only) | D52 |

## 10. Quality and engineering

| # | Item | Source |
|---|---|---|
| Q-01 | Test on real phones and in Expo Go beyond a first look: keyboard, scroll, low-end Android, performance | v0.27 |
| Q-03 | Accessibility review with real users (screen reader, large text, reduced motion) | all |
| Q-04 | Security review before any real data: the mock backend, device storage and demo hooks are not safe for real use | v0.8 |
| Q-06 | Server list of common names for pen names (the server checks only the member's own name; the app has a names list) | v0.33 |
| Q-07 | Account deletion after the holding period, and "sign out everywhere" on the server (both are only recorded today) | v0.33 |
| Q-08 | Break-glass staff access to private identities (D27) | v0.33 |
| Q-09 | Real-time delivery of messages (the app asks every 3 seconds today) | v0.34 |
| Q-10 | Staff screens that read reports from the server (`private.reports`) and the "felt heard" answer saved on the server | v0.34 |
| Q-11 | Server check of the plan for matching, chat and community (M-14), once billing is on the server | v0.34 |
| Q-12 | A staff review queue for held posts. Until it exists, held posts go live after 15 seconds on the server, which is not a real check | v0.35 |
| Q-13 | Therapist replies in the forum and spaces, and the leading therapist's view of a space, once therapist accounts are on the server | v0.35 |
| Q-14 | Hiding or removing posts and comments after a report (staff action), and a ban on a member from posting | v0.35 |
| Q-15 | Automatic renewal (charging again at the end of a period) and a reminder before it, once a provider is connected | v0.36 |
| Q-16 | Remove the test-payment list (`private.payment_test_phones`) and the simulated payment before real members are charged | v0.36 |
| Q-17 | Therapist session payments through the server. **Done at v0.37** (same orders as plans; a provider is still needed) | v0.36 |
| Q-18 | Therapist accounts and the portal on the server. **Done at v0.38** (sign-in by phone, inbox, sessions, notes, hours, time off, forum replies, concerns, payout) | v0.37 |
| Q-19 | Real therapist onboarding and verification in place of the six sample therapists (`is_demo`) | v0.37 |
| Q-20 | Pause and time off are on the server (v0.38). Still to do: moving a suspended therapist's clients to someone else | v0.37 |
| Q-21 | Reporting a therapist from a chat when there is no session (M-02) on the server | v0.37 |
| Q-22 | Late-change charges and refunds for cancelled sessions (the flag is kept; nothing is charged or refunded yet) | v0.37 |
| Q-23 | Remove the old unused function `private.apply_paid_order` (replaced by `settle_order`) | v0.37 |
| Q-24 | ~~An admin screen to link a therapist to a phone number~~ done in v0.40 (Therapists module). Approving a new therapist is still to do | v0.38 |
| Q-25 | The clinical lead's side of a concern a therapist raises, and the clinical reviewers' queue for session reports (both are stored; nothing reads them) | v0.38 |
| Q-26 | Enforce "new clients a week" for a therapist (it is stored, not enforced) | v0.38 |
| Q-27 | Therapist applications, licence upload and checks, and appeals on the server (still mock) | v0.38 |
| Q-29 | ~~An Admin screen to add and link staff~~ done in v0.41. Two-person approval is done for staff changes (v0.43), strike-policy changes and break-glass (v0.44). The first Admin is created with a setup code (v0.42) | v0.39 |
| Q-30 | Dashboard modules still on the mock: analytics, resources, configuration, wellbeing and rota, billing and refunds, feedback, group chats, AI flags, therapist applications | v0.39 |
| Q-31 | ~~Break-glass access to a private profile on the server~~ done in v0.44. The member is not told; a notice after the fact is not built | v0.39 |
| Q-32 | Hide a reported comment, and tell the reporter the outcome of a report | v0.39 |
| Q-42 | Replace the pattern rules with a real model (decision needed on consent for sensitive text and where it runs; PRD SAF-8 forbids sending text outside) | v0.50 |
| Q-43 | Send licence reminders by SMS or email, not only in the portal (needs a provider); renewal with an uploaded certificate | v0.52 |
| Q-41 | Run `supabase/group_chat_cleanup.sql` in the SQL editor so ended group chats are deleted after 24 hours. Also: group chats don't yet send push reminders from the server, and the facilitator can't remove a single message (G-01) | v0.49 |
| Q-44 | Run `supabase/account_deletion_cleanup.sql` in the SQL editor so requested deletions happen. Decide: how long payment records must be kept | v0.55 |
| Q-48 | Push notifications to a locked phone (an Expo push token per device, sent by the server); delivery receipts for SMS; add the Africa's Talking secrets and test in the sandbox before launch | v0.59 |
| Q-49 | A second factor for staff who sign in with an email and password; merging two accounts that were already made separately, changing a password while logged in, and joining a phone account and a Google account that belong to one person | v0.66 |
| Q-50 | Session alarms: test on real iPhones and Androids (Expo Go and a build); ask for Android's exact-alarm permission so alerts land to the minute; a server push as a backup when the phone has lost its scheduled alerts (Q-48); alarms for a closed web page need push | v0.72 |
| Q-51 | Group chats: let the leading therapist propose a room size (clinical reviewers approve); a way to appeal a removal from a room; push or SMS to say a search found no one | v0.74 |
| Q-52 | Group chat titles: make the list of clinical words editable in Configuration; a second person approves a new room's title before it is shown | v0.75 |
| Q-53 | Gossip: edit the safe-word list in Configuration; a moderator queue that shows gossip reports first; more reactions than “Heard it”; hide a gossip post once it has several reports until a moderator looks | v0.78 |
| Q-54 | Events: a push or text to a therapist when a proposal is decided; let staff move an event to a new time and tell interested members; a second reminder ten minutes before; places and sign-up for small events | v0.81 |
| Q-55 | Polls: the asker closes a poll early; choose more than one answer; a longer or shorter run time; hide a reported poll once several people report it | v0.82 |
| Q-56 | Edit profile: a confirmation link for a changed contact email; a list of past changes the member can read; a request to change date of birth that a reviewer approves with proof | v0.83 |
| Q-57 | Languages: hide a language from new choices while keeping it for people who have it; rename a language; show members how many people speak each language before it is added | v0.84 |
| Q-58 | Trending and search: search older posts on the server without logging what people type; trending by topic; a “most reacted” sort in the Feed that uses the same rule; tune the numbers (minimum reactions, fade) once there is real traffic | v0.85 |
| Q-59 | Session money: consider requiring a second Admin for changes to the session money numbers; a refund the member can follow from their payments screen; the therapist's own view of their missed-session count and standing; an automatic no-show for a client who never joined, when the therapist forgets to wrap up | v0.94 |
| Q-60 | Phone push when Echo is closed for new messages, community replies and plan notices: a push service (Expo push tokens saved per device, a sender on the server that respects the member's switches, quiet hours and lock-screen privacy), and a development build rather than Expo Go for testing | v0.97 |
| Q-61 | Calls: test with real people on real phones (camera and microphone permission prompts in the web view on iOS and Android, a weak network, the phone locking mid-call); a development build with Daily's own SDK for better audio routing and picture-in-picture; a "your therapist has joined" signal in the app before the member opens the call; a switch for voice like the one for video | v0.98 |
| Q-62 | Sign-up: remember the M-Pesa number after the first payment (and let a member save or change it in Settings); an email code instead of a link for confirming the address, so it works on a different device from the one that signed up; turn off phone sign-up on the server so a stray phone code can't create an auth account; let a member add a phone number later (Settings, Sign-in methods) for text reminders | v1.00 |
| Q-63 | Group chats led by therapists: staff are not told when a therapist schedules a room (it shows in the audit log and the Group chats list only); consider a review step for a therapist's first room, and a monthly cap alongside the 3-at-once cap |
| Q-64 | Post screening follow-ups: hold comments automatically (a comment has no “held” state yet); a Configuration screen for the hold score and the report count (today set in the server's config, key `screening`); an AI second check for posts the keyword scanner is unsure about (needs an AI provider key entered by the owner, and the post text goes to that provider, so it needs the owner's privacy sign-off) |
| Q-65 | Removing content: staff can only reach a post or comment through a case or the held-posts list (there is no way to browse the forum as staff and remove something nobody reported); an appeal screen that shows the removed text; removal of a therapist's comment through the clinical process |
| Q-66 | **AI second check for posts (on hold, owner's decision).** An AI model reads posts the keyword scanner is unsure about, to catch cruelty or tone the keywords miss, and feeds the same hold-and-review queue (Q-64). Waiting on the owner for: (1) which AI provider, (2) an API key entered by the owner in the Supabase dashboard as a secret (never in chat or code), and (3) sign-off on privacy, because post text would be sent to that provider (pen names and account details left out). Build it so nothing is sent until the key is set, and so a failure of the provider never blocks posting |
| Q-67 | Watch follow-ups: resumable uploads with a progress bar (today one upload that must finish in one go, so a dropped connection starts again); automatic compression or several quality levels for slow phones; captions or a transcript; series and seasons; a notification when a new episode is published; remembering where a member stopped; view counts in Analytics; moving the files to a video host if streaming costs grow (see LAUNCH.md); a native-phone check of the player on real devices |
| Q-68 | Watch reactions follow-ups: replies to a comment; a sort for comments (newest, most liked); staff view and remove an episode's comments without a report (today only through a case); use of dislikes in Analytics; hide the floating Help button while the keyboard is open on every screen (today it is only left off the message, call and payment pages) |
| Q-69 | Filter dropdown and group chat reminders follow-ups: the dropdown on lists that have no sort or filter today (Chats, My sessions, Help, support spaces, events); the “alert when it begins” choice is kept on the phone only, so it does not follow a member to a new phone; the floating Help button can sit over a switch or button at the right edge of a page (hide it while scrolling, or let the member move it) |
| Q-70 | Polls on posts follow-ups: add a poll to a post after it is published (today only when writing it); posts with a poll also listed in the Polls tab; a poll on a support-space post; the asker closes it early | v1.15 |
| Q-71 | The latest talk in the feed: the kept-kind note takes a lot of room at the top of the Feed (make it shorter or collapse it once read); a way to see only the latest talk without the topic filter; staff screens and audit text still say gossip | v1.16 |
| Q-72 | Real pictures: swap the drawn stand-in pictures for licensed photos (Home, community topics, Watch posters), and let therapists upload their own portrait from the portal (with review) | v1.17 |
| Q-73 | An optional date strip on My sessions; picture headers inside individual portal and staff pages (the frame, panels, notes and sign-in pages already have the new look) | v1.19 |
| Q-74 | Push notifications for tags (today they appear in the app's notification list when the app syncs); a tagged person who has left the conversation; letting staff see a comment's dislike count in a case | v1.20 |
| Q-47 | Pay therapist payouts through M-Pesa B2C; card payments; add the M-Pesa secrets and test in the sandbox before launch | v0.58 |
| Q-46 | Pay therapists through a payment provider instead of by hand; tax on earnings | v0.57 |
| Q-45 | Run `supabase/document_retention_cleanup.sql` in the SQL editor so verification documents are removed 12 months after their decision (kept 12 months, decided). Also: virus scanning of uploads; letting a person remove a file they sent | v0.56 |
| Q-39 | Licence-expiry reminders and a check on the regulator's register; therapist appeals on the server | v0.47 |
| Q-37 | Let staff see closed tickets and search them; today only open and replied ones are listed | v0.46 |
| Q-35 | Track installs and directory views for analytics, and history for events before v0.45 | v0.45 |
| Q-33 | A break from reviewing (the 20 a day limit is enforced; breaks are not), and heavy-queue rota that rotates by itself | v0.39 |
| Q-28 | Pay therapists: statements and payouts are worked out in the app from finished sessions; nothing is paid out | v0.38 |

---

## 11. Decisions still open

The full list of numbered decisions is in PRD section 14.1. These are the ones raised while building that are still open:

1. Should there be a free trial or a free taste before the plan is needed? (M-12)
2. Should deletion run on a rolling clock from the start of a chat (as built), or on a fixed day, such as every Monday for therapist chats?
3. Is the minimum number of reviews before a therapist rating shows right at 10? (P-05)
4. What does "available now" mean for therapists: today a session could start within 15 minutes, and "within the hour" means 60 minutes.
5. How many places per group chat, and should a therapist have a daily cap even though there is no weekly limit? (P-10)
6. Who verifies crisis lines and how often? (D29, P-03)
7. Content-note wording and veil for sensitive posts. (C-05, D32)
8. Can a person removed from a group chat appeal? (G-09)

## 12. Decided, for the record

- The backend is the Supabase project `haven`; the first slice is accounts and privacy; SMS uses test numbers until a provider is chosen (v0.33).

- The app is in English only (D52).
- Member app technology is React Native with Expo (D50).
- Support spaces are topic-scoped forums, not live chat (v0.28).
- Timed, facilitated group chats are in scope; open-ended live group chat is not (v0.29).
- Any verified therapist may lead a group chat, and there is no weekly limit (v0.31).
- Chats are deleted 24 hours after they start unless reported; five open peer chats and one therapist at a time (v0.29).
- The whole platform needs a paid plan: the community, support spaces, group chats and booking, as well as peer chat. Urgent help, the help centre, settings, billing and browsing the therapist directory stay free (v0.32).
- Moderators can remove people from a group chat but cannot schedule or cancel one; no emergency cancel (v0.32). Therapists schedule, edit and cancel the rooms they lead (v1.02).
- Peer chats are deleted daily and therapist chats weekly, unless reported (v0.32).
