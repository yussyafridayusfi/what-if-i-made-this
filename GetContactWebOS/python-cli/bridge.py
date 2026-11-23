#!/usr/bin/env python3
"""Line-oriented JSON bridge for the local GetContact WebOS backend.

This file does not implement any GetContact protocol logic. It imports the
unmodified upstream ``gtc.py`` and exposes a small, allow-listed set of
functions. Input arrives as JSON on stdin; output is JSON on stdout. No
command is accepted from stdin, and no shell is involved.
"""

from __future__ import annotations

import json
import platform
import re
import sys
import time
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))

import gtc  # noqa: E402

MAX_BATCH_ROWS = 100
MIN_BATCH_DELAY = 1.5
MAX_BATCH_DELAY = 30.0
MAX_CAPTCHA_BYTES = 2 * 1024 * 1024
ALLOWED_COMMANDS = {
    "status",
    "accounts",
    "account-add",
    "account-use",
    "account-remove",
    "lookup",
    "quota",
    "captcha-start",
    "captcha-refresh",
    "captcha-verify",
    "batch",
}
SAFE_NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9 ._-]{0,63}$")
SAFE_DEVICE = re.compile(r"^[A-Za-z0-9_-]{8,128}$")
HEX_KEY = re.compile(r"^[a-fA-F0-9]{64}$")
SECRET_LIKE = re.compile(r"\b[a-fA-F0-9]{64,}\b")


class BridgeError(Exception):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code
        self.message = message


def emit(value: dict[str, Any]) -> None:
    print(json.dumps(value, ensure_ascii=False, separators=(",", ":")), flush=True)


def fail(code: str, message: str, exit_code: int = 1) -> None:
    emit({"ok": False, "error": {"code": code, "message": redact(message)}})
    raise SystemExit(exit_code)


def redact(value: str) -> str:
    text = SECRET_LIKE.sub("[redacted]", str(value))
    return text[:800]


def read_payload() -> dict[str, Any]:
    raw = sys.stdin.read(2_000_000)
    if not raw.strip():
        return {}
    try:
        payload = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise BridgeError("INVALID_INPUT", "Request body was not valid JSON.") from exc
    if not isinstance(payload, dict):
        raise BridgeError("INVALID_INPUT", "Request body must be a JSON object.")
    return payload


def mask_phone(phone: str | None) -> str | None:
    if not phone:
        return None
    digits = re.sub(r"\D", "", phone)
    if len(digits) <= 6:
        return "*" * len(digits)
    return f"{phone[:4]}****{digits[-2:]}"


def public_account(name: str, cred: dict, active: bool) -> dict[str, Any]:
    phone = cred.get("phoneNumber") or None
    return {
        "id": name,
        "name": name,
        "phoneMasked": mask_phone(phone),
        "description": cred.get("description") or "",
        "active": active,
        "hasPhone": bool(phone),
    }


def require_account(payload: dict[str, Any]) -> tuple[str, dict]:
    store = gtc.load_store()
    account = payload.get("account") or None
    if account is not None and (not isinstance(account, str) or not SAFE_NAME.match(account)):
        raise BridgeError("INVALID_ACCOUNT", "Account name is not valid.")
    try:
        name, cred = gtc.get_cred(store, account)
    except gtc.GtcError:
        # The upstream helper requires an explicitly marked active credential.
        # As a convenience, when an exact account was not requested and the
        # local store holds exactly one credential, use that one.
        if account is not None:
            raise
        credentials = store.get("credentials", {})
        if len(credentials) != 1:
            raise
        fallback_name, fallback_cred = next(iter(credentials.items()))
        return fallback_name, fallback_cred
    for key in ("token", "finalKey", "clientDeviceId"):
        if not isinstance(cred.get(key), str) or not cred[key]:
            raise BridgeError(
                "BROKEN_CREDENTIAL",
                "The selected credential is missing required fields. Remove and re-add it.",
            )
    return name, cred


def profile_value(profile: dict[str, Any], key: str) -> Any:
    value = profile.get(key)
    if value is None or value == "":
        return None
    if isinstance(value, (str, int, float, bool)):
        return value
    return str(value)


