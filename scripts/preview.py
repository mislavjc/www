import json
import os
import re
import sys
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from zipfile import ZipFile


def extract():
    root = Path("dist")
    root.mkdir()
    with ZipFile(Path(os.environ["RUNNER_TEMP"]) / "preview.zip") as archive:
        files = archive.infolist()
        if len(files) > 5000 or sum(f.file_size for f in files) > 128 * 1024**2:
            raise ValueError("Preview exceeds the static site budget")
        for entry in files:
            if not all(re.fullmatch(r"[a-zA-Z0-9_@-][a-zA-Z0-9_@.-]*", part)
                       for part in entry.filename.split("/")):
                raise ValueError("Unexpected preview asset path")
            path = root / entry.filename
            path.parent.mkdir(parents=True, exist_ok=True)
            with path.open("xb") as output:
                output.write(archive.read(entry))


def preview(action):
    pr = os.environ["PR"]
    if not re.fullmatch(r"[1-9]\d*", pr):
        raise ValueError("Invalid pull request number")
    name = f"pr-{pr}"
    account = os.environ["CLOUDFLARE_ACCOUNT_ID"]
    token = os.environ["CLOUDFLARE_API_TOKEN"]
    endpoint = f"https://api.cloudflare.com/client/v4/accounts/{account}/workers/workers/www-review/previews/"

    def api(path, method="GET"):
        req = Request(endpoint + path, method=method, headers={"Authorization": f"Bearer {token}"})
        with urlopen(req, timeout=30) as response:
            return json.load(response)["result"]

    try:
        current = api(name)
    except HTTPError as error:
        if action == "delete" and error.code == 404:
            return
        raise
    if current["name"] != name:
        raise ValueError("Unexpected preview name")
    if action == "delete":
        api(current["id"], "DELETE")
        return
    latest = api(current["id"] + "/deployments/latest")
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as summary:
        for label, item in [("Preview", current), ("This deployment", latest)]:
            url = item["urls"][0]
            if not re.fullmatch(r"https://[a-z0-9-]+-www-review\.mislavjc\.workers\.dev", url):
                raise ValueError("Unexpected preview URL")
            print(f"- [{label}]({url})", file=summary)


if __name__ == "__main__":
    if sys.argv[1] == "extract":
        extract()
    elif sys.argv[1] in ("delete", "summary"):
        preview(sys.argv[1])
    else:
        raise ValueError("Unknown preview operation")
