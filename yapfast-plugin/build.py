#!/usr/bin/env python3
"""Build the Yapfast plugin into plugin.wasm, the file its manifest names.

Follows scripts/wasm.py of https://github.com/yapfast/plugins: a locked release
build that keeps the paths of this computer out of the module.

Example:
    python build.py
"""

import os
import shutil
import subprocess
from pathlib import Path

rootDirectory = Path(__file__).resolve().parent
wasmTarget = "wasm32-unknown-unknown"


def build(outputDirectory: Path) -> Path:
    """Compile the crate.

    Args:
        outputDirectory: Folder for Cargo's output.

    Returns:
        Path of the module.

    Raises:
        subprocess.CalledProcessError: If Cargo fails.
    """
    homeDirectory = Path.home()
    # rustc applies the last prefix that matches, so the widest goes first.
    prefixes = {
        homeDirectory: "/home",
        Path(os.environ.get("CARGO_HOME", homeDirectory / ".cargo")): "/home/.cargo",
        Path(os.environ.get("RUSTUP_HOME", homeDirectory / ".rustup")): "/home/.rustup",
        rootDirectory: "/plugin",
    }
    environment = os.environ.copy()
    environment["CARGO_ENCODED_RUSTFLAGS"] = "\x1f".join(
        f"--remap-path-prefix={source}={replacement}" for source, replacement in prefixes.items()
    )
    subprocess.run(
        ["cargo", "build", "--locked", "--release", "--target", wasmTarget, "--target-dir", str(outputDirectory)],
        cwd=rootDirectory,
        env=environment,
        check=True,
    )
    return outputDirectory / wasmTarget / "release" / "stream_desk.wasm"


if __name__ == "__main__":
    shutil.copyfile(build(rootDirectory / "target"), rootDirectory / "plugin.wasm")
