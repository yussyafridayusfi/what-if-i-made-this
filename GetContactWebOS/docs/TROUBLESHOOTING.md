# Setup & troubleshooting

## Python setup

The Python CLI needs `requests` and `cryptography` (and a Python 3.9+ interpreter). Use:

```bash
npm run setup:python
```

The script locates your interpreter (`PYTHON_BIN` from `.env`, defaulting to `python` on Windows and `python3` on Linux/macOS), then `pip install`s the two requirements. If it prints that `pip` is not available for your chosen interpreter, run:

```bash
python -m venv .venv
# activate it, then:
pip install requests cryptography
```

**Virtual env note:** the Node server spawns the interpreter named by `PYTHON_BIN` only. If your dependencies live in `.venv`, set `PYTHON_BIN` to the interpreter inside it, e.g. `PYTHON_BIN=.venv/Scripts/python.exe` (Windows) or `PYTHON_BIN=.venv/bin/python` (Linux/macOS), and restart the server.

Verify the bridge directly (it prints a JSON object with `"ok": true` on success):

```bash
npm run cli -- status          # talks to python-cli/gtc.py through the local config
```

## Login problems

| Symptom | Cause & fix |
| --- | --- |
| *The local server could not be reached* banner | The Node process is not running. `npm run dev` should show `server` running on port 4000. |
| Login always fails with "That access token is not correct" | The token you are typing does not match `APP_ACCESS_TOKEN` in `.env`. Edit `.env` and restart the backend — `.env` changes are read at boot. |
| The port is already in use | Another process owns `PORT` (default 4000) or 5173. Stop the duplicate process or change the port. |
| Every action returns 401 | Your session expired (8 h) or the server restarted (the token in memory differs if `.env` changed). Sign in again. |
| Browser warns about the insecure page | There is no HTTPS — the tool is designed for `localhost` only. Do not expose the ports beyond your machine. |

## Windows specifics

- **`copy .env.example .env`** — use Command Prompt or PowerShell (`cp` in PowerShell also works; `cp` does not exist in cmd).
- Session store is memory-backed; a server restart signs everyone out and cancels any in-progress WhatsApp registration (state is in-process by design).
- File modes like `0o700` on new directories are best-effort on Windows; access control falls back to your user profile's permissions.
- Error output from the Python CLI contains CRLF lines; the registration parser strips `\r` before matching.

## Linux/macOS

- Default `PYTHON_BIN` is `python3`; set it explicitly if your distribution's Python is elsewhere.
- Permissions on `server/data` and history files are set to `0700`/`0600`. The container filesystem must allow chmod if you run it in Docker.

## Common API errors while using the UI

| Error shown | What it means |
| --- | --- |
| `CAPTCHA_REQUIRED` | The upstream service temporarily blocked the account. Open **CAPTCHA & Verification**, solve the image manually, then retry. Nothing retries automatically. |
| `QUOTA_EXHAUSTED` | The selected account is out of search or number-detail allowance until renewal. |
| `CREDENTIAL_EXPIRED` | The stored token/finalKey were rejected. Re-add the credential or register again. |
| `NO_ACTIVE_ACCOUNT` | Add a credential on the Accounts page or activate an existing one. |
| `PYTHON_UNAVAILABLE` | Python or the bridge failed to start. Run `npm run setup:python` and check `PYTHON_BIN`. |
| `UPSTREAM_TIMEOUT` | The service call exceeded `PYTHON_TIMEOUT_MS`. Reduce batch size or raise the timeout in `.env`. |
| `RATE_LIMITED` | You hit one of the local rate limits (login: 10/15 min, lookups: 60/min, CAPTCHA: 20/min, registration: 10/h). Wait and try again. |

## Batch CSV format

- One column with phone numbers; a header row named `phone`, `phone_number`, `phonenumber`, or `nomor` is auto-detected, otherwise the first column is used.
- Indonesian `08…` numbers are normalized to `+62`; numbers for other countries must already include `+<country code>`.
- Limits: `BATCH_MAX_ROWS` (default 100) and `BATCH_MAX_FILE_BYTES` (default 1 MB). Rows that fail validation are marked failed and skipped; the run continues with valid rows.
- During processing you can cancel from the UI; the in-flight row is stopped and everything collected so far is exportable as CSV/JSON.

## Resetting the local state

Everything lives under `server/data/`:

```bash
# stop the server first
rmdir /s /q server\data       # Windows
# rm -rf server/data          # Linux/macOS
```

This removes stored credentials, results, and the generated dev access token. The directories are recreated with safe permissions on the next boot.
