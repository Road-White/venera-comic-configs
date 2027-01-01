import datetime as dt
import json
import pathlib
import re
import sys
import urllib.parse

KEY = re.compile(r"^[a-zA-Z][a-zA-Z0-9_]*$")
VERSION = re.compile(r"^\d+\.\d+\.\d+$")
MAX_REVIEW_DAYS = 90


def https_url(value):
    if not isinstance(value, str):
        raise ValueError("URL must be a string")
    u = urllib.parse.urlsplit(value)
    if u.scheme != "https" or not u.hostname or u.username or u.password or u.fragment:
        raise ValueError("Use HTTPS without credentials or fragment")
    if u.port not in (None, 443) or u.hostname in ("localhost", "127.0.0.1", "::1") or "." not in u.hostname:
        raise ValueError("Use a public HTTPS host")
    import ipaddress
    try:
        ipaddress.ip_address(u.hostname)
    except ValueError:
        pass
    else:
        raise ValueError("Use an approved DNS name, not an IP address")
    return value


def common_entry(entry, seen, today):
    key = entry.get("key", "")
    if not isinstance(key, str) or not KEY.fullmatch(key) or key in seen:
        raise ValueError("Invalid or duplicate source key")
    seen.add(key)
    if not isinstance(entry.get("name"), str) or not entry["name"].strip():
        raise ValueError("Source name is required")
    if not isinstance(entry.get("version"), str) or not VERSION.fullmatch(entry["version"]):
        raise ValueError("Version must be X.Y.Z")
    https_url(entry["rightsUrl"])
    if entry.get("status") not in ("active", "disabled"):
        raise ValueError("Invalid status")
    reviewed = dt.date.fromisoformat(entry["lastReviewed"])
    if reviewed > today:
        raise ValueError("Review date cannot be in the future")
    if entry["status"] == "active" and (today - reviewed).days > MAX_REVIEW_DAYS:
        raise ValueError("Active source needs manual rights/address re-review")

def render(catalog, root, today):
    if catalog.get("schemaVersion") != 1 or not isinstance(catalog.get("sources"), list):
        raise ValueError("Invalid catalog schema version or sources")
    seen = set()
    published = []
    for entry in catalog["sources"]:
        common_entry(entry, seen, today)
        name = entry.get("fileName", "")
        if not isinstance(name, str) or not re.fullmatch(r"[A-Za-z0-9_-]+\.js", name):
            raise ValueError("fileName must be a simple JS basename")
        # Never execute or fetch an untrusted plugin during catalog validation.
        url = entry.get("url")
        if url is not None:
            https_url(url)
        elif entry["status"] == "active" and not (root / name).is_file():
            raise ValueError("Active relative plugin does not exist")
        if entry["status"] == "active":
            item = {k: entry[k] for k in ("name", "fileName", "key", "version")}
            if url is not None:
                item["url"] = url
            description = entry.get("description")
            if description is not None:
                if (not isinstance(description, str) or not description.strip()
                        or len(description) > 300 or any(ord(c) < 32 or ord(c) == 127 for c in description)):
                    raise ValueError("Invalid optional source description")
                item["description"] = description
            published.append(item)
    return sorted(published, key=lambda x: x["key"])


def main():
    root = pathlib.Path(__file__).resolve().parent
    catalog = json.loads((root / "catalog.json").read_text(encoding="utf-8"))
    expected = json.dumps(render(catalog, root, dt.date.today()), ensure_ascii=False, indent=2) + "\n"
    target = root / "index.json"
    if "--check" in sys.argv:
        if target.read_text(encoding="utf-8") != expected:
            raise SystemExit("index.json is stale; run python3 validate.py")
    else:
        target.write_text(expected, encoding="utf-8")


if __name__ == "__main__":
    main()
