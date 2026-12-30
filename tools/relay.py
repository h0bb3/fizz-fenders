#!/usr/bin/env python3
"""Compatibility launcher for the original LAN shortcut."""
import argparse
import os
from pathlib import Path

parser = argparse.ArgumentParser(description="Start the Fizz Fenders LAN server")
parser.add_argument("--ip", help="local address to bind")
parser.add_argument("--port", type=int, choices=range(8640, 8700), default=8648)
args = parser.parse_args()
os.environ["PORT"] = str(args.port)
if args.ip:
    os.environ["BIND"] = args.ip
server = Path(__file__).resolve().parents[1] / "link/server/server.js"
os.execlp("node", "node", str(server))
