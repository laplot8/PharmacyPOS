/**
 * Backend base URL. A real Android device (this project's target — see MEMORY.md RUN RULE)
 * can't reach `localhost`/`10.0.2.2` (that's the emulator-only loopback alias) — it needs the
 * dev machine's actual LAN IP, with the phone and machine on the same Wi-Fi/network.
 *
 * Find your machine's LAN IP with `ipconfig` (Windows) — look for "IPv4 Address" under your
 * active adapter (usually 192.168.x.x) — and replace the placeholder below. This is a plain
 * constant, not read from `.env`, because Metro doesn't bundle a `.env` file into the app by
 * default and adding that machinery is unnecessary for a single dev-time value.
 */
export const API_BASE_URL = __DEV__
  ? 'http://192.168.1.100:5000/api/v1'
  : 'https://pharmacy-pos-backend-xty9.onrender.com/api/v1';

export const REQUEST_TIMEOUT_MS = 15000;
