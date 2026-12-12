"""按 npm pack 的格式把插件目录打成 .tgz（不依赖 node/npm）。

产物：dist/dsh-session-backdrop-<version>.tgz
包内所有文件位于 package/ 前缀下，仅包含 package.json 的 files 字段声明的路径，
外加 npm 始终包含的 package.json、README、LICENSE。
"""

import fnmatch
import json
import os
import tarfile

ROOT = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(ROOT, "dist")

ALWAYS = {"package.json", "README.md", "README", "LICENSE", "LICENSE.md"}


def collect(patterns):
    picked = set()
    for base, _dirs, names in os.walk(ROOT):
        if DIST in base:
            continue
        for name in names:
            full = os.path.join(base, name)
            rel = os.path.relpath(full, ROOT).replace("\\", "/")
            if rel.startswith("dist/") or rel.startswith("build.py"):
                continue
            if rel in ALWAYS:
                picked.add(rel)
                continue
            for pattern in patterns:
                if fnmatch.fnmatch(rel, pattern) or rel == pattern:
                    picked.add(rel)
                    break
                # files 里也可以写目录名，表示该目录下的全部文件
                if os.path.isdir(os.path.join(ROOT, pattern)) and rel.startswith(pattern.rstrip("/") + "/"):
                    picked.add(rel)
                    break
    return sorted(picked)


def main():
    manifest = json.load(open(os.path.join(ROOT, "package.json"), encoding="utf-8"))
    patterns = manifest.get("files", [])
    name = manifest["name"]
    version = manifest["version"]

    files = collect(patterns)
    os.makedirs(DIST, exist_ok=True)
    target = os.path.join(DIST, f"{name}-{version}.tgz")

    with tarfile.open(target, "w:gz", format=tarfile.GNU_FORMAT) as archive:
        for rel in files:
            info = archive.gettarinfo(os.path.join(ROOT, rel), arcname="package/" + rel)
            info.uid = info.gid = 0
            info.uname = info.gname = ""
            info.mode = 0o644
            with open(os.path.join(ROOT, rel), "rb") as handle:
                archive.addfile(info, handle)

    size = os.path.getsize(target)
    print(f"打包完成: {target}")
    print(f"体积: {size // 1024} KB，文件 {len(files)} 个")
    for rel in files:
        print("  package/" + rel)


if __name__ == "__main__":
    main()
