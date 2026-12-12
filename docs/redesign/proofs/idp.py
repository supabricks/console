#!/usr/bin/env python3
"""Give the governed console of serve.sh a real identity provider.

  PLATFORM=<platform checkout> WORK=<scratch dir> DATA=<data dir> ./idp.py start
  PLATFORM=<platform checkout> WORK=<scratch dir> DATA=<data dir> ./idp.py restart
  WORK=<scratch dir> ./idp.py stop

Run `start` after `serve.sh start` and `stop` before `serve.sh stop`. It starts
the Keycloak image the platform's own tests pin, over TLS with the platform's
test certificate, with two people (alice and bob) and a random password. It
then tells the running daemon about the provider, makes alice the installation
administrator and restarts the governed console with that provider. `restart`
restarts only the governed console, which reads the console build as it
starts; every browser session ends, because its cookie names change.

Everything it writes goes under WORK/idp. Nothing there is for publishing.
Needs Docker. Fixture only: Keycloak runs in development mode.
"""
import json, os, secrets, shutil, ssl, subprocess, sys, time, urllib.parse, urllib.request
from pathlib import Path

NAME = 'sb-console-spike-idp'
WORK = Path(os.environ['WORK'])
ROOT = WORK / 'idp'
IDP_PORT = os.environ.get('IDP_PORT', '47312')
GOVERNED_PORT = os.environ.get('GOVERNED_PORT', '47311')


def stop():
    subprocess.run(['docker', 'rm', '-f', NAME], capture_output=True)


def console():
    binary = Path(os.environ['PLATFORM']) / 'target/release/supabricks'
    callback = f'http://127.0.0.1:{GOVERNED_PORT}/auth/v1/callback'
    pid = WORK / 'governed.pid'
    if pid.exists():
        subprocess.run(['kill', pid.read_text().strip()], capture_output=True)
        time.sleep(1)
    log = (WORK / 'governed.log').open('w')
    process = subprocess.Popen([str(binary), 'console', '--governed', '--provider', 'keycloak', '--redirect', callback,
                                '--data-dir', os.environ['DATA']], stdout=log, stderr=log, start_new_session=True)
    pid.write_text(str(process.pid))
    subprocess.run([sys.executable, str(Path(__file__).with_name('warm.py')), GOVERNED_PORT], check=True)


def start():
    platform = Path(os.environ['PLATFORM'])
    data = os.environ['DATA']
    binary = platform / 'target/release/supabricks'
    os.umask(0o077)
    ROOT.mkdir(parents=True, exist_ok=True)
    base = f'https://127.0.0.1:{IDP_PORT}'
    issuer = base + '/realms/spike'
    callback = f'http://127.0.0.1:{GOVERNED_PORT}/auth/v1/callback'
    password, secret, admin_password = (secrets.token_urlsafe(32) for _ in range(3))
    audience = dict(name='platform-audience', protocol='openid-connect', protocolMapper='oidc-audience-mapper',
                    config={'included.client.audience': 'platform', 'access.token.claim': 'true'})
    realm = dict(realm='spike', enabled=True, sslRequired='all',
                 clients=[dict(clientId='platform', enabled=True, publicClient=False, secret=secret,
                               standardFlowEnabled=True, directAccessGrantsEnabled=False,
                               redirectUris=[callback], protocolMappers=[audience])],
                 users=[dict(username=user, enabled=True, email=user + '@example.test', emailVerified=True,
                             firstName=user, lastName='Fixture',
                             credentials=[dict(type='password', value=password, temporary=False)])
                        for user in ('alice', 'bob')])
    (ROOT / 'realm.json').write_text(json.dumps(realm))
    (ROOT / 'keycloak.env').write_text(f'KC_BOOTSTRAP_ADMIN_USERNAME=fixture-admin\nKC_BOOTSTRAP_ADMIN_PASSWORD={admin_password}\n')
    for name in ('cert.pem', 'key.pem'):
        shutil.copyfile(platform / 'crates/local/tests/fixtures/identity' / name, ROOT / name)
    for name in ('realm.json', 'cert.pem', 'key.pem'):
        (ROOT / name).chmod(0o644)  # read by the container's own user

    context = ssl.create_default_context(cafile=str(ROOT / 'cert.pem'))
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), urllib.request.HTTPSHandler(context=context))

    def http(url, body=None, token=None):
        headers = {}
        if body is not None:
            body = urllib.parse.urlencode(body).encode()
            headers['Content-Type'] = 'application/x-www-form-urlencoded'
        if token:
            headers['Authorization'] = 'Bearer ' + token
        with opener.open(urllib.request.Request(url, body, headers), timeout=10) as reply:
            return json.load(reply)

    image = json.loads((platform / 'e2e/native/iam/pins.lock.json').read_text())['keycloak']['image']
    stop()
    subprocess.run(['docker', 'run', '-d', '-p', f'127.0.0.1:{IDP_PORT}:8443', '--name', NAME,
                    '--memory=1g', '--cpus=2', '--pids-limit=256', '--env-file', str(ROOT / 'keycloak.env'),
                    '-v', f'{ROOT}/realm.json:/opt/keycloak/data/import/realm.json:ro',
                    '-v', f'{ROOT}/cert.pem:/tls/cert.pem:ro', '-v', f'{ROOT}/key.pem:/tls/key.pem:ro',
                    image, 'start-dev', '--import-realm', '--http-enabled=false',
                    '--https-certificate-file=/tls/cert.pem', '--https-certificate-key-file=/tls/key.pem',
                    '--hostname=' + base], check=True, capture_output=True)
    deadline = time.monotonic() + 150
    while True:
        try:
            http(issuer + '/.well-known/openid-configuration')
            break
        except Exception:
            if time.monotonic() > deadline:
                raise SystemExit('Keycloak did not start; see: docker logs ' + NAME)
            time.sleep(2)
    token = http(base + '/realms/master/protocol/openid-connect/token',
                 dict(grant_type='password', client_id='admin-cli', username='fixture-admin', password=admin_password))['access_token']
    subject = http(base + '/admin/realms/spike/users?username=alice', token=token)[0]['id']

    def admin(command):
        path = ROOT / 'request.json'
        path.write_text(json.dumps(command))
        result = subprocess.run([str(binary), 'identity', 'admin', '--request-file', str(path), '--data-dir', data],
                                capture_output=True, text=True, timeout=40)
        path.unlink()
        if result.returncode:
            raise SystemExit('identity admin refused ' + command['action'] + ': ' + result.stderr.strip())
        return json.loads(result.stdout)

    admin(dict(action='configure', provider='keycloak', config=dict(
        issuer=issuer, client_id='platform', client_secret=secret,
        introspection_url=issuer + '/protocol/openid-connect/token/introspect',
        redirects=[callback], ca_pem=(ROOT / 'cert.pem').read_text())))
    admin(dict(action='bootstrap', issuer=issuer, subject=subject, label='alice'))

    console()
    (ROOT / 'fixture.json').write_text(json.dumps(dict(issuer=issuer, password=password, people=['alice', 'bob'])))
    print('provider ' + issuer)
    print(f'governed http://127.0.0.1:{GOVERNED_PORT}/auth/v1/console   (alice or bob; password in {ROOT}/fixture.json)')


if __name__ == '__main__':
    {'start': start, 'restart': console, 'stop': stop}.get(sys.argv[1] if len(sys.argv) > 1 else '', lambda: sys.exit('usage: idp.py start|restart|stop'))()
