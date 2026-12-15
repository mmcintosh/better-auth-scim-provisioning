// A run shares its batch evenly between the targets with jobs due. Before, each target could take
// half of it: two targets with large backlogs (two organizations' first syncs, two slow apps) then
// filled every run, and a third target's jobs, a deactivation among them, waited until one backlog
// was nearly gone. A run also looked past a target only once it had half the batch among the jobs
// seen: past at most two, never past many smaller backlogs whose jobs came in turn, and past one that
// could have taken more, beside a paced target, leaving the batch short. It now looks past every
// target with more due than it got.
import { expect, it } from "vitest";
import { type Adapter, outbox, staticTargets } from "../../src/outbox";
import type { Target } from "../../src/types";
import { createHost } from "../support/host";
import { mockScim } from "../support/mock-scim";

async function setup(
	ids: string[],
	more: Record<string, Partial<Target>> = {},
	options: { decommission?: boolean } = {},
) {
	const h = await createHost({ targets: [], ...options });
	const apps = new Map(ids.map((id) => [id, mockScim()]));
	const targets: Target[] = ids.map((id) => {
		const app = apps.get(id) as ReturnType<typeof mockScim>;
		return {
			id,
			type: "scim",
			url: app.url,
			token: app.token,
			fetch: app.fetch,
			...more[id],
		} as Target;
	});
	const box = outbox(
		{ targets, ...options },
		h.ctx.adapter as unknown as Adapter,
		{ warn: () => {}, error: () => {} },
		staticTargets(targets),
	);
	let made = 0;
	const queue = async (id: string, n: number) => {
		for (let i = 0; i < n; i++) {
			await box.enqueue(id, (await h.user(`${id} ${made++}`)).id);
			// Each job due after the last, so the order a run sees them in is the order queued.
			await new Promise((r) => setTimeout(r, 2));
		}
	};
	const sent = (id: string) => apps.get(id)?.users.size;
	return { box, queue, sent };
}

it("two large backlogs don't fill a run: a third target's jobs go too", async () => {
	const { box, queue, sent } = await setup(["a", "b", "quiet"]);
	// 30 each, more than the 24 a run of 6 looks at, then 2 for another.
	await queue("a", 30);
	await queue("b", 30);
	await queue("quiet", 2);
	await box.runDue(6);
	expect([sent("a"), sent("b"), sent("quiet")]).toEqual([2, 2, 2]);
	// With the third done, the two share the batch.
	await box.runDue(6);
	expect([sent("a"), sent("b"), sent("quiet")]).toEqual([5, 5, 2]);
});

it("a run looks past up to four large backlogs", async () => {
	const { box, queue, sent } = await setup(["a", "b", "c", "quiet"]);
	// 17 each, more than the 16 a run of 4 looks at.
	await queue("a", 17);
	await queue("b", 17);
	await queue("c", 17);
	await queue("quiet", 1);
	await box.runDue(4);
	expect([sent("a"), sent("b"), sent("c"), sent("quiet")]).toEqual([
		1, 1, 1, 1,
	]);
});

it("many smaller backlogs, their jobs in turn, don't hide another target", async () => {
	const ids = ["a", "b", "c", "d", "e", "f", "g", "h", "i"];
	const { box, queue, sent } = await setup([...ids, "quiet"]);
	// 90 jobs, more than the 80 a run of 20 looks at; no target has half the batch among them.
	for (let k = 0; k < 10; k++) for (const id of ids) await queue(id, 1);
	await queue("quiet", 1);
	await box.runDue(20);
	expect(sent("quiet")).toBe(1);
	expect(ids.reduce((n, id) => n + (sent(id) ?? 0), 0)).toBe(19);
}, 30_000);

it("a paced target's backlog doesn't leave the batch short", async () => {
	// Two requests a job: one job a run.
	const { box, queue, sent } = await setup(["a", "paced"], {
		paced: { maxRequestsPerMinute: 2 },
	});
	await queue("a", 3);
	await queue("paced", 22);
	await queue("a", 20);
	await box.runDue(6);
	expect([sent("a"), sent("paced")]).toEqual([5, 1]);
}, 30_000);

it("past more targets than a query can bind, a run looks past as many as it can", async () => {
	// 95 targets frozen for a decommission (their jobs wait), each with a job due, the first with
	// 109 more: the 200 a run of 50 looks at are all theirs, and a query binds 90 of them at most.
	const frozen = Array.from({ length: 95 }, (_, i) => `frozen${i}`);
	const { box, queue, sent } = await setup(
		[...frozen, "live"],
		Object.fromEntries(frozen.map((id) => [id, { decommission: true }])),
		{ decommission: true },
	);
	for (const id of frozen) await box.enqueue(id, `${id}-user`);
	for (let i = 0; i < 109; i++) await box.enqueue("frozen0", `more-${i}`);
	await new Promise((r) => setTimeout(r, 2));
	await queue("live", 1);
	await box.runDue(50);
	expect(sent("live")).toBe(1);
}, 30_000);

it("a frozen backlog past as many targets as a query binds doesn't hold up every run", async () => {
	// 91 frozen targets with a job due each, the last with 309 more, then a live one: a query binds
	// 90 of them at most, and the last one's backlog filled every look after that.
	const frozen = Array.from({ length: 91 }, (_, i) => `frozen${i}`);
	const { box, queue, sent } = await setup(
		[...frozen, "live"],
		Object.fromEntries(frozen.map((id) => [id, { decommission: true }])),
		{ decommission: true },
	);
	for (const id of frozen) await box.enqueue(id, `${id}-user`);
	for (let i = 0; i < 309; i++) await box.enqueue("frozen90", `more-${i}`);
	await new Promise((r) => setTimeout(r, 2));
	await queue("live", 1);
	await box.runDue(50);
	expect(sent("live")).toBe(1);
	expect(frozen.every((id) => sent(id) === 0)).toBe(true);
}, 60_000);

it("frozen backlogs that fill every look of one run don't fill the next", async () => {
	// Five frozen targets with 200 jobs due each, more than a run of 50 looks at, then a live one.
	const frozen = Array.from({ length: 5 }, (_, i) => `frozen${i}`);
	const { box, queue, sent } = await setup(
		[...frozen, "live"],
		Object.fromEntries(frozen.map((id) => [id, { decommission: true }])),
		{ decommission: true },
	);
	for (const id of frozen)
		for (let i = 0; i < 200; i++) await box.enqueue(id, `${id}-${i}`);
	await new Promise((r) => setTimeout(r, 2));
	await queue("live", 1);
	await box.runDue(50);
	await box.runDue(50);
	expect(sent("live")).toBe(1);
	expect(frozen.every((id) => sent(id) === 0)).toBe(true);
}, 60_000);
