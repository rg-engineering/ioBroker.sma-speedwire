"use strict";

const ENCRYPTED_PREFIX = "$/aes-192-cbc:";

/**
 * Older versions stored the passwords as plain text and, before 0.9.0, only one device directly in native.
 * Stores such a configuration once in the current format, updateConfig() encrypts the passwords.
 *
 * @param {ioBroker.Adapter} adapter the adapter instance
 * @returns {Promise<boolean>} true if a new configuration was stored and the instance restarts
 */
async function migrateConfig(adapter) {
	const instance = await adapter.getForeignObjectAsync("system.adapter." + adapter.namespace);
	const native = (instance && instance.native) || {};
	const stored = Array.isArray(native.devices) ? native.devices : [];
	const isPlainText = (password) => typeof password === "string" && password !== "" && !password.startsWith(ENCRYPTED_PREFIX);

	const newConfig = {};
	if (stored.length === 0 && native.ip && native.ip !== "0.0.0.0") {
		newConfig.devices = [{ Active: true, Name: "Inverter", IP: native.ip, Port: native.port, User: native.user, Password: native.password }];
	} else if (stored.some((device) => isPlainText(device.Password))) {
		// passwords that are already encrypted are decrypted in adapter.config
		newConfig.devices = stored.map((device, i) => ({
			...device,
			Password: isPlainText(device.Password) ? device.Password : adapter.config.devices[i].Password
		}));
	} else {
		return false;
	}

	const systemConfig = await adapter.getForeignObjectAsync("system.config");
	const secret = systemConfig && systemConfig.native && systemConfig.native.secret;
	if (typeof secret !== "string" || !/^[0-9a-f]{48}$/.test(secret)) {
		// with such a secret the encrypted value has no prefix and cannot be told from plain text
		adapter.log.warn("Cannot check whether the passwords are stored encrypted. If the login fails, please enter them again in the settings");
		return false;
	}

	if (native.password) {
		newConfig.password = "";
		newConfig.ip = "";
	}
	adapter.log.info("Storing the passwords encrypted, the instance restarts");
	await adapter.updateConfig(newConfig);
	return true;
}

module.exports = migrateConfig;
