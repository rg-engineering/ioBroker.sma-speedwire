"use strict";

const assert = require("node:assert/strict");
const { Device } = require("./device");

// Packets without real data: serial numbers are 00000000, the password is "0000"
const HEADER = "534d4100000402a000000001";
const LOGIN_RESPONSE = HEADER + "003a001060650ed07800c8e8033800018000000000000001" + "0000000001fa"
	+ "0d04fdff070000008403000067728b3d00000000b8b8b8b8888888888888888800000000";

function dataResponse(command, code, value) {
	return HEADER + "003a0010606509d07800c8e8033800008000000000000000" + "0000000001fb"
		+ command + "0000000000000000" + code + "67728b3d" + value.repeat(4) + "00000000" + "00000000";
}

function createDevice() {
	const warnings = [];
	const states = {};
	const objects = {};
	const parent = {
		FORBIDDEN_CHARS: /[^._\-/ :!#$%&()+=@^{}|~\p{Ll}\p{Lu}\p{Nd}]+/gu,
		log: { debug: () => {}, info: () => {}, warn: (text) => warnings.push(text), error: (text) => warnings.push(text) },
		getObjectAsync: async (id) => objects[id],
		setObjectNotExistsAsync: async (id, obj) => { objects[id] = obj; },
		setStateAsync: async (id, state) => { states[id] = state; }
	};
	const device = new Device({ Name: "Inverter" }, parent);
	device.nameTranslation = require("../../admin/i18n/en/translations.json");
	return { device, warnings, states, objects };
}

describe("Device.decodeData", () => {
	it("ignores the response to the login request", async () => {
		const { device, warnings, states } = createDevice();
		await device.decodeData(LOGIN_RESPONSE);
		assert.deepEqual(warnings, []);
		assert.deepEqual(states, {});
	});

	it("decodes the inverter temperature", async () => {
		const { device, warnings, states, objects } = createDevice();
		await device.decodeData(dataResponse("01020052", "01772340", "d2100000"));
		assert.deepEqual(warnings, []);
		assert.equal(states["Inverter.INV_TEMP"].val, 43.06);
		assert.equal(objects["Inverter.INV_TEMP"].common.unit, "\u00b0C");
		assert.equal(objects["Inverter.INV_TEMP"].common.name, "Inverter temperature");
	});

	it("knows the inverter type 9067", () => {
		const { device, warnings } = createDevice();
		assert.equal(device.translateName("9067"), "STP 10000TL-10");
		assert.deepEqual(warnings, []);
	});
});
