#!/usr/bin/env python3
"""Take the governed console's start-up fault before a test does.

  ./warm.py <port>

Just after it starts, the governed console can leave one of several
connections that arrive together without an answer (proof 0.9). This waits
until the console answers, then opens three bursts of eight connections and
closes them, so that a stranded connection is one of these and not a
browser's. It makes the fault rare in a test run; it does not remove it.
"""
import socket, sys, threading, time

port = int(sys.argv[1])
request = f'GET /auth/v1/console HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nConnection: keep-alive\r\n\r\n'.encode()


def one(unanswered):
    try:
        with socket.create_connection(('127.0.0.1', port), timeout=2) as sock:
            sock.settimeout(2)
            sock.sendall(request)
            sock.recv(16)
    except socket.timeout:
        unanswered.append(1)
    except OSError:
        pass


deadline = time.monotonic() + 20
while True:
    try:
        socket.create_connection(('127.0.0.1', port), timeout=1).close()
        break
    except OSError:
        if time.monotonic() > deadline:
            sys.exit(f'nothing is listening on {port}')
        time.sleep(0.1)
stranded = 0
for _ in range(3):
    unanswered = []
    threads = [threading.Thread(target=one, args=(unanswered,)) for _ in range(8)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    stranded += len(unanswered)
print(f'warmed up; {stranded} connection(s) went unanswered')