def sanitize_lookup(body: dict[str, Any], phone: str, account: str, source: str) -> dict[str, Any]:
    raw_profile = gtc.dig(body, "result.profile")
    raw_tags = gtc.dig(body, "result.tags")

    profile_present = isinstance(raw_profile, dict)
    profile = raw_profile if profile_present else None
    fields = {}
    if profile is not None:
        for key in ("displayName", "name", "surname", "phoneNumber", "displayNumber", "tagCount", "email"):
            fields[key] = profile_value(profile, key)

    tags = []
    if isinstance(raw_tags, list):
        for item in raw_tags:
            if not isinstance(item, dict):
                continue
            tag = item.get("tag")
            if not isinstance(tag, str) or not tag.strip():
                continue
            count = item.get("count")
            tags.append(
                {
                    "tag": tag.strip(),
                    "count": count if isinstance(count, (int, float)) else None,
                }
            )

    reported_tag_count = fields.get("tagCount") if profile is not None else None
    computed_tag_count = len(tags)
    available_fields = [key for key, value in fields.items() if value not in (None, "")]
    return {
        "phone": phone,
        "account": account,
        "source": source,
        "fetchedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "profile": fields,
        "profilePresent": profile_present,
        "tags": tags,
        "tagCount": reported_tag_count if isinstance(reported_tag_count, (int, float)) else computed_tag_count,
        "reportedTagCount": reported_tag_count if isinstance(reported_tag_count, (int, float)) else None,
        "availableFields": available_fields,
        "unavailableFields": [key for key in fields if key not in available_fields],
        "hasData": bool(profile_present and (available_fields or profile)) or bool(tags),
    }


def do_status(_: dict[str, Any]) -> dict[str, Any]:
    store = gtc.load_store()
    return {
        "ok": True,
        "data": {
            "pythonVersion": platform.python_version(),
            "platform": platform.system(),
            "configDir": str(gtc.CONFIG_DIR),
            "credentialsFileExists": gtc.CRED_FILE.exists(),
            "activeAccount": store.get("active"),
            "accountCount": len(store.get("credentials", {})),
        },
    }


def do_accounts(_: dict[str, Any]) -> dict[str, Any]:
    store = gtc.load_store()
    active = store.get("active")
    credentials = store.get("credentials", {})
    accounts = [
        public_account(name, cred, name == active)
        for name, cred in credentials.items()
        if isinstance(cred, dict)
    ]
    return {"ok": True, "data": {"accounts": accounts, "active": active}}


def do_account_add(payload: dict[str, Any]) -> dict[str, Any]:
    name = payload.get("name")
    token = payload.get("token")
    final_key = payload.get("finalKey")
    phone = payload.get("phone") or ""
    device_id = payload.get("deviceId") or gtc.new_device_id()
    description = payload.get("description") or ""

    if not isinstance(name, str) or not SAFE_NAME.match(name):
        raise BridgeError("INVALID_ACCOUNT", "Use 1-64 letters, numbers, spaces, dots, dashes, or underscores.")
    if not isinstance(token, str) or not (8 <= len(token) <= 4096):
        raise BridgeError("INVALID_TOKEN", "Token must be between 8 and 4096 characters.")
    if any(char in token for char in "\r\n\t"):
        raise BridgeError("INVALID_TOKEN", "Token contains invalid characters.")
    if not isinstance(final_key, str) or not HEX_KEY.match(final_key):
        raise BridgeError("INVALID_FINAL_KEY", "Final key must be 64 hexadecimal characters.")
    if not isinstance(device_id, str) or not SAFE_DEVICE.match(device_id):
        raise BridgeError("INVALID_DEVICE_ID", "Device ID must be 8-128 letters, numbers, dashes, or underscores.")
    if not isinstance(description, str) or len(description) > 200:
        raise BridgeError("INVALID_DESCRIPTION", "Description must be 200 characters or fewer.")
    if phone:
        if not isinstance(phone, str) or not re.match(r"^\+[1-9]\d{7,14}$", phone):
            raise BridgeError("INVALID_PHONE", "Account phone must be in E.164 format, for example +628123456789.")
    if not isinstance(payload.get("overwrite"), bool):
        overwrite = False
    else:
        overwrite = payload["overwrite"]

    store = gtc.load_store()
    credentials = store.setdefault("credentials", {})
    if name in credentials and not overwrite:
        raise BridgeError("ACCOUNT_EXISTS", f"An account named '{name}' already exists.")

    credentials[name] = {
        "description": description,
        "phoneNumber": phone,
        "clientDeviceId": device_id,
        "finalKey": final_key.lower(),
        "token": token,
    }
    if not store.get("active"):
        store["active"] = name
    gtc.save_store(store)
    return {"ok": True, "data": {"account": public_account(name, credentials[name], store.get("active") == name)}}


