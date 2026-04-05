"""
Entry point for PyInstaller bundling of tex_parse.api.

Handles multiple ways tex_parse.api might expose its entry point:
1. tex_parse.api.main() function
2. python -m tex_parse.api (runpy)
3. Direct uvicorn invocation as fallback

CLI args (--port, --db) are passed through via sys.argv.
"""
import sys


def run():
    # Strategy 1: try importing a main() function directly
    try:
        from tex_parse.api import main
        main()
        return
    except (ImportError, AttributeError):
        pass

    # Strategy 2: run as module (equivalent to python -m tex_parse.api)
    try:
        import runpy
        sys.exit(runpy.run_module("tex_parse.api", run_name="__main__", alter_sys=True))
    except Exception:
        pass

    # Strategy 3: find the FastAPI app and run uvicorn directly
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=9120)
    parser.add_argument("--db", type=str, default=None)
    args, _ = parser.parse_known_args()

    # Set DB path env var if provided (common pattern for tex_parse)
    import os
    if args.db:
        os.environ["TEX_PARSE_DB"] = args.db

    try:
        from tex_parse.api import app
        import uvicorn
        uvicorn.run(app, host="127.0.0.1", port=args.port, log_level="warning")
    except ImportError:
        print("ERROR: Could not find tex_parse.api entry point", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    run()
