// From Better Auth 1.7.28 a user's delete runs in a transaction, with delete.before inside it. The
// hook read through the adapter outside the transaction, and on SQLite (one connection) the delete
// never finished: deleted-user-groups.test.ts covers that end to end. These pin what the outbox's
// adapter follows: the transaction only while this instance's hook lends it, never the scope of
// another Better Auth instance in the same process, which shares the store the scope is kept in.
import { runWithAdapter } from "@better-auth/core/context";
import { describe, expect, it } from "vitest";
import { type Adapter, followingTransactions } from "../../src/outbox";

function recording(name: string, calls: string[]): Adapter {
	const note = async (op: string) => {
		calls.push(`${name}.${op}`);
	};
	return {
		create: async () => note("create"),
		findOne: async () => {
			await note("findOne");
			return null;
		},
		findMany: async () => {
			await note("findMany");
			return [];
		},
		update: async () => note("update"),
		updateMany: async () => {
			await note("updateMany");
			return 0;
		},
		deleteMany: async () => {
			await note("deleteMany");
			return 0;
		},
		count: async () => {
			await note("count");
			return 0;
		},
	};
}

const inScope = <T>(a: Adapter, fn: () => Promise<T>) =>
	runWithAdapter(a as never, fn) as Promise<T>;

describe("the outbox's adapter and Better Auth's transaction", () => {
	it("outside any scope, it's the instance's own adapter", async () => {
		const calls: string[] = [];
		const { adapter, within } = followingTransactions(recording("own", calls));
		await adapter.findMany({ model: "member" });
		await within(() => adapter.count({ model: "member" }));
		expect(calls).toEqual(["own.findMany", "own.count"]);
	});

	it("inside the hook (within), it reads through the current transaction", async () => {
		const calls: string[] = [];
		const { adapter, within } = followingTransactions(recording("own", calls));
		const trx = recording("trx", calls);
		await inScope(trx, () =>
			within(async () => {
				await adapter.findMany({ model: "member" });
				await adapter.findOne({ model: "member", where: [] });
			}),
		);
		expect(calls).toEqual(["trx.findMany", "trx.findOne"]);
	});

	it("another instance's scope, or this one's outside the hook, is never followed", async () => {
		const calls: string[] = [];
		const { adapter, within } = followingTransactions(recording("own", calls));
		const other = recording("other", calls);
		await inScope(other, async () => {
			await adapter.create({ model: "scimProvisioningJob", data: {} });
			await adapter.updateMany({
				model: "scimProvisioningJob",
				where: [],
				update: {},
			});
		});
		// Lent, then returned: a later call in the same scope gets the own adapter again.
		await inScope(other, async () => {
			await within(() => adapter.count({ model: "member" }));
			await adapter.deleteMany({ model: "scimProvisioningJob", where: [] });
		});
		expect(calls).toEqual([
			"own.create",
			"own.updateMany",
			"other.count",
			"own.deleteMany",
		]);
	});

	it("two hooks lending the same adapter: it stays lent until both are done", async () => {
		const calls: string[] = [];
		const { adapter, within } = followingTransactions(recording("own", calls));
		const trx = recording("trx", calls);
		let release!: () => void;
		const held = new Promise<void>((r) => {
			release = r;
		});
		await inScope(trx, async () => {
			const first = within(() => held);
			await within(() => adapter.count({ model: "member" }));
			await adapter.findMany({ model: "member" });
			release();
			await first;
			await adapter.findMany({ model: "member" });
		});
		expect(calls).toEqual(["trx.count", "trx.findMany", "own.findMany"]);
	});
});
