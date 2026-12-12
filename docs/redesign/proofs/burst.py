#!/usr/bin/env python3
"""Phase 0 proof 0.9: the governed console's start-up fault, without a browser.

  ./burst.py <port> <connections> <seconds between connections>

Opens the connections to the governed console, sends one GET on each and keeps
them open, as a browser does. Prints how many got no answer within 4 seconds,
then each connection's time to first byte in milliseconds, or 'none'.
"""
import socket, sys, threading, time
port, n, spacing = int(sys.argv[1]), int(sys.argv[2]), float(sys.argv[3])
request = f'GET /auth/v1/console HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nConnection: keep-alive\r\n\r\n'.encode()
answered = [None] * n
socks = []
def one(i):
    s = socket.create_connection(('127.0.0.1', port)); socks.append(s)
    s.settimeout(4); started = time.monotonic(); s.sendall(request)
    try:
        answered[i] = round((time.monotonic() - started) * 1000) if s.recv(16) else 'closed'
    except socket.timeout:
        answered[i] = 'none'
threads = []
for i in range(n):
    t = threading.Thread(target=one, args=(i,)); t.start(); threads.append(t)
    if spacing: time.sleep(spacing)
for t in threads: t.join()
print(sum(1 for a in answered if a == 'none'), answered)
for s in socks: s.close()
