"use strict";

const assert = require("node:assert/strict");
const migrateConfig = require("./migrateConfig");

const SECRET = "0123456789abcdef".repeat(3);

function createAdapter(native, config, secret = SECRET) {
	const updates = [];
	const warnings = [];
	const objects = {
		"system.adapter.sma-speedwire.0": { native },
		"system.config": { native: { secret } }
	};
	return {
		updates,
		warnings,
		adapter: {
			namespace: "sma-speedwire.0",
			config: config || native,
			log: { info: () => {}, warn: (text) => warnings.push(text) },
			getForeignObjectAsync: async (id) => objects[id],
			updateConfig: async (newConfig) => { updates.push(newConfig); }
		}
	};
}

describe("migrateConfig", () => {
	it("does nothing without devices", async () => {
		const { adapter, updates } = createAdapter({ devices: [] });
		assert.equal(await migrateConfig(adapter), false);
		assert.deepEqual(updates, []);
	});

	it("does nothing when the passwords are already encrypted", async () => {
		const { adapter, updates } = createAdapter({ devices: [{ IP: "192.0.2.1", Password: "$/aes-192-cbc:aa:bb" }] });
		assert.equal(await migrateConfig(adapter), false);
		assert.deepEqual(updates, []);
	});

	it("stores plain text passwords again and keeps encrypted ones", async () => {
		const { adapter, updates } = createAdapter(
			{ devices: [{ IP: "192.0.2.1", Password: "plain" }, { IP: "192.0.2.2", Password: "$/aes-192-cbc:aa:bb" }] },
			{ devices: [{ IP: "192.0.2.1", Password: "garbage" }, { IP: "192.0.2.2", Password: "decrypted" }] }
		);
		assert.equal(await migrateConfig(adapter), true);
		assert.deepEqual(updates, [{ devices: [{ IP: "192.0.2.1", Password: "plain" }, { IP: "192.0.2.2", Password: "decrypted" }] }]);
	});

	it("takes over the single device of older versions", async () => {
		const { adapter, updates } = createAdapter({ ip: "192.0.2.1", port: 9522, user: "Benutzer", password: "plain", devices: [] });
		assert.equal(await migrateConfig(adapter), true);
		assert.deepEqual(updates, [{
			devices: [{ Active: true, Name: "Inverter", IP: "192.0.2.1", Port: 9522, User: "Benutzer", Password: "plain" }],
			ip: "",
			password: ""
		}]);
	});

	it("does not touch the configuration when the system secret has the old format", async () => {
		const { adapter, updates, warnings } = createAdapter({ devices: [{ IP: "192.0.2.1", Password: "plain" }] }, undefined, "short");
		assert.equal(await migrateConfig(adapter), false);
		assert.deepEqual(updates, []);
		assert.equal(warnings.length, 1);
	});
});
