#!/usr/bin/env python3
"""Rebrand an extracted Mozilla Firefox Windows x64 directory into Onde."""

import argparse
import os
import re
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BRANDING_DIR = ROOT / "branding"
CONFIG_DIR = ROOT / "config"

FILES_TO_REMOVE = [
    "updater.exe",
    "updater.ini",
    "update-settings.ini",
    "maintenanceservice.exe",
    "maintenanceservice_installer.exe",
    "default-browser-agent.exe",
    "pingsender.exe",
    "crashreporter.exe",
    "crashreporter.ini",
    "minidump-analyzer.exe",
]


def remove_mozilla_helpers(app_dir: Path) -> None:
    for rel in FILES_TO_REMOVE:
        p = app_dir / rel
        if p.exists():
            p.unlink()
            print(f"[rebrand] Removed {rel}")


def rename_executable(app_dir: Path) -> Path:
    ff_exe = app_dir / "firefox.exe"
    onde_exe = app_dir / "onde.exe"
    if ff_exe.exists():
        # Copy (do NOT delete) firefox.exe -> onde.exe:
        # Widevine CDM's VMP check in GMPChild::MakeCDMHostVerificationPaths verifies
        # untouched firefox.exe + firefox.exe.sig, plugin-container.exe.sig, and xul.dll.sig.
        shutil.copy2(ff_exe, onde_exe)
        print("[rebrand] Copied firefox.exe -> onde.exe (preserved intact firefox.exe for Widevine VMP)")
    elif not onde_exe.exists():
        raise FileNotFoundError(f"Neither firefox.exe nor onde.exe found in {app_dir}")

    for sig_name in ("firefox.exe.sig", "plugin-container.exe.sig", "xul.dll.sig"):
        sig_p = app_dir / sig_name
        print(f"[rebrand] Widevine VMP signature {sig_name}: {'OK' if sig_p.exists() else 'MISSING'}")

    ff_manifest = app_dir / "firefox.VisualElementsManifest.xml"
    onde_manifest = app_dir / "onde.VisualElementsManifest.xml"
    if ff_manifest.exists():
        shutil.copy2(ff_manifest, onde_manifest)
        print("[rebrand] Copied firefox.VisualElementsManifest.xml -> onde.VisualElementsManifest.xml")

    return onde_exe


def patch_application_ini(app_dir: Path) -> None:
    ini_path = app_dir / "application.ini"
    if not ini_path.exists():
        raise FileNotFoundError(f"application.ini not found in {app_dir}")

    text = ini_path.read_text(encoding="utf-8")
    lines = text.splitlines()
    out = []
    section = ""
    has_remoting = False

    for line in lines:
        stripped = line.strip()
        if stripped.startswith("[") and stripped.endswith("]"):
            section = stripped[1:-1]
            out.append(line)
            continue

        if section == "App":
            if stripped.startswith("Vendor="):
                out.append("Vendor=Onde")
                continue
            if stripped.startswith("Name="):
                out.append("Name=Onde")
                continue
            if stripped.startswith("RemotingName="):
                out.append("RemotingName=onde")
                has_remoting = True
                continue
            if stripped.startswith("ID="):
                out.append("ID=onde@onde-browser.org")
                continue
        elif section == "Crash Reporter":
            if stripped.startswith("Enabled="):
                out.append("Enabled=0")
                continue

        out.append(line)

    if not has_remoting:
        for idx, line in enumerate(out):
            if line == "Name=Onde":
                out.insert(idx + 1, "RemotingName=onde")
                break

    ini_path.write_text("\n".join(out) + "\n", encoding="utf-8")
    print("[rebrand] Patched application.ini")


def replace_visual_elements_and_icons(app_dir: Path) -> None:
    ve_dir = app_dir / "browser" / "VisualElements"
    if ve_dir.exists():
        mapping = {
            "VisualElements_70.png": BRANDING_DIR / "default64.png",
            "VisualElements_150.png": BRANDING_DIR / "default128.png",
        }
        for target_name, src in mapping.items():
            dst = ve_dir / target_name
            if dst.exists() and src.exists():
                shutil.copy2(src, dst)
                print(f"[rebrand] Replaced browser/VisualElements/{target_name}")

    icon_dir = app_dir / "browser" / "chrome" / "icons" / "default"
    icon_dir.mkdir(parents=True, exist_ok=True)
    shutil.copy2(BRANDING_DIR / "onde.ico", icon_dir / "default.ico")
    print("[rebrand] Installed browser/chrome/icons/default/default.ico")


