#!/usr/bin/env python3
"""零依赖静态服务器：在电脑本机或同一局域网立即打开忍界生存战网页版。

用法：
    python serve.py                # 默认端口 8765，监听 0.0.0.0
    python serve.py 8080           # 指定端口

正式公网/HTTPS 部署时，直接把本目录全部文件上传到任意静态托管即可。
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import socket
import sys


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".webmanifest": "application/manifest+json",
        ".js": "text/javascript; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".html": "text/html; charset=utf-8",
        ".png": "image/png",
    }

    def end_headers(self):
        if self.path.split("?", 1)[0].endswith((".html", ".js", ".webmanifest", "sw.js")):
            self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def log_message(self, fmt, *args):
        # 保持控制台简洁；需要排查时改为 super().log_message(fmt, *args)
        pass


def lan_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except OSError:
        return None


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    root = str(Path(__file__).resolve().parent)
    handler = partial(Handler, directory=root)
    server = ThreadingHTTPServer(("0.0.0.0", port), handler)
    print("忍界生存战 v3.7.3 全平台网页版已启动！")
    print(f"本机地址：   http://127.0.0.1:{port}/")
    ip = lan_ip()
    if ip:
        print(f"局域网地址： http://{ip}:{port}/   （手机连同一个 Wi-Fi 打开）")
    print("按 Ctrl+C 停止。")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n已停止。")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