def do_account_use(payload: dict[str, Any]) -> dict[str, Any]:
    name = payload.get("name")
    if not isinstance(name, str) or not SAFE_NAME.match(name):
        raise BridgeError("INVALID_ACCOUNT", "Account name is not valid.")
    store = gtc.load_store()
    credentials = store.get("credentials", {})
    if name not in credentials:
        raise BridgeError("ACCOUNT_NOT_FOUND", "Account not found.")
    store["active"] = name
    gtc.save_store(store)
    return {"ok": True, "data": {"active": name}}


def do_account_remove(payload: dict[str, Any]) -> dict[str, Any]:
    name = payload.get("name")
    if not isinstance(name, str) or not SAFE_NAME.match(name):
        raise BridgeError("INVALID_ACCOUNT", "Account name is not valid.")
    store = gtc.load_store()
    credentials = store.setdefault("credentials", {})
    if name not in credentials:
        raise BridgeError("ACCOUNT_NOT_FOUND", "Account not found.")
    del credentials[name]
    if store.get("active") == name:
        store["active"] = next(iter(credentials), None)
    gtc.save_store(store)
    return {"ok": True, "data": {"removed": name, "active": store.get("active")}}


def do_lookup(payload: dict[str, Any]) -> dict[str, Any]:
    source = payload.get("type", "profile")
    if source not in ("profile", "tags"):
        raise BridgeError("INVALID_TYPE", "Lookup type must be profile or tags.")
    phone_raw = payload.get("phone")
    if not isinstance(phone_raw, str) or not phone_raw.strip():
        raise BridgeError("INVALID_PHONE", "Phone number is required.")
    account, cred = require_account(payload)
    phone = gtc.normalize_phone(phone_raw)
    body = gtc.api_search(cred, phone, source)
    return {"ok": True, "data": sanitize_lookup(body, phone, account, source)}


