#!/usr/bin/env python3
"""Optional LAN gamepad relay. Run on a trusted local network."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import argparse, ipaddress, json, mimetypes, pathlib, queue, secrets, shutil, subprocess, threading, time
from urllib.parse import urlsplit, parse_qs

root = pathlib.Path(__file__).resolve().parents[1]
clients = set()
guard = threading.Lock()
owners = [None] * 4
gauges = [None] * 4
room = str(secrets.randbelow(9000)+1000)

class Relay(BaseHTTPRequestHandler):
    disable_nagle_algorithm = True
    protocol_version = 'HTTP/1.1'

    def log_message(self, *args):
        pass

    def send(self, content=b'', mime='text/plain', code=200):
        self.send_response(code)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(content)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        if content:
            self.wfile.write(content)

    def valid(self):
        return parse_qs(urlsplit(self.path).query).get('party') == [room]

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == '/events' and self.valid():
            self.events()
        elif path == '/join.png' and self.valid():
            self.send(qr, 'image/png')
        elif path == '/' and not self.valid() and self.client_address[0]=='127.0.0.1':
            self.send_response(302)
            self.send_header('Location', '/?party='+room)
            self.send_header('Content-Length','0')
            self.end_headers()
        else:
            name = 'index.html' if path == '/' else path[1:]
            if path in ('/pad/', '/pad/index.html'):
                name = 'pad/index.html'
            elif '/' in name or name.startswith('.') or pathlib.Path(name).suffix not in ('.html', '.ttf', '.css', '.js'):
                return self.send(code=404)
            if not (root/name).is_file():
                return self.send(code=404)
            self.send((root/name).read_bytes(), mimetypes.guess_type(name)[0] or 'application/octet-stream')

    def events(self):
        feed = queue.Queue(maxsize=64)
        self.send_response(200)
        self.send_header('Content-Type','text/event-stream')
        self.send_header('Cache-Control','no-store')
        self.end_headers()
        with guard:
            clients.add(feed)
        try:
            event = {'url':join, 'qr':bool(qr)}
            while True:
                self.wfile.write(('data: '+json.dumps(event)+'\n\n').encode())
                self.wfile.flush()
                try:
                    event=feed.get(timeout=2)
                except queue.Empty:
                    event={'seat':-1}
        except OSError:
            pass
        finally:
            with guard:
                clients.discard(feed)
            self.close_connection=True

    def do_POST(self):
        path=urlsplit(self.path).path
        if path not in ('/pad','/gauges') or not self.valid():
            self.close_connection=True
            return self.send(code=403)
        try:
            n=int(self.headers.get('Content-Length','0'))
            if not 0<n<=200 or self.headers.get('Content-Type')!='application/json':
                raise ValueError()
            data=json.loads(self.rfile.read(n))
            if path=='/gauges':
                if not isinstance(data,list) or len(data)!=4 or not all(
                    isinstance(row,list) and len(row)==12 and all(type(n)==int and 0<=n<=100 for n in row)
                    for row in data):
                    raise ValueError()
                with guard:
                    gauges[:]=data
                return self.send(code=204)
            seat,bits,device=data['seat'],data['bits'],data['device']
            if type(seat)!=int or not 0<=seat<4 or type(bits)!=int or not 0<=bits<16384 or not isinstance(device,str):
                raise ValueError()
        except (ValueError,TypeError,KeyError):
            self.close_connection=True
            return self.send(code=400)
        now=time.monotonic()
        with guard:
            current=owners[seat]
            taken=current and current[0]!=device and now-current[1]<1.4
            if not taken:
                owners[seat]=(device,now)
                for feed in clients:
                    if feed.full():
                        try: feed.get_nowait()
                        except queue.Empty: pass
                    feed.put_nowait({'seat':seat,'bits':bits})
            online=bool(clients)
            gauge=gauges[seat]
        if taken or not online:
            return self.send(code=409 if taken else 503)
        self.send(json.dumps(gauge).encode(),'application/json')

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ip',help='Address to show on TV. Use 127.0.0.1 for loopback only.')
    parser.add_argument('--port',type=int,choices=range(8640,8650),default=8642)
    args=parser.parse_args()
    if not args.ip:
        try:
            if shutil.which('ip'):
                interfaces=json.loads(subprocess.check_output(['ip','-j','-4','addr','show','scope','global']))
                interfaces.sort(key=lambda i:not i['ifname'].startswith(('wl','en','eth')))
                addresses=[addr['local'] for i in interfaces if i['operstate']=='UP' for addr in i['addr_info']]
            else:
                addresses=subprocess.check_output(['hostname','-I'],text=True).split()
            args.ip=next(s for s in addresses if ipaddress.ip_address(s).version==4 and not ipaddress.ip_address(s).is_loopback)
        except (OSError,ValueError,StopIteration,subprocess.CalledProcessError):
            parser.error('Pass --ip with the LAN address of the computer showing the game')
    ip=str(ipaddress.IPv4Address(args.ip))
    join=f'http://{ip}:{args.port}/pad/?party={room}'
    qr=None
    if shutil.which('qrencode'):
        qr=subprocess.run(['qrencode','-o','-','-s','6',join],capture_output=True).stdout
    with ThreadingHTTPServer(('127.0.0.1' if ip=='127.0.0.1' else '0.0.0.0',args.port),Relay) as server:
        print(f'TV     http://127.0.0.1:{args.port}/?party={room}',flush=True)
        print(f'Phones {join}',flush=True)
        try: server.serve_forever()
        except KeyboardInterrupt: pass