def patch_brand_ftl(path: Path) -> None:
    text = path.read_text(encoding="utf-8")
    replacements = {
        "-brand-shorter-name": "Onde",
        "-brand-short-name": "Onde",
        "-brand-shortcut-name": "Onde",
        "-brand-full-name": "Onde",
        "-brand-product-name": "Onde",
        "-vendor-short-name": "Onde",
        "-brand-name": "Onde",
    }
    new_lines = []
    for line in text.splitlines():
        replaced = False
        for key, val in replacements.items():
            if re.match(rf"^\s*{re.escape(key)}\s*=", line):
                new_lines.append(f"{key} = {val}")
                replaced = True
                break
        if not replaced:
            new_lines.append(line)
    path.write_text("\n".join(new_lines) + "\n", encoding="utf-8")


def patch_brand_dtd(path: Path) -> None:
    text = path.read_text(encoding="utf-8")
    for entity in ("brandShorterName", "brandShortName", "brandFullName", "brandProductName", "vendorShortName"):
        text = re.sub(
            rf'(<!ENTITY\s+{entity}\s+)"[^"]*"',
            r'\1"Onde"',
            text,
        )
    path.write_text(text, encoding="utf-8")


def patch_brand_properties(path: Path) -> None:
    text = path.read_text(encoding="utf-8")
    for key in ("brandShorterName", "brandShortName", "brandFullName", "brandProductName", "vendorShortName"):
        text = re.sub(rf"(?m)^{key}\s*=.*$", f"{key}=Onde", text)
    path.write_text(text, encoding="utf-8")


def extract_omni_ja(omni_path: Path, dst_dir: Path, seven_zip: str) -> None:
    """Extract Mozilla's optimized omni.ja using unzip, 7z, or Python zipfile."""
    errors = []

    # 1) Try unzip (Git Bash's unzip handles Mozilla's optimized omni.ja reliably)
    unzip_candidates = [
        shutil.which("unzip"),
        r"C:\Program Files\Git\usr\bin\unzip.exe",
    ]
    for unzip_bin in unzip_candidates:
        if unzip_bin and Path(unzip_bin).exists():
            res = subprocess.run(
                [unzip_bin, "-q", "-o", str(omni_path), "-d", str(dst_dir)],
                capture_output=True,
                text=True,
            )
            if any(dst_dir.iterdir()):
                print(f"[rebrand] Extracted {omni_path.name} with {unzip_bin} (exit {res.returncode})")
                return
            errors.append(f"unzip ({unzip_bin}) exit={res.returncode}: {res.stderr.strip()}")

    # 2) Try 7z
    res = subprocess.run(
        [seven_zip, "x", "-y", f"-o{dst_dir}", str(omni_path)],
        capture_output=True,
        text=True,
    )
    if any(dst_dir.iterdir()):
        print(f"[rebrand] Extracted {omni_path.name} with {seven_zip} (exit {res.returncode})")
        return
    errors.append(f"7z ({seven_zip}) exit={res.returncode}: {res.stdout.strip()} {res.stderr.strip()}")

    # 3) Fallback to Python zipfile
    try:
        with zipfile.ZipFile(omni_path, "r") as zf:
            zf.extractall(dst_dir)
        if any(dst_dir.iterdir()):
            print(f"[rebrand] Extracted {omni_path.name} with Python zipfile")
            return
    except Exception as exc:
        errors.append(f"zipfile: {exc}")

    raise RuntimeError(f"Failed to extract {omni_path}:\n" + "\n".join(errors))


