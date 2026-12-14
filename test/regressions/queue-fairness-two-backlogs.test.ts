// A run shares its batch evenly between the targets with jobs due. Before, each target could take
// half of it: two targets with large backlogs (two organizations' first syncs, two slow apps) then
// filled every run, and a third target's jobs, a deactivation among them, waited until one backlog
// was nearly gone. A run also looked past at most two large backlogs; it now looks past four.
import { expect, it } from "vitest";
import { type Adapter, outbox, staticTargets } from "../../src/outbox";
import type { Target } from "../../src/types";
import { createHost } from "../support/host";
import { mockScim } from "../support/mock-scim";

async function setup(ids: string[]) {
	const h = await createHost({ targets: [] });
	const apps = new Map(ids.map((id) => [id, mockScim()]));
	const targets: Target[] = ids.map((id) => {
		const app = apps.get(id) as ReturnType<typeof mockScim>;
		return {
			id,
			type: "scim",
			url: app.url,
			token: app.token,
			fetch: app.fetch,
		};
	});
	const box = outbox(
		{ targets },
		h.ctx.adapter as unknown as Adapter,
		{ warn: () => {}, error: () => {} },
		staticTargets(targets),
	);
	const queue = async (id: string, n: number) => {
		for (let i = 0; i < n; i++)
			await box.enqueue(id, (await h.user(`${id} ${i}`)).id);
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
