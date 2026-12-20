# Changelog

All notable changes to this project. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Fixed

- **The SBOM attached to each GitHub release lists what an install brings in.** It listed this repository's development dependencies too (over 400 packages, where an install brings in `zod`). The npm package itself isn't affected.

## [1.8.4] - 2026-12-15

Large backlogs at several apps, or at apps frozen for a decommission, no longer hold up the rest, and a decommission's preview stays within D1's query limit for targets with many groups.

### Fixed

- **Large backlogs at two or more targets no longer hold up the rest.** A run gave each target up to half its batch, so two targets with large backlogs (two organizations' first syncs, two slow apps) filled every run between them, and a third target's jobs, a deactivation among them, waited until one backlog was nearly gone. A run now shares its batch evenly between the targets with jobs due. Looking further was decided by that half too: a run looked past two targets at most, never past many smaller backlogs whose jobs came in turn, and past a target that could have taken more, which could leave the batch short. It now looks past every target with more due than it got, up to four times. Alone, a target still fills the batch.
- **A target frozen for a decommission no longer holds up the rest.** Its jobs stayed due, and a scheduled run neither delivered them nor set them aside, so frozen backlogs larger than a run looks at (several of them, or one behind many frozen targets) filled every look of every run, and jobs at other apps behind them never went. A run now sets a frozen target's due jobs aside for 15 minutes at a time, as a single delivery already did; they go within about 15 minutes of the mark being removed.
- **A decommission's preview takes a few queries for its groups, not one each.** Since 1.8.3, `preview: true` read the links of each group separately, so a target with around 1,000 groups went past D1's 1,000 queries an invocation. They're now read 50 groups at a time, about 11 queries per 500 groups as for accounts (more if targets at other apps have groups with the same ids, which are read too); `shared` is `null` past 10,000 groups, as past 10,000 accounts.

## [1.8.3] - 2026-12-10

Deleting a user no longer hangs on SQLite with Better Auth 1.7.28 or later, and a large backlog at one app no longer holds up the others.

### Changed

- **A 501 from a target now says why.** From Better Auth 1.7.21, a Better Auth app whose database has no transactions (D1, for one) starts, but answers 501 to every SCIM request; before, it didn't start. A 501 is still retried, like other problems the app's host has to fix, so queued changes go through once it's fixed. Its error now says the app doesn't support the request, and gives the Better Auth case. `check` marks that case as a failure, with the fix, instead of "ServiceProviderConfig: optional", and the check route says it in its own words. [Better Auth apps](docs/better-auth-apps.md) says what such an app does.

### Fixed

- **Deleting a user no longer hangs on SQLite with Better Auth 1.7.28 or later.** From 1.7.28, Better Auth deletes a user inside a transaction, and runs the hook that notes the user's groups before the delete inside it too. That hook read through the database outside the transaction; SQLite has one connection, so the read waited for the transaction, which waited for the hook, and the delete never finished. The hook now reads through that transaction. PostgreSQL and MySQL, which give the read another connection, and D1, which has no transactions, weren't affected.
- **A `null` in an app's list no longer fails the request.** An app whose list of users or groups, or of a group's members, had a `null` entry in it made finding, listing and group updates throw a TypeError. The change was then retried until it gave up, and the check route said the request couldn't be made. Such entries are now skipped; paging still counts them, as the app does. `check` skips them too.
- **A large backlog at one target no longer holds up the others.** A run gives no target more than half its batch while others' jobs wait. It looked only at the oldest jobs, four times its batch, though: when one target had more than that queued ahead of the rest (a large organization's first sync, a slow app), every other target's jobs waited, a deactivation among them, until that backlog was nearly gone. A run now looks past a target that already has its share.
- **A decommission no longer empties a group another target at the same app still uses, when other apps share its id.** An app's ids are its own, so targets at other apps may use the same group id ("5"). The check for another target at the same app read only the first 20 links with that id, and could miss it among them. Every link is now read. The preview's shared counts had the same limit, for accounts too; they now match only the same person's accounts, and read every group link.
- **Google Workspace: a `mapUser`'s primary address stays the only primary.** The work address was always sent as primary, so a `mapUser` that marked another address primary gave Google two. The work address is now primary only when no other address is (or as the `mapUser` sets it).
- **`check --auth`: a `type` such as `toString` gets the usual message.** A name every JavaScript object has was taken for a type, and the check failed with a TypeError instead of saying which types there are.
- **Google Workspace: two roles whose group addresses come out the same both get a group.** A group's address is its externalId in lower case, with each run of characters other than letters and digits made one `-`, so roles such as `billing_admin` and `billing-admin` in one organization came out the same. The second role got no group: its job failed with a 409 that said to rename a group, which doesn't change an address ([#147](https://github.com/mmcintosh/better-auth-scim-provisioning/issues/147)). The second now gets an address made from a hash of its externalId, and is found there again; the first, and every group made before, keeps its address. With your own `google.groupEmail` such a clash is still refused, and the error now says to give the other group another address in Google, or to change `google.groupEmail`.

## [1.8.2] - 2026-11-04

Requires Better Auth 1.7.16 or later, which fixes twelve advisories published on 2026-11-03; the README's reference sections move to docs/.

### Security

- **Better Auth 1.7.16 or later is now required** (the peer range is `>=1.7.16 <1.8.0`). Better Auth 1.7.16 fixes twelve advisories published on 2026-11-03. The most serious: Expo's authorization proxy signing values it didn't issue (critical, [GHSA-4wq4-2ppv-q3hg](https://github.com/better-auth/better-auth/security/advisories/GHSA-4wq4-2ppv-q3hg)), phone numbers claimed before they're verified (high, [GHSA-q747-mqgr-4gh7](https://github.com/better-auth/better-auth/security/advisories/GHSA-q747-mqgr-4gh7)), Electron desktop sign-in returning the server secret (high, [GHSA-9p5w-h4pr-fcrc](https://github.com/better-auth/better-auth/security/advisories/GHSA-9p5w-h4pr-fcrc)), and, on MySQL with `generateId: "serial"`, a sign-in handed another user's session (medium, [GHSA-48c2-w96j-mv3m](https://github.com/better-auth/better-auth/security/advisories/GHSA-48c2-w96j-mv3m)). The others cover OAuth email verification, revoked sessions, Email OTP, email-change links, organization owner invitations, admin phone changes, Stripe and passkeys. None of the fixes is in this plugin's code (it already trims and splits organization roles as 1.7.16 now does), though on MySQL with serial IDs its own records were written through the affected adapters too. The app it's installed in may use any of these features, so the plugin no longer accepts the vulnerable versions. Upgrade Better Auth, and any `@better-auth/*` packages you use, along with this release; see [Better Auth's advisories](https://github.com/better-auth/better-auth/security/advisories).
- **The Workers example's lockfile has Better Auth 1.7.16.**

### Documentation

- **The README is short again.** Its reference sections moved unchanged to pages under [docs/](docs/) (targets, users and attributes, groups, monitoring, how it holds up, apps, Google Workspace, Entra ID, webhooks, organizations' own targets, retiring an app, databases and runtimes), linked from a table in the README. Headings and the feature list lost their emoji, and links into the old sections point to the new pages.
- **MongoDB and unique keys.** Better Auth's MongoDB adapter doesn't make the unique keys declared on single fields, so on MongoDB two of the plugin's jobs, links or group links can share a key, and two decommissions a target. The [Databases and runtimes](docs/databases-and-runtimes.md) page now says how the plugin copes and what you may notice: a user listed or counted twice by `scimProvisioningFailures` and `scimProvisioningStatus`, `onFailure` called by two servers at once for a target's first credentials alert, a decommission started twice at the same moment recorded twice.

## [1.8.1] - 2026-10-24

A security fix: a target update's settings are size-checked before they're parsed (GHSA-mrhx-c7xc-m3w5), and zod 4.6.6 or later is required.

### Security

- **A target update's settings are size-checked before they're parsed** ([GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5), zod to 4.6.5): zod recorded a problem for every bad value in an array, so a `targets/update` with a huge `roleGroups` of bad values could run the server out of memory. Only someone allowed to change an existing target could send one. Creates were already size-checked first (16 KB); updates now are too, so this holds whatever zod the app has.
- **zod 4.6.6 or later is now required** (`^4.6.6`): 4.6.6 fixes the advisory, checking an array's length before its values. Update zod if your lockfile holds an older one.
- **A stored target's `roleGroups` lists at most 1,000 roles.**
- **The Workers example's lockfile has zod 4.6.7.**

## [1.8.0] - 2026-10-23

A registry create that's safe to retry (requestId), a create answered 202 (RFC 9967) retried rather than failed, SCIM's names read in any case, the user's photo and the rest of RFC 7643's single-valued attributes, and indexes declared in the schema (migrate after upgrading).

**Migrate after upgrading** (`npx auth migrate`, or regenerate your ORM's schema) to add three indexes. Nothing breaks before you do: Better Auth doesn't check indexes, and the plugin works without them, only slower (the audit history) or without the guarantee that two identical creates at once make one target (`requestId`). MongoDB's adapter makes them itself, on first use (the first write after the upgrade waits while it indexes what's there). In SQL (MySQL: backticks for the double quotes):

```sql
-- With `registry`: the target id's uniqueness, as an index MongoDB's adapter also makes.
CREATE UNIQUE INDEX "scimProvisioningTarget_targetId_unique_idx" ON "scimProvisioningTarget" ("targetId");
-- With `audit`: one target's or organization's events, newest first, without sorting them all.
CREATE INDEX "scimProvisioningAuditEvent_targetId_key_idx" ON "scimProvisioningAuditEvent" ("targetId", "key");
CREATE INDEX "scimProvisioningAuditEvent_organizationId_key_idx" ON "scimProvisioningAuditEvent" ("organizationId", "key");
```

If you added 1.7.0's two audit indexes by hand (`scimProvisioningAuditEvent_targetId_key` and `scimProvisioningAuditEvent_organizationId_key`, or MongoDB's `{ targetId: 1, key: -1 }` and `{ organizationId: 1, key: -1 }`), drop them after migrating: these replace them.

### Fixed

- **A create answered 202 (RFC 9967) no longer fails the user's job**: RFC 9967 (May 2026) lets an app accept a slow request and do it later, answering 202 with no body, even to a client that didn't ask. A create answered so was taken as "no id" and failed. It's now retried, and a retry of a create of ours that's pending (a 202, or a reply lost) looks for the account or group first, so it's linked, not made twice; an app that says it exists but can't show it yet is asked again. A 202 that gives the new id is taken as made.
- **Attribute names in any case** (RFC 7643 section 2.1): an app answering `resources`, `totalresults`, `ID` and so on was taken as not answering SCIM lists; it's read like any other.

### Added

- **Indexes declared in the schema** (see above): the audit history's two (which 1.7.0's README had you add by hand), and the target id's uniqueness at table level, so MongoDB enforces it too.
- **A registry create that's safe to retry (`requestId`)**: `targets/create` (and `auth.api.scimProvisioningCreateTarget`) takes an optional `requestId`. The target's id is derived from it and the organization, so a create sent again after a timeout, or twice at once, makes one target; the repeat answers with it (`replayed: true`), recording nothing again (it queues the organization again, as one job, in case the first create was cut short). A repeat asking for anything else, or after the target was changed, or removed (while `audit` still has its events), is refused (409). Nothing new is stored: no new column or setting (one new index, above).
- **The user's photo, and the rest of RFC 7643's single-valued user attributes**: `attributes` can also name `photo` (sent as `photos`, type `photo`: Better Auth's own `image` is `{ photo: "image" }`), `nickName`, `profileUrl`, and `middleName`, `honorificPrefix` and `honorificSuffix` (in `name`). Only when named, so nothing new is sent on upgrade; the photo and profile URL only as https URLs (others are left out and logged); each cleared when empty. SCIM apps and webhooks only. `ScimUser` gains `photos`, `nickName`, `profileUrl` and the three name parts.
- **`check` reports RFC 9865's paging and RFC 9967's asynchronous requests** when the ServiceProviderConfig gives them, and says when a create is answered 202.

## [1.7.0] - 2026-10-23

A decommission's preview says how many accounts and groups it will leave on; roles warn past a user's first 1,000 organizations; and how to index a long audit history.

### Added

- **A decommission's preview says how many accounts and groups it will leave on**: `preview: true` (on `scimProvisioningDecommission` and the registry's `targets/decommission`, for a purge too) gains `shared: { accounts, groups }`, those of its counts that another target still in use at the same app shares, and so are left there. `null` past 10,000 accounts, which aren't counted. `confirm` is unchanged.

### Changed

- **Roles**: a user in more than 1,000 organizations is logged at `warn` (the roles of those past the first 1,000 aren't sent), as groups already were, rather than cut short silently.

## [1.6.0] - 2026-10-23

An audit history of target changes, warnings before credentials expire, more of RFC 7643's user attributes with roles and entitlements, and a decommission's estimated completion and forget.

### Added

- **Audit history (`audit`)**: who connected, changed, removed or decommissioned which target, and when, kept in its own table (`scimProvisioningAuditEvent`, which exists only with the option: migrate after turning it on) and listed newest first: `auth.api.scimProvisioningAuditEvents({ targetId?, organizationId?, after?, limit? })`, and for organizations' administrators, their own organization's at `POST /scim-provisioning/targets/events { organizationId?, id?, after?, limit? }` (`auth.api.scimProvisioningTargetEvents`), removed targets included. Each event has `at`, `targetId`, `organizationId`, `actor` (`user:<id>`, `server` or `system`), `action` (`target.created`, `target.updated`, `target.deleted`, `decommission.started`, `decommission.cancelled`, `decommission.completed`, `decommission.forgot`, `purge.started`, `purge.completed`; the list can grow) and a `detail` that never holds a secret. `audit: { keepDays }` removes older events; `audit: { onEvent }` hands each one to your code as it's recorded (a SIEM, say). Exports the `AuditEvent`, `AuditAction` and `AuditOptions` types.
- **More of RFC 7643's user attributes**: `attributes` can also name `preferredLanguage`, `locale`, `timezone` and `userType` (`{ timezone: "timezone" }`), checked before they're sent (language tags; time zones the runtime knows): a wrong value is left out and logged (once an hour per target and attribute) rather than sent to be refused. `attributes: true` still reads only the eight it did, so nothing new is sent, or cleared, on upgrade; organizations' targets may name the four only if `registry.attributeFields` lists them. Entra ID gets `preferredLanguage` (never `userType`, which means member or guest there); Google Workspace none of them yet.
- **Roles and entitlements**: `roles: true` sends the user's organization roles as SCIM `roles` (at an organization's target, their roles there; elsewhere, in each organization, typed by its slug), following membership changes; `entitlements: (user) => string[]` sends what your code says as SCIM `entitlements`. SCIM apps and webhooks only. `ScimUser` gains `preferredLanguage`, `locale`, `timezone`, `userType`, `roles` and `entitlements`.
- **A decommission's estimated completion, and accounts it can't get through**: its status gains `estimatedCompletionAt` (at its pace so far, while it runs). `forget: [userId, …]` on `scimProvisioningDecommission` and the registry's `targets/decommission` (who may decommission, freshly signed in) removes this target's record of accounts the app won't deactivate (or delete), once someone has dealt with them there by hand, so it can complete: only accounts it's stuck on (their job failed or past `retry.maxAttempts`, not under way); the others come back as `skipped`. Recorded as the audit action `decommission.forgot`.
- **Credentials that expire are warned about before they do (`credentialsExpireAt`)**: a target option (and a stored target's setting) saying when its credentials expire; without it, a bearer token that's a JWT is read for its own `exp`. `scimProvisioningStatus` (and `targets/status`) shows each target's `credentialsExpireAt`. The scheduled run, after its deliveries, warns from 30 days out (at `warn`), and from 7 days out or once expired logs an error and calls `onFailure` with the new `kind: "credentials"`: once a day per target and level across every server (noted in the job table, in no target's counts). A stored target's JWT expiry is noted in its settings when its credentials are stored, so the check reads settings only. Replacing a stored target's credentials clears its expiry unless the settings give it again (or the new token carries one).

## [1.5.0] - 2026-10-23

Rate limits that hold a whole target and never count as failed attempts, with maxRequestsPerMinute pacing; and decommissioning a target: deactivate everything we made at an app before removing it, with preview, cancel, an optional purge, and the same for organizations' own targets.

### Added

- **Decommissioning a target (`decommission`)**: deactivate every account and empty every group we made at an app before removing it, which until now left them all active. The plugin option `decommission: true` adds a table, `scimProvisioningDecommission`, for its progress (migrate after turning it on). Marking a target `decommission: true` freezes it (nothing sent, changes wait); `auth.api.scimProvisioningDecommission({ targetId, confirm })` then starts it, `confirm` being the number of accounts `preview: true` reported. It deactivates, whatever the target's `deprovision`, and empties groups without removing them. The scheduled run carries it on a page at a time, sweeping for accounts written behind its walk, until nothing of ours is active there and nothing is queued or failing. `scimProvisioningStatus` shows it on each target (`decommission`: `frozen`, `running`, `blocked`, `complete` or `cancelled`, with counts). `cancel: true` stops it before it completes and switches back on those still wanted; removing the mark after it started doesn't cancel it. `failures()` gains the kind `decommission`. An account another target at the same app still has (the same person provisioned through both) is left on, and only this target's link removed; so is a group another target of the organization at the same app uses, and a purge deletes neither. A target pointed at another app after its decommission started sends nothing there in its name (`blocked`, with an error logged). Starting it again while it runs queues its next step at once. A step is a page of 50 and about 60 queries, within D1's limit per invocation.
- **Purge (`phase: "purge"`)**: after a complete decommission, delete what it deactivated: every account there except adopted ones (only ever deactivated), and the groups. Separate, later, and irreversible at most apps, so it can't be cancelled; more than 500 accounts need their number confirmed. On both the server endpoint and the registry route.
- **Drift: `ours-active`**: at a target being decommissioned, or decommissioned, an account of ours still active at the app is reported with this finding. It appears only for targets with a decommission.
- **Organizations' targets can be decommissioned too**: `POST /scim-provisioning/targets/decommission { id, phase?, preview?, confirm?, cancel? }` (`auth.api.scimProvisioningDecommissionTarget`), owners only by default (`registry.decommissionRoles`, counting only roles also in `organizationRoles`) and signed in within 15 minutes (`registry.decommissionFreshAge`, at least 60 seconds); the target must be enabled with readable credentials. Its progress is in `targets/status` as `decommission`; while one runs, or once it's done, the target can't be pointed at another app, and only those who may decommission it may disable or delete it.
- **The delete route says what it leaves behind**: `abandoned: { accounts, groups }` in its answer and its log line. `registry.deleteRequiresDecommission: true` refuses a delete that would leave active accounts, unless `abandon: true`. `POST /scim-provisioning/targets/accounts { id, after?, limit? }` (`auth.api.scimProvisioningTargetAccounts`) lists the accounts made through a target, to keep a record first.
- **`maxRequestsPerMinute`**, a target option for apps with a rate limit: requests to the app are spaced out to stay under it, one that would wait more than 30 seconds goes back in the queue (held as a 429 would be), and a scheduled run takes about a minute's worth of the target's jobs, looking past the rest, so a slow target doesn't hold up the others. Counted per server process. The `githubEnterprise` profile sets 30 (GitHub asks for at most 1,000 users an hour); set it on the target to change that. Organizations' stored targets get it from their profile.

### Changed

- **Rate limits hold the whole target, and never count as failed attempts.** An app's 429 used to hold only the job that got it, count an attempt, and after `retry.maxAttempts` make the job stuck (retried every 6 hours) and call `onFailure`. Now every queued job for that target waits for the `Retry-After` (a minute if the app gives none), no attempt is counted, and `onFailure` isn't called: a large first sync or reconcile against a rate-limited app no longer leaves jobs stuck. A job held this way shows `lastStatus` 429, and `scimProvisioningStatus` counts them per target (`rateLimited`). A `Retry-After` of 0 still waits 10 seconds; a job held for over a day is logged as an error, since the app may never let it through.
- **Google Workspace: Google's rate limits are recognised.** Google can answer 403 with `rateLimitExceeded` or `userRateLimitExceeded`; that was retried as "check the service account". It's now a rate limit, as above. `ScimError` gains `rateLimited` for such an error whose status isn't 429.

### Documentation

- **Better Auth apps: deactivation doesn't stop a new sign-in there.** `@better-auth/scim` ends a deactivated user's sessions, but the user can sign in again with any method the app offers (a password reset, a magic link, a social account). The README now shows the fix on the app's side: a `reconcileUser` hook that bans the user with Better Auth's admin plugin while no SCIM connection has them active, lifts only that ban when one does again, and leaves an admin's own ban alone. The interoperability tests pin both: without it the user signs back in, with it they're refused until reactivated.

## [1.4.0] - 2026-10-16

More attributes (title, phones, a work address), drift detection, the `check` result for the Enterprise User extension, and jobs indexed by target. Entra ID: a delete seconds after the create is checked a minute later.

### Added

- **More attributes (`attributes`)**: the job title, work and mobile phone numbers and a work address, read from user fields and sent as SCIM's `title`, `phoneNumbers` and `addresses`. `true` reads fields of those names (`title`, `phone`, `mobile`, `streetAddress`, `locality`, `region`, `postalCode`, `country`) that your users have; a map names your own. An empty field clears the attribute at the app (a PUT leaves it out; a PATCH removes it by path). Entra ID gets `jobTitle`, `businessPhones`, `mobilePhone` and the address fields; Google Workspace the primary organization's title, `phones` and `addresses`, touching only what the target names and keeping an admin's other entries (one primary per list, ours when we send one). A `mapUser` that sets one of these itself takes precedence, at Google and Entra too. Webhooks get the same object. Organizations' stored targets can set it, reading only the fields the host allows (`registry.attributeFields`; by default the attribute names, resolved against the fields your users have, so `attributes: true` passes a narrowed list that covers them). Hosts with `registry`: on upgrade, organizations' targets may read those eight fields by default; set `registry.attributeFields` if any of them means something else in your user model. `ScimUser` gains `title`, `phoneNumbers` and `addresses`; exports the `AttributeFields` and `ScimAddress` types.
- **Drift detection (`scimProvisioningDrift`)**: reads a target's own list of accounts, a page at a time (`targetId`, `limit`, then `after: next`), and reports each one that isn't as we'd have it, with a `finding`: `unmanaged` (no link here and not our externalId: made by hand, or by another tool), `unlinked` (our externalId for a user here, but no link) or `mismatch` (deactivated or renamed at the app, or still active though the user was deleted here), with the account's ids and what to do. Reported, never changed. SCIM apps (paged by cursor or index), Google Workspace and Entra ID can be listed; a webhook receiver can't. Organizations' administrators get it for their own stored targets: `POST /scim-provisioning/targets/drift { id, after?, limit? }` (`auth.api.scimProvisioningTargetDrift`), with failures said in broad terms, as the check route does.
- **`check` reports the Enterprise User extension**: a new result, `enterprise-user`, says whether the app advertises it (its `/ResourceTypes` User type's extensions, or its `/Schemas`), so you know before setting `enterprise`. An app with neither endpoint gets "can't tell". Read-only: the test user isn't sent the extension. `checkScimTarget` returns it too, before the test user's results; code that switches over `CheckId` should handle a value it doesn't know, as [versioning](docs/versioning.md) says.

### Changed

- **Jobs are indexed by target.** A target's scheduled runs, its status counts and removing a target read its jobs by `targetId`, which scanned the whole table. New installs get the index from the migration; `npx auth migrate` doesn't add it to an existing table, so add it by hand if you like: `CREATE INDEX "scimProvisioningJob_targetId_idx" ON "scimProvisioningJob" ("targetId");` (the Workers example's `0004` migration does). No column changes.

### Fixed

- **Entra ID: a delete seconds after the create could leave the account live.** Graph can answer 404 to a delete of an account made moments earlier, with the lookup by immutableId not finding it yet either (found live). The link was dropped as gone, and the account stayed, active. Now a delete's 404 ends the link only at the check a minute later that follows every delete at Entra, which deletes again if the account is there.

## [1.3.0] - 2026-10-14

Microsoft Entra ID (Microsoft 365) as a target: users through Microsoft Graph, linked for federated sign-in through better-auth-saml-idp, verified live.

### Added

- **Microsoft Entra ID targets (`type: "entra-id"`)**: users created, updated, disabled and deleted in Entra ID (Microsoft 365) through Microsoft Graph, signed in with an app registration's client credentials (`entra: { tenantId, clientId, clientSecret }`, with the Graph application permission `User.ReadWrite.All`).
  - Each user's `onPremisesImmutableId` is our user id, which Entra matches a federated sign-in's NameID against: with better-auth-saml-idp as the domain's identity provider, a provisioned user signs in at once. No password is set on a federated domain; on a managed one, a random one nobody knows.
  - Deprovisioning disables the account and revokes its sessions. With `deprovision: "delete"`, the user goes to the recycle bin, never purged, and a user back within 30 days is restored.
  - An admin's disabling isn't undone by other changes; only the plugin's own is.
  - `adopt` is off by default, as for Google Workspace.
  - Enterprise User attributes go to `employeeId`, `department`, `companyName`, `employeeOrgData` and the `manager`.
  - Graph's lag after a write (a new user 404s by id for seconds; a deleted one still reads as live) is retried, and a create whose reply was lost finds the account by its immutableId instead of making another.
  - A minute after disabling or deleting a user, their job comes back and checks that Graph has it: a disable or delete Graph answered as done but dropped (found live) is sent again until it shows.
  - National clouds: the token's scope follows `url`, or set `entra.scope` behind a proxy.
  - Verified live in a test tenant (`test/live/entra-id.test.ts`).
  - Users only, and only in code, for now: groups and stored (`registry`) Entra ID targets aren't supported yet.
  - Exports the `EntraIdTarget` type.

## [1.2.1] - 2026-10-13

Requires Better Auth 1.7.7 or later, which fixes a critical Magic Link account takeover; no other changes.

### Security

- **Better Auth 1.7.7 or later is now required** (the peer range is `>=1.7.7 <1.8.0`). Better Auth 1.7.7 fixes a critical Magic Link account takeover ([GHSA-965c-763c-88jm](https://github.com/better-auth/better-auth/security/advisories/GHSA-965c-763c-88jm)). This plugin doesn't use Magic Link, but the app it's installed in may, so the plugin no longer accepts the vulnerable versions. Upgrade Better Auth along with this release; see the advisory for apps that share verification storage between servers.

## [1.2.0] - 2026-10-08

Enterprise User attributes (employee number, cost center, organization, division, department and manager) at SCIM apps, Google Workspace and webhooks; Google Workspace now leaves an admin's suspensions and Google's own holds alone.

### Added

- **Enterprise User attributes (`enterprise`)**: employee number, cost center, organization, division, department and manager, read from user fields, sent as SCIM's Enterprise User extension (RFC 7643 section 4.3).
  - `true` reads the fields of those names (and `managerId`) that your users have; a map names your own fields, and one your users don't have stops the plugin at startup.
  - An empty field clears the attribute at the app: PUT leaves it out, PATCH removes it by path, and an app that refuses such a remove gets the change without it. A user with no values isn't sent the extension.
  - The manager is their id at that app once they're provisioned there. When that changes (appears, goes, a new id, a new address at Google), the reports are queued again by a job of its own, retried if it fails; at an organization's target, only its members.
  - Google Workspace gets the primary organization, the `organization` external id and the `manager` relation, touching only the attributes the target reads and keeping an admin's other values. Webhooks get the same object as SCIM.
  - Organizations' stored targets can set it, reading only the fields the host allows (`registry.enterpriseFields`; by default the attribute names and `managerId`).
  - Exports `SCIM_ENTERPRISE_USER_SCHEMA` and the `ScimEnterpriseUser` and `EnterpriseFields` types.

### Changed

- **Google Workspace: only the plugin's own suspension is lifted.** A change to a user (a rename, or now a manager's change) no longer sends `suspended: false`, which undid an admin's suspension made in the Admin console. The plugin lifts a suspension only when it made it and the user is back (unbanned, or included again).

### Fixed

- **Google Workspace: an account Google suspended itself** (`suspensionReason` such as `WEB_LOGIN_REQUIRED`, which Google applies to some new accounts until the user signs in) made every later change fail: each one asked to unsuspend it, Google refused with 412, and the plugin retried that for hours as "Google is still creating the user". Now that suspension is left as Google has it and the rest of the change goes, and a 412 "suspended for abuse" fails at once with a message saying who can lift it. Found live.

## [1.1.0] - 2026-10-08

Organizations connect their own apps at runtime (the target registry), and Better Auth apps using @better-auth/scim are tested as receivers, ID-JAG's SCIM link included.

### Project

- Every dependency install in CI goes through Socket Firewall, which blocks confirmed malware before it downloads, the release job included. pnpm 10.34.6 won't resolve a version less than a day old (`minimumReleaseAge` in the new pnpm-workspace.yaml; Better Auth exempt for the canary and the latest-1.7 row), and Dependabot waits 3 days (`cooldown`). The README shows Socket's package badge.
- Interoperability tests against Better Auth's own inbound SCIM server, `@better-auth/scim`, as a real receiver, at the same version as Better Auth in each CI row. They cover users through their whole life, `deprovision: "delete"`, organizations as groups, sessions ended on deactivation, and the link an ID-JAG `sub` resolves through, including that a `mapUser` `externalId` breaks it.

### Documentation

- `CONTRIBUTING.md`: setup, the checks CI runs, the adapter and live tests, and what a contribution needs.
- `SECURITY.md`: a 7-day acknowledgement target, how fixed vulnerabilities are announced, and how releases are protected.
- `.bestpractices.json`: answers for the OpenSSF Best Practices badge, which bestpractices.dev reads to pre-fill them.
- The README shows the OpenSSF Best Practices badge (passing, project 15270).
- README, **Better Auth apps, and ID-JAG**: provisioning an app that uses `@better-auth/scim`, and how an ID-JAG receiver finds the user through the SCIM link. Keep the default `externalId` (the user id, which is an ID-JAG's `sub`). Deactivation there also signs the user out.

### Added

- **Organizations' own targets (`registry`)**: each organization connects its own SCIM app, Google Workspace domain or webhook at runtime, through `/scim-provisioning/targets` (list, create, update, check, status, delete), managed by its owners and admins (`organizationRoles`) and the host's administrators (`canManage`); creating, changing and deleting need a fresh session (Better Auth's `freshAge`), and every change is logged at `warn` with the acting user.
  - Credentials are encrypted with Better Auth's secret and bound to the target, its organization and where it sends: never shown, never sent anywhere new without being given again (a URL changed in the database pauses the target), and sealed again when the secret is rotated. Two changes to one target at once can't mix: the second is refused with 409.
  - URLs must be https, on the standard port and public. Every request is checked by those rules again as it's made, and its name looked up and refused if it resolves to a private address or doesn't resolve (`allowHosts` for exceptions; `registry.fetch` for a proxy). `timeoutMs` is at most 30 s.
  - A stored target only receives its organization's members and groups (and teams). Creating or changing one queues its organization as one job, expanded a page at a time by the deliveries, so even a large organization is a small request. A disabled one keeps its changes queued and waiting; one whose credentials can't be read is tried again every 15 minutes.
  - Stored targets are read from the database when used, so every server sees a change at once. The `scimProvisioningTarget` table exists only with `registry`: **turning it on needs a migration**, before deploying; without it, nothing changes.
- `scimProvisioningStatus` takes `targetId`, or `limit` and `after` for a page of targets, and answers `next`. Without a registry and without `limit`, it answers every target, as before; with a registry, 25 at a time by default.

### Changed

- A scheduled run (`scimProvisioningRun`) gives no target more than half its batch while other targets' deliveries are due, so one slow or busy app doesn't hold the others up. Alone, a target still fills the batch.
- A reconcile's `limit` now also counts each target it looks at (at least one each) and an organization's target's groups, so a call stays bounded however many targets there are. A host with many targets may need a few more calls; follow `next` as before. A cursor naming a target that was removed since goes on from the next one, instead of a 400.
- An organization's target (`organizationId`) with `teamGroups` is queued only for that organization's teams, not every team its members are in.
- A user's change queues an organization's target (`organizationId`) only for that organization's members and for users with an account at the target (however many organizations they're in); the other deliveries did nothing. A team's change queues only the targets of the team's organization.

## [1.0.0] - 2026-10-06

The first stable release: the API, the webhook format and the database schema are now covered by the versioning promise (docs/versioning.md).

**Upgrading from 0.3 needs a database migration, and options or calls 0.3 ignored now stop the plugin: follow [docs/upgrading.md](docs/upgrading.md).**

### Added

- **Webhook events carry `schemaVersion: 1`.** A change a receiver could trip over will be a new version, in a major release.
- **Rotating a webhook secret:** `verifyWebhookSignature` accepts several secrets (`secret: [newSecret, oldSecret]`) while the target switches over.
- **`WebhookSignatureError`**, with a `reason` (`malformed`, `expired`, `mismatch`), so a receiver can answer 401 rather than fail with a 500.
- **`ScimGroup` and `SCIM_GROUP_SCHEMA` are exported**, like `ScimUser` and `SCIM_USER_SCHEMA`.
- **`check` results have a stable `id`** (`create`, `find`, `update-put`, …; `CheckId`); the human-readable `name` may change.
- **[docs/versioning.md](docs/versioning.md)**: what 1.0 will promise, what counts as the public API, and how Better Auth's minor releases are followed.
- **`scimProvisioningStatus`**: per target, the jobs queued (due now), waiting (a backoff, a Retry-After, a ban running out), stuck (an app error still retried past `retry.maxAttempts`) and failed, and the accounts and groups the app confirmed; with `userId`, that user's account and pending job at each target. With `scimProvisioningFailures`, hosts no longer need to read the plugin's tables.
- **`onFailure`**: called when a delivery gives up or reaches `retry.maxAttempts`, with the target, what failed, the error and the app's status. Errors it throws are logged.
- **`scimProvisioningQueue({ userId?, organizationId?, targetId? })`**: queue what changed outside Better Auth's organization endpoints: a user (and the groups they're in), and/or an organization's groups. For a removal, pass both: only the organization finds the group the user left.
- **`scimProvisioningFailures({ targetId?, after?, limit? })`**: the failed and stuck jobs, with the app's last error and status, a page at a time.

### Fixed

- **Our own account is never left unfindable after a lost create reply.** At an app that drops `externalId`, when the retry couldn't tell the account was ours (a custom `userName`, an unverified email), the pending link was dropped: the account stayed active at the app, and a later ban or delete "succeeded" without a request. The link is kept now, and a later leave fails loudly ("resolve it at the app") instead.
- **Role names that differ only by case** (`Admin`, `admin`) **keep apart on MySQL**, whose keys compare case-insensitively: queueing failed with a duplicate-key error, and one role's group link could overwrite the other's. Roles with anything beyond `a-z0-9_-` are encoded in keys; links 0.3 wrote for them move to the new key on their next delivery.
- **Secrets never appear in errors.** A token with a line break made the request fail with an error repeating the header, secret included, into logs, `lastError`, `scimProvisioningFailures`, `onFailure` and `check`'s output. Secrets with control characters are refused at startup, and such an error never repeats the header.
- **`onFailure` isn't told about a delivery that's going out again at once** (bumped during it), and gets 5 seconds before the delivery moves on.
- **A group delivery holds its job for about a minute** (renewed while it runs), not ten or more, so one cut off with its Worker frees the group soon.
- **A webhook event's `id` also covers its content**: a retry sending something different (after a write that bypassed Better Auth's hooks) gets a new id.
- **OAuth and Google tokens no longer stall deliveries on Workers.** A token fetch in progress was shared by every request in the isolate; on Workers, a fetch started by a request that has ended is cancelled, so later deliveries waiting on it waited for ever (reproduced in workerd). Only tokens that have arrived are shared now.
- **An account deactivated at a SCIM app is no longer adopted and switched back on.** A new user with the same verified address (a rehire, a recycled address) reactivated it, with its old data and permissions. It's refused now, as Google's suspended accounts already were: reactivate it at the app first if it should be taken over.
- **Options that need Better Auth's organization plugin** (`organizationId`, `groups`, `roleGroups`), **or its teams** (`teamGroups`), **stop the plugin at startup** without it. Every reconcile, or every user's delivery, failed instead.
- **At Google, a user whose address is a Google Group's** (at targets with groups) fails, saying so; it was retried for ever as "not visible yet".
- `verifyWebhookSignature` without a secret (an unset environment variable) says so, instead of a `TypeError`.
- **A group made by hand is no longer taken over after our first create failed.** At an app that drops externalId, a group created by hand after our create failed (a 503, a timeout) was found on the retry and its members rewritten. A group without our externalId is now taken as ours only if it has members and every one is someone we'd put there; our own create whose reply was lost still is.
- **Members who leave are removed at apps that list a group's members only when asked**, and at apps that page them by `startIndex`. With `groupUpdate: "patch"`, the members are read back to find who to remove: a group GET without them read as "no members", and index paging stopped at the first page, so leavers kept the group. Members are now asked for by name (`attributes=members`), and both cursor and index paging are followed.
- **Jobs held by a worker that stopped no longer block the scheduled run.** They stayed at the head of the queue and used up its limit, so jobs behind them (bans included) waited until their hold ran out.
- **A 429's `Retry-After` is kept when the user changed during that delivery**; the new change used to be sent again at once.
- **A long group delivery renews its hold on the job** while it runs (a large first sync, Google's one request per member), so a second worker can't pick the same group up halfway through.
- **Deleting an organization queues its members' deprovisioning before the response** (at targets scoped to it with `organizationId`). It was queued only in background work after the response, which Workers ends with `waitUntil`'s budget, so members not queued by then stayed active at the app until a reconcile. The deliveries still run in the background and on the scheduled run.
- **One `scimProvisioning()` used by several Better Auth instances** (per-tenant databases, for example) gives each its own queue. They all queued and delivered through the last instance's database.
- **A webhook event keeps its `id` when it's retried**, so a receiver can recognise a retry by it, as the README advises; the next change gets a new id, even one back to an earlier state. Every attempt used to get a new id.
- After an OAuth client secret (or a Google service account key) is rotated, a token fetched with the old one is no longer reused until it expires.
- `check` tells you to remove its test user by hand when the app's create answered without an id or failed after it may have made the user.
- **The Workers example no longer exposes its dev mailbox when deployed.** `wrangler.jsonc` turned it on, and those settings are deployed too, so anyone could fetch the verification link for any address (and verify an admin's address). It's now on only through `.dev.vars`, it only answers on `localhost`, and the README's deploy steps set email up before deploying.
- **The Workers example no longer stalls after a first request it doesn't serve.** Better Auth finishes setting up its handler on the first call, and workerd cancels what a request leaves unfinished; the request that creates Better Auth now also calls its handler once.
- The example's `/admin/reconcile` works a page at a time (`limit: 200`).

### Changed

- **The `@better-auth/core` peer dependency is gone:** nothing in the package uses it, and `better-auth` brings it with it.
- **Taking over accounts made elsewhere is a choice per target: `adopt`**, on by default, **off by default for Google Workspace**, where it could reach someone's real mailbox. An account taken over is marked on its link (`adopted`) and is **never deleted, only deactivated**, even with `deprovision: "delete"`: it wasn't ours to delete. (Part of the 1.0 migration: links gain the `adopted` column.)
- **Webhook URLs may have a query string** (Azure Functions' `?code=`, Logic Apps' signatures); SCIM URLs still may not, since paths are appended to them.
- **`check`** takes `--url=…` as well as `--url …`, refuses unknown flags, and exits 1 only for an app the plugin can't work with: one that can't create, find or deactivate users, or update them with either PUT or PATCH (an app that only takes PATCH works with `update: "patch"`).
- **Endpoint parameters are checked strictly**, like the options: an unknown one (`targetID` for `targetId`) is refused instead of ignored, and a reconcile cursor it didn't hand out is refused (it used to report `next: null` having done nothing).
- **A reconcile called the 0.3 way** (no `limit`, no `after`) that stops at its default page logs a warning saying to call again with `after: next`.
- **The CLI exits 1 for an unknown command** (it exited 0); `help` exits 0.
- Group links are indexed by `organizationId`. New installs get the index from the migration; `npx auth migrate` doesn't add it to an existing table, so add it by hand if you like: `CREATE INDEX "scimProvisioningGroupLink_organizationId_idx" ON "scimProvisioningGroupLink" ("organizationId");` (the Workers example's `0002` migration does).
- **Upgrading needs a database migration** (`npx auth migrate`, or `npx auth generate` for Drizzle and Prisma): group links gain two optional columns, `kind` and `subjectId`, saying which group each is (an organization's, a team's or a role's) instead of it being read from the link's key. Better Auth checks the schema at runtime, so migrate before deploying. Links written before keep working and gain the columns as they're next updated. This is the schema 1.0 keeps.
- **Reconcile goes a page at a time by default** (500): a call without `limit` used to walk every user, link and group at once, past what a Workers invocation can do. Call again with `after: next` until `next` is null.
- **Unknown, misspelled or misplaced options are refused at startup** instead of being dropped without a word. A target with `organisationId` (British spelling) used to provision every verified user instead of one organization's members. The error names the option and, where it's clear, what was meant (`did you mean organizationId?`, or that `groups` is an option of each target). `update` and `compat` are refused on webhook and Google Workspace targets, where they did nothing; the types say so too. **Check your options when upgrading:** anything the plugin ignored before now stops it from starting.

### Documentation

- The 1.0 contract made explicit ([versioning](docs/versioning.md)): `fetch` and Google's `url`/`tokenUrl` are supported options (a proxy, a service binding), lists of values (event types, failure kinds, check ids) can grow in a minor release, and the missing-column behaviour differs by database adapter. The README says what `occurredAt` (when the attempt was sent), `kind` and a role's `subjectId` mean; the upgrade guide covers the webhook id format, each adapter, and that deleted users' links are kept.
- [docs/upgrading.md](docs/upgrading.md): upgrading from 0.3 to 1.0, step by step.
- The README now claims only what's checked, after an independent review:
  - "verified live" says exactly what (Cloudflare Access groups were checked by hand in the field test; the automated live test covers users), and webhooks, which have no third party to verify against, are described as tested over HTTP;
  - "proven in CI" says which suite runs on which Node.js and Better Auth versions;
  - delivery promises are qualified ("once queued");
  - membership **removals** made outside the organization plugin's endpoints wait for the user's next change or a reconcile;
  - the webhook receiver example answers a bad signature with 401 (a 500 was retried for ever), and a retry keeps its event id;
  - the targets table shows `url` isn't needed for Google Workspace, `auth` takes `{ type: "bearer" }` too, and `update`/`compat` are for SCIM targets.

### Examples

- **A Workers example** ([examples/workers](examples/workers)): Better Auth on D1 provisioning to a SCIM app and/or a signed webhook, with `waitUntil`, a Cron Trigger for retries, organizations as groups (only admins, by verified email, create or rename them), email verification, and admin routes to see the queue, run and reconcile. CI runs it inside workerd through Miniflare (sign-up to deletion, a retry delivered by the Cron Trigger, the committed migration checked against Better Auth's), and builds it as installed from npm.

### Tests

- **More databases in CI:** Cloudflare D1 (local, through Miniflare), Drizzle on PostgreSQL and MySQL, and Prisma 7 on PostgreSQL join SQLite, PostgreSQL, MySQL and MongoDB. A new test reconciles 150 linked users, more than D1 binds in one query; on D1 it fails without the batching that fixed this.
- **Bun and Deno in CI:** the built package runs the `check` CLI against a small SCIM app, then a user's life (create, rename, delete) delivered to it and to a signed webhook, on Node, Bun and Deno.

### Project

- The release job stages with npm 12.2.0 (was 11.20.0).

## [0.3.1] - 2026-10-05

No code changes: the npm page gets the rewritten README (what it does, what's verified live, what's next).

### Project

- A weekly canary tests against Better Auth's newest releases (`upstream-canary.yml`) and opens an issue when one breaks the plugin, and a weekly **Upstream watch** issue tracks Better Auth against the peer range and updates held back on purpose (`upstream-watch.yml`).
- Releases are one merge: `pnpm release patch|minor|major` opens the release PR, and merging it tags the version and starts the release run (`tag-release.yml`). Publishing still waits for the two approvals.

### Documentation

- The README opens like the companion's: what it does in a sentence, badges, an up-to-date status in place of the old 0.x note, a features list, what's verified live, and a table of contents. "Not yet" lists what's actually next (Microsoft 365, the remaining live checks, 1.0).

## [0.3.0] - 2026-10-05

Google Groups at Google Workspace targets, and AWS IAM Identity Center verified live. Upgrading from 0.2.x needs no database migration.

### Added

- **Google Groups at Google Workspace targets** (`groups`, `teamGroups`, `roleGroups`): organizations, teams and roles become Google Groups. Each is at an address made from its externalId, so a rename doesn't move it (`google.groupDomain`, `google.groupEmail`), and its description marks it ours, so a group someone else made is never taken over. Members are added and removed one at a time and read back a page at a time. Domain-wide delegation must also allow `https://www.googleapis.com/auth/admin.directory.group`. Verified live against a real Workspace. Google's lag right after a group is created (a 404 for its first members, then "already exists" while a read still finds nothing) is retried, not refused.

### Changed

- A refused Google token now says which scopes domain-wide delegation must allow.

### Documentation

- A link to the guide for using this package with better-auth-saml-idp (sign-in and provisioning together).
- AWS IAM Identity Center is verified live with the `awsIamIdentityCenter` profile: a user's whole life, organizations, teams and roles as groups, and a group of over 100 members. Nothing needed fixing. The test confirmed that AWS only pages a group's members when the first request carries a `cursor` parameter, which the plugin sends; the test model now requires it too.

## [0.2.1] - 2026-10-04

Google Workspace, verified live against a real Workspace, with fixes for what that found. Upgrade if you use a Google Workspace target: on 0.2.0, a ban right after an email change can fail and leave the user active in Workspace.

### Fixed

- Google Workspace, found by testing live against a real Workspace: Google takes a while to settle after a create or an email change, and its answers in that time failed jobs for good. Now they're retried:
  - a 404 for a user created seconds ago;
  - a 412 "User creation is not complete";
  - a 409 to any change made while an email change is applied. Before, a ban right after an email change failed and left the user active in Workspace.

  A new email that belongs to another Workspace account still fails, now with a clear message.
- Any target: if an app answers 404 for an account and then lists it under that same id, it's still being created. That's retried now; before, the second 404 failed the job.

### Documentation

- Google Workspace is marked verified live, and its setup steps are clearer: the service account needs no project role, its client ID is the Unique ID, and an organizational unit can hold the users it creates.

## [0.2.0] - 2026-10-03

More kinds of targets (Google Workspace, signed webhooks), teams and roles as groups, and profiles for specific apps. Upgrading from 0.1.0 needs no database migration.

### Added

- **Webhook targets** (`type: "webhook"`): every change POSTed as a JSON event with the full current state, signed with HMAC-SHA256; `verifyWebhookSignature` for receivers.
- **App profiles** (`awsIamIdentityCenter`, `slack`, `atlassian`, `githubEnterprise`, `cloudflareAccess`), and `compat` for the behaviours they set: group updates by a diff of members for apps without PUT on groups, members read through a users filter, batched member changes, and renamed groups recreated for apps that can't rename.
- **Google Workspace targets** (`type: "google-workspace"`): users created, updated, suspended and deleted through the Directory API, as a service account with domain-wide delegation. Users only for now.
- **Teams and roles as groups** (`teamGroups`, `roleGroups`, with `teamGroupName` and `roleGroupName`): each team, or each role in an organization, is a group of its provisioned members, kept in sync like organization groups.
- Upgrading from 0.1.0 needs no database migration: the schema is unchanged (a test keeps it so).

### Fixed

- A group job's lease now lasts long enough for a large group's batched requests, so a slow delivery isn't taken over and sent twice.
- A deleted user is removed from their groups at the app. SQL databases delete the user's memberships with them, so their groups weren't updated.
- A redirect or a 408 from a SCIM app (or Google) is retried instead of failing the job, so a ban answered by a maintenance page still reaches the app. Redirects are still never followed.
- A paged reconcile (`limit`) now pages the groups too. Before, it did all of them in its last call, which could run past the limits of a Workers invocation.
- A create whose reply was lost, followed by a rename before the retry, no longer leaves a second account (or group) at the app: the first is found under its old name and renamed.
- A worker with an old list of due jobs no longer sends a job another worker has just put off (a 429's `Retry-After`, a backoff).
- `checkScimTarget` and the `check` CLI refuse plain-http URLs, as the plugin does, instead of sending the token over them.
- `Retry-After` is honoured at every kind of target, not only SCIM.
- A warning is logged when an organization, user or team has more rows than are read at once (1,000), instead of skipping the rest's groups silently.
- Reviewed before release, including by an external reviewer; tested on SQLite, PostgreSQL, MySQL and MongoDB. Google Workspace, webhooks, teams and roles, and the AWS, Slack, Atlassian and GitHub profiles are tested against models of those apps, not live.

## [0.1.0] - 2026-10-02

The first release: outbound SCIM provisioning for Better Auth, with groups.

### Added

- **SCIM 2.0 provisioning for Better Auth** (`scimProvisioning`): users created, changed, banned or deleted, and organization members added or removed, are created, updated or deactivated at each target. An outbox in the database, delivered in the background and by a scheduled run (`scimProvisioningRun`), with leases, retries with backoff (Retry-After honoured), careful adoption of existing accounts, and `scimProvisioningReconcile`.
- Per target: `organizationId`, `include`, `requireVerifiedEmail`, `mapUser`, `deprovision` (`deactivate` or `delete`), `timeoutMs`.
- Auth methods per target (`auth`): Basic, an API-key header, and OAuth 2.0 client credentials, alongside bearer tokens.
- `update: "patch"` per target, which keeps attributes set at the app.
- `npx better-auth-scim-provisioning check` and `checkScimTarget()`: what an app's SCIM supports, tested on a throwaway user.
- Verified in a real app on Cloudflare Workers, D1 and Cron, live against Cloudflare Access.
- **Groups** (`groups: true` or a filter function, `groupName`): organizations as SCIM groups, with their provisioned members, kept in sync.
- `concurrency` (default 4): the scheduled run delivers several jobs at once; about four times faster than one at a time in the field test.
- `scimProvisioningReconcile` in pages (`limit`, `after` → `next`), for Workers and large user bases.
- Reviewed before release, including by an external reviewer, tested on SQLite, PostgreSQL, MySQL and MongoDB, and verified live against Cloudflare Access.