def do_quota(payload: dict[str, Any]) -> dict[str, Any]:
    account, cred = require_account(payload)
    body = gtc.api_subscription(cred)
    usage = gtc.dig(body, "result.subscriptionInfo.usage") or {}
    quota: dict[str, Any] = {}
    for key in ("search", "numberDetail"):
        item = usage.get(key) if isinstance(usage, dict) else None
        if not isinstance(item, dict):
            quota[key] = {"remaining": None, "limit": None, "used": None}
            continue
        remaining = item.get("remainingCount")
        limit = item.get("limit")
        used = None
        if isinstance(remaining, (int, float)) and isinstance(limit, (int, float)):
            used = max(limit - remaining, 0)
        quota[key] = {
            "remaining": remaining if isinstance(remaining, (int, float)) else None,
            "limit": limit if isinstance(limit, (int, float)) else None,
            "used": used,
        }
    return {
        "ok": True,
        "data": {
            "account": account,
            "search": quota["search"],
            "numberDetail": quota["numberDetail"],
            "renewDate": gtc.dig(body, "result.subscriptionInfo.renewDate"),
            "fetchedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        },
    }


def captcha_from_body(body: dict[str, Any]) -> str | None:
    image = gtc.dig(body, "result.image")
    if not isinstance(image, str) or not image.strip():
        return None
    if len(image) > MAX_CAPTCHA_BYTES:
        raise BridgeError("CAPTCHA_TOO_LARGE", "The CAPTCHA image exceeded the local safety limit.")
    return image


def do_captcha_start(payload: dict[str, Any]) -> dict[str, Any]:
    account, cred = require_account(payload)
    common = dict(token=cred["token"], final_key=cred["finalKey"], device_id=cred["clientDeviceId"])
    code, body = gtc.gtc_call("/v2.8/refresh-code", {"token": cred["token"]}, **common)
    image = captcha_from_body(body)
    if not image:
        raise BridgeError(
            "NO_CAPTCHA",
            "No CAPTCHA was returned. The account may not be blocked, or the service changed its response.",
        )
    return {"ok": True, "data": {"account": account, "image": image, "httpStatus": code}}


def do_captcha_verify(payload: dict[str, Any]) -> dict[str, Any]:
    answer = payload.get("answer")
    if not isinstance(answer, str) or not answer.strip():
        raise BridgeError("INVALID_CAPTCHA", "Enter the CAPTCHA text.")
    answer = answer.strip()
    if len(answer) > 32:
        raise BridgeError("INVALID_CAPTCHA", "CAPTCHA answer is too long.")
    account, cred = require_account(payload)
    common = dict(token=cred["token"], final_key=cred["finalKey"], device_id=cred["clientDeviceId"])
    code, body = gtc.gtc_call(
        "/v2.8/verify-code",
        {"validationCode": answer, "token": cred["token"]},
        **common,
    )
    meta_code = gtc.dig(body, "meta.httpStatusCode")
    verified = code == 200 and meta_code == 200
    image = captcha_from_body(body)
    message = None if verified else (gtc.dig(body, "meta.errorMessage") or "The CAPTCHA answer was not accepted.")
    return {
        "ok": True,
        "data": {
            "account": account,
            "verified": verified,
            "image": image,
            "message": message,
            "httpStatus": code,
        },
    }


def do_batch(payload: dict[str, Any]) -> None:
    phones = payload.get("phones")
    if not isinstance(phones, list) or not phones:
        raise BridgeError("INVALID_BATCH", "Batch must contain at least one phone number.")
    if len(phones) > MAX_BATCH_ROWS:
        raise BridgeError("BATCH_TOO_LARGE", f"Batch limit is {MAX_BATCH_ROWS} rows.")
    delay = payload.get("delay", MIN_BATCH_DELAY)
    if not isinstance(delay, (int, float)) or delay < MIN_BATCH_DELAY or delay > MAX_BATCH_DELAY:
        raise BridgeError(
            "INVALID_DELAY",
            f"Delay must be between {MIN_BATCH_DELAY} and {MAX_BATCH_DELAY} seconds.",
        )
    source = payload.get("type", "tags")
    if source not in ("profile", "tags"):
        raise BridgeError("INVALID_TYPE", "Lookup type must be profile or tags.")
    account, cred = require_account(payload)

    emit({"type": "start", "total": len(phones), "account": account, "delay": delay, "lookupType": source})
    succeeded = 0
    failed = 0
    for index, item in enumerate(phones):
        started = time.monotonic()
        raw_phone = item.get("phone") if isinstance(item, dict) else item
        row_id = item.get("rowId") if isinstance(item, dict) else str(index + 1)
        try:
            if not isinstance(raw_phone, str) or not raw_phone.strip():
                raise BridgeError("INVALID_PHONE", "Phone number is empty.")
            phone = gtc.normalize_phone(raw_phone)
            body = gtc.api_search(cred, phone, source)
            data = sanitize_lookup(body, phone, account, source)
            emit(
                {
                    "type": "row",
                    "index": index,
                    "rowId": row_id,
                    "status": "ok",
                    "data": data,
                    "durationMs": round((time.monotonic() - started) * 1000),
                }
            )
            succeeded += 1
        except Exception as exc:  # noqa: BLE001 - per-row failures must not stop the batch
            message = str(exc) if isinstance(exc, (BridgeError, gtc.GtcError)) else type(exc).__name__
            emit(
                {
                    "type": "row",
                    "index": index,
                    "rowId": row_id,
                    "status": "error",
                    "error": redact(message),
                    "durationMs": round((time.monotonic() - started) * 1000),
                }
            )
            failed += 1
        if index < len(phones) - 1:
            time.sleep(float(delay))
    emit({"type": "done", "succeeded": succeeded, "failed": failed, "total": len(phones)})


def main() -> int:
    if len(sys.argv) != 2 or sys.argv[1] not in ALLOWED_COMMANDS:
        fail("INVALID_COMMAND", "Unsupported bridge command.")
    command = sys.argv[1]
    try:
        payload = read_payload()
        if command == "status":
            emit(do_status(payload))
        elif command == "accounts":
            emit(do_accounts(payload))
        elif command == "account-add":
            emit(do_account_add(payload))
        elif command == "account-use":
            emit(do_account_use(payload))
        elif command == "account-remove":
            emit(do_account_remove(payload))
        elif command == "lookup":
            emit(do_lookup(payload))
        elif command == "quota":
            emit(do_quota(payload))
        elif command == "captcha-start":
            emit(do_captcha_start(payload))
        elif command == "captcha-refresh":
            emit(do_captcha_start(payload))
        elif command == "captcha-verify":
            emit(do_captcha_verify(payload))
        elif command == "batch":
            do_batch(payload)
        return 0
    except BridgeError as exc:
        fail(exc.code, exc.message)
    except gtc.GtcError as exc:
        fail("GTC_ERROR", str(exc))
    except FileNotFoundError:
        fail("CREDENTIAL_STORE_ERROR", "The credential store could not be read.")
    except PermissionError:
        fail("CREDENTIAL_STORE_ERROR", "The credential store could not be accessed.")
    except json.JSONDecodeError:
        fail("UPSTREAM_ERROR", "The upstream service returned an invalid response.")
    except Exception as exc:  # noqa: BLE001 - convert all failures to safe JSON
        fail("UNEXPECTED_ERROR", f"{type(exc).__name__}: {str(exc)}")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
