# -*- mode: python ; coding: utf-8 -*-
"""
PyInstaller spec for bundling tex_parse.api into a standalone directory.

Usage:
    cd pyinstaller && pyinstaller tex-parse-api.spec

Output:
    pyinstaller/dist/tex-parse-api/tex-parse-api   (standalone executable)
"""

import os
import importlib

# Locate the tex_parse package so PyInstaller can find all its data files
tex_parse_pkg = importlib.import_module("tex_parse")
tex_parse_path = os.path.dirname(tex_parse_pkg.__file__)

a = Analysis(
    ["run_api.py"],
    pathex=[],
    binaries=[],
    datas=[
        # Include the entire tex_parse package (picks up any data files, templates, etc.)
        (tex_parse_path, "tex_parse"),
    ],
    hiddenimports=[
        "tex_parse",
        "tex_parse.app_api",
        "tex_parse.app_api.server",
        "tex_parse.app_api.routes",
        "tex_parse.app_api.models",
        "uvicorn",
        "uvicorn.logging",
        "uvicorn.loops",
        "uvicorn.loops.auto",
        "uvicorn.protocols",
        "uvicorn.protocols.http",
        "uvicorn.protocols.http.auto",
        "uvicorn.protocols.websockets",
        "uvicorn.protocols.websockets.auto",
        "uvicorn.lifespan",
        "uvicorn.lifespan.on",
        "fastapi",
        "starlette",
        "pydantic",
        "sqlite3",
    ],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    noarchive=False,
)

pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name="tex-parse-api",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    console=True,
)

coll = COLLECT(
    exe,
    a.binaries,
    a.datas,
    strip=False,
    upx=False,
    name="tex-parse-api",
)
