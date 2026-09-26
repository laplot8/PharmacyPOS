/**
 * Default API used by the packaged app. Keep credentials and secrets out of this file.
 *
 * Physical-device development cannot use `localhost` (and `10.0.2.2` is Android-emulator
 * specific). To run the backend from a development machine, temporarily point this value at
 * that machine's LAN address, for example `http://192.168.1.20:5000/api/v1`, with the phone
 * and machine on the same network. Restore the HTTPS deployment URL before packaging.
 *
 * A new environment/config dependency is intentionally not introduced solely for this URL;
 * the repository's current single-entry configuration remains simple and deterministic.
 */
export const API_BASE_URL = 'https://pharmacy-pos-backend-xty9.onrender.com/api/v1';

export const REQUEST_TIMEOUT_MS = 15000;