def patch_omni_ja(omni_path: Path, seven_zip: str) -> None:
    if not omni_path.exists():
        print(f"[rebrand] Skipping missing {omni_path}")
        return

    print(f"[rebrand] Patching {omni_path}...")
    with tempfile.TemporaryDirectory(prefix="onde_omni_") as tmp:
        tmp_dir = Path(tmp) / "extracted"
        tmp_dir.mkdir(parents=True, exist_ok=True)
        extract_omni_ja(omni_path, tmp_dir, seven_zip)

        patched_files = 0

        for p in tmp_dir.rglob("brand.ftl"):
            patch_brand_ftl(p)
            patched_files += 1
        for p in tmp_dir.rglob("brand.dtd"):
            patch_brand_dtd(p)
            patched_files += 1
        for p in tmp_dir.rglob("brand.properties"):
            patch_brand_properties(p)
            patched_files += 1

        icon_map = {
            "about-logo.png": BRANDING_DIR / "about-logo.png",
            "about-logo@2x.png": BRANDING_DIR / "about-logo@2x.png",
            "about-logo.svg": BRANDING_DIR / "onde.svg",
            "firefox-logo.svg": BRANDING_DIR / "onde.svg",
            "about-wordmark.svg": BRANDING_DIR / "onde-wordmark.svg",
            "firefox-wordmark.svg": BRANDING_DIR / "onde-wordmark.svg",
            "icon16.png": BRANDING_DIR / "default16.png",
            "icon32.png": BRANDING_DIR / "default32.png",
            "icon48.png": BRANDING_DIR / "default48.png",
            "icon64.png": BRANDING_DIR / "default64.png",
            "icon128.png": BRANDING_DIR / "default128.png",
            "default16.png": BRANDING_DIR / "default16.png",
            "default32.png": BRANDING_DIR / "default32.png",
            "default48.png": BRANDING_DIR / "default48.png",
            "default64.png": BRANDING_DIR / "default64.png",
            "default128.png": BRANDING_DIR / "default128.png",
            "firefox.ico": BRANDING_DIR / "onde.ico",
            "document.ico": BRANDING_DIR / "onde.ico",
        }
        # Replace matching branding files across branding/ and activity-stream/
        for candidate in tmp_dir.rglob("*"):
            if candidate.is_file() and candidate.name in icon_map:
                rel_posix = candidate.relative_to(tmp_dir).as_posix()
                if (
                    "/branding/" in rel_posix
                    or "/activity-stream/" in rel_posix
                    or candidate.name in ("firefox-wordmark.svg", "about-wordmark.svg", "about-logo.png", "about-logo@2x.png")
                ):
                    src = icon_map[candidate.name]
                    if src.exists():
                        shutil.copy2(src, candidate)
                        patched_files += 1

        print(f"[rebrand] Patched {patched_files} branding files inside {omni_path.name}")

        repacked = Path(tmp) / "omni_repacked.ja"
        with zipfile.ZipFile(repacked, "w", compression=zipfile.ZIP_STORED) as zf:
            for file_path in sorted(tmp_dir.rglob("*")):
                if file_path.is_file():
                    arcname = file_path.relative_to(tmp_dir).as_posix()
                    zf.write(file_path, arcname)

        os.chmod(omni_path, 0o666)
        omni_path.unlink()
        shutil.copy2(repacked, omni_path)
        print(f"[rebrand] Repacked {omni_path} ({omni_path.stat().st_size / (1024*1024):.1f} MB)")


def install_config_files(app_dir: Path) -> None:
    if not CONFIG_DIR.exists():
        return
    for src in CONFIG_DIR.rglob("*"):
        if src.is_file():
            rel = src.relative_to(CONFIG_DIR)
            dst = app_dir / rel
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, dst)
            print(f"[rebrand] Installed config {rel.as_posix()}")

    (app_dir / "browser" / ".purgecaches").touch()


def patch_exe_resources(onde_exe: Path, rcedit: str, version: str) -> None:
    ico = BRANDING_DIR / "onde.ico"
    cmd = [
        rcedit,
        str(onde_exe),
        "--set-icon", str(ico),
        "--set-file-version", version,
        "--set-product-version", version,
        "--set-version-string", "ProductName", "Onde",
        "--set-version-string", "FileDescription", "Onde",
        "--set-version-string", "CompanyName", "Onde",
        "--set-version-string", "InternalName", "Onde",
        "--set-version-string", "OriginalFilename", "onde.exe",
        "--set-version-string", "LegalCopyright", "Onde Browser (Mozilla Gecko / MPL-2.0)",
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        print(f"[rebrand] rcedit stdout: {res.stdout}")
        print(f"[rebrand] rcedit stderr: {res.stderr}")
        raise RuntimeError(f"rcedit failed with exit code {res.returncode}")
    print(f"[rebrand] Patched PE resources on {onde_exe.name}")


def main():
    parser = argparse.ArgumentParser(description="Rebrand Firefox Windows x64 into Onde")
    parser.add_argument("--app-dir", required=True, help="Path to extracted Firefox core directory")
    parser.add_argument("--version", default="0.1.0.0", help="Onde version (4-part numeric for PE header)")
    parser.add_argument("--seven-zip", default="7z", help="Path to 7z executable")
    parser.add_argument("--rcedit", default="", help="Optional path to rcedit-x64.exe")
    args = parser.parse_args()

    app_dir = Path(args.app_dir).resolve()
    if not app_dir.exists():
        raise FileNotFoundError(f"App directory does not exist: {app_dir}")

    remove_mozilla_helpers(app_dir)
    onde_exe = rename_executable(app_dir)
    patch_application_ini(app_dir)
    replace_visual_elements_and_icons(app_dir)
    patch_omni_ja(app_dir / "browser" / "omni.ja", args.seven_zip)
    install_config_files(app_dir)

    if args.rcedit:
        patch_exe_resources(onde_exe, args.rcedit, args.version)

    print("[rebrand] Done!")


if __name__ == "__main__":
    main()
