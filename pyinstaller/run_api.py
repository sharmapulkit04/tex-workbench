"""
Entry point for PyInstaller bundling of tex_parse.app_api.

The tex_parse.app_api.server module exposes a main() function that
parses --port and --db from sys.argv and starts uvicorn.

CLI args (--port, --db) are passed through via sys.argv.
"""
import sys


def run():
    # Strategy 1: import main() from tex_parse.app_api.server
    try:
        from tex_parse.app_api.server import main
        main()
        return
    except (ImportError, AttributeError) as e:
        print(f"Strategy 1 failed: {e}", file=sys.stderr)

    # Strategy 2: run as module (equivalent to python -m tex_parse.app_api)
    try:
        import runpy
        sys.exit(runpy.run_module("tex_parse.app_api", run_name="__main__", alter_sys=True))
    except Exception as e:
        print(f"Strategy 2 failed: {e}", file=sys.stderr)

    # Strategy 3: create the app directly and run uvicorn
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=9120)
    parser.add_argument("--db", type=str, default=None)
    args, _ = parser.parse_known_args()

    try:
        from tex_parse.app_api.server import create_app
        import uvicorn
        app = create_app(db_path=args.db)
        uvicorn.run(app, host="127.0.0.1", port=args.port)
    except ImportError as e:
        print(f"ERROR: Could not find tex_parse.app_api entry point: {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    run()
