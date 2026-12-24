"""Compare module versions and copied sources with a local mstack checkout."""
import json
import sys
from pathlib import Path

registry, *apps = map(Path, sys.argv[1:])
modules = json.loads((registry / "mstack.json").read_text())["modules"]
if not apps:
    sys.exit("Pass at least one app directory")
failed = False
for app in apps:
    versions = json.loads((app / "mstack.json").read_text())["modules"]
    if not versions:
        sys.exit(f"{app}: missing module versions")
    template = app.resolve() == (registry / "services/template").resolve()
    for name, spec in modules.items():
        if name not in versions and any((app / f["to"]).exists() for f in spec["files"]):
            sys.exit(f"{app}: unversioned copy of {name}")
    for name, version in versions.items():
        spec = modules[name]
        changed = []
        for file in spec["files"]:
            src = (registry / file["from"]).read_bytes()
            dst = (app / file["to"]).read_bytes()
            # The reference template appends its own tests.
            if template and dst.startswith(src + b"\n#[cfg(test)]\n"):
                continue
            if dst != src:
                changed.append(file["to"])
        print(app, name, version, "registry", spec["version"], *changed)
        if changed or version != spec["version"]:
            failed = True
sys.exit(int(failed))
