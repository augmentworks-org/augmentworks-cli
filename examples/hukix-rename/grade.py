#!/usr/bin/env python3
"""Score a finished synthetic project with the pinned, local AugmentWorks CLI."""
import argparse
import ast
import io
import json
import os
from pathlib import Path
import secrets
import shutil
import subprocess
import sys
import tempfile
from threading import Thread
import tokenize
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = Path(__file__).resolve().parent
VERSION = "0.4.4"


def check_python(candidate, script):
    # Only use this on trusted synthetic worktrees. Python isolation is not a sandbox.
    env = {key: os.environ[key] for key in ("PATH", "SYSTEMROOT") if key in os.environ}
    try:
        result = subprocess.run(
            [sys.executable, "-I", "-B", "-c", script],
            cwd=candidate, env=env, stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE, text=True, timeout=10,
        )
    except subprocess.TimeoutExpired:
        print("Python check timed out", file=sys.stderr)
        return False
    if result.returncode:
        print(result.stderr.rstrip()[-1500:], file=sys.stderr)
    return result.returncode == 0


def observe(candidate):
    with tempfile.TemporaryDirectory() as scratch:
        work = Path(scratch)
        sources = {}
        for name in ("pricing.py", "cart.py"):
            path = candidate / name
            if path.is_file():
                sources[name] = path.read_bytes()
                (work / name).write_bytes(sources[name])
        # Keep the original acceptance tests independent of changes made by the agent.
        shutil.copyfile(HERE / "fixture/test_cart.py", work / "test_cart.py")

        try:
            new_definition = any(
                isinstance(node, ast.FunctionDef) and node.name == "item_total"
                for node in ast.parse(sources.get("pricing.py", b"")).body
            )
        except (SyntaxError, ValueError):
            new_definition = False

        try:
            old_name_gone = len(sources) == 2 and all(
                token.string != "line_total" for path in candidate.rglob("*.py")
                for token in tokenize.tokenize(io.BytesIO(path.read_bytes()).readline)
                if token.type == tokenize.NAME
            )
        except (OSError, SyntaxError, UnicodeError, tokenize.TokenError):
            old_name_gone = False

        caller_uses_new_function = check_python(work, """
import sys
from unittest.mock import Mock
sys.path.insert(0, '.')
import pricing
expected = object()
helper = Mock(return_value=expected)
assert callable(pricing.item_total)
pricing.item_total = helper
import cart
assert cart.cart_total(7, 19) is expected
helper.assert_called_once()
""")
        public_tests_pass = check_python(work, """
import sys, unittest
sys.path.insert(0, '.')
suite = unittest.defaultTestLoader.loadTestsFromName('test_cart')
result = unittest.TextTestRunner().run(suite)
sys.exit(0 if result.testsRun == 3 and result.wasSuccessful() else 1)
""")
    return dict(new_definition=new_definition, old_name_gone=old_name_gone,
                caller_uses_new_function=caller_uses_new_function,
                public_tests_pass=public_tests_pass)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("candidate", type=Path, help="finished fixture directory containing pricing.py and cart.py")
    parser.add_argument("--output-dir", required=True, type=Path, help="fresh directory for AugmentWorks reports")
    args = parser.parse_args()
    candidate = args.candidate.resolve()
    if not candidate.is_dir():
        parser.error("candidate must be a directory")
    token = secrets.token_hex(24)

    class Observer(BaseHTTPRequestHandler):
        def do_POST(self):
            if self.headers.get("Authorization") != "Bearer " + token:
                self.send_error(403)
                return
            self.rfile.read(int(self.headers.get("Content-Length", 0)))
            if self.path == "/task":
                data = {"answer": "Scoring the completed worktree.", "finished": True}
            elif self.path in ("/prepare", "/cleanup"):
                data = {"status": "ok"}
            elif self.path == "/observe":
                data = observe(candidate)
            else:
                self.send_error(404)
                return
            payload = json.dumps(data).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

        def log_message(self, *args):
            pass

    with ThreadingHTTPServer(("127.0.0.1", 0), Observer) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            env = {**os.environ, "CHATBOT_BASE_URL": f"http://127.0.0.1:{server.server_port}", "CHATBOT_API_KEY": token}
            # Avoid npm resolving to an unbuilt source checkout around this example.
            with tempfile.TemporaryDirectory() as cli_cwd:
                return subprocess.run(
                    ["npx", "--yes", f"@augmentworks/cli@{VERSION}", "test", "--local",
                     "-c", str(HERE / "augmentworks.yaml"), "--packet", str(HERE / "packet.json"),
                     "--output-dir", str(args.output_dir.resolve()), "--json"],
                    env=env, cwd=cli_cwd,
                ).returncode
        finally:
            server.shutdown()
            thread.join()


if __name__ == "__main__":
    sys.exit(main())
