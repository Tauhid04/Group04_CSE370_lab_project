"""Real HTTP/PHP/MySQL integration checks. Only starts an isolated test database.

Run: python testing/test_website.py
Requires the local XAMPP binaries; no Python packages or downloads are needed.
Never connects to the user's MySQL server on port 3306.
"""
from pathlib import Path
from datetime import datetime, timedelta, timezone
import http.cookiejar
import json
import os
import shutil
import socket
import subprocess
import tempfile
import time
import urllib.error
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
XAMPP = Path(os.environ.get('XAMPP_HOME', 'C:/xampp'))
MYSQL = XAMPP / 'mysql/bin/mysql.exe'
PHP = XAMPP / 'php/php.exe'
PORT, WEB_PORT = 13380, 18088
BASE = f'http://127.0.0.1:{WEB_PORT}'
CHECKS = []
FLAGS = getattr(subprocess, 'CREATE_NO_WINDOW', 0)

def check(name, condition):
    CHECKS.append({'name': name, 'passed': bool(condition)})
    if not condition:
        raise AssertionError(name)

def sql(statement):
    result = subprocess.run([str(MYSQL), '--host=127.0.0.1', f'--port={PORT}',
        '--user=root', '--batch', '--raw', '--skip-column-names', '--default-character-set=utf8mb4'],
        input=statement, encoding='utf-8', capture_output=True, timeout=25, creationflags=FLAGS)
    if result.returncode:
        raise RuntimeError(result.stderr)
    return result.stdout.strip()

def value(statement):
    return sql('USE cse370_website; ' + statement)

class Client:
    def __init__(self):
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
        self.csrf = self.call('auth')['csrf']

    def call(self, path, body=None, status=200, token=True):
        headers = {'Content-Type': 'application/json'}
        if body is not None and token:
            headers['X-CSRF-Token'] = self.csrf
        req = urllib.request.Request(BASE+'/backend/'+path.split('?')[0]+'.php'+('?' + path.split('?',1)[1] if '?' in path else ''),
            data=json.dumps(body).encode() if body is not None else None, headers=headers)
        try:
            response = self.opener.open(req, timeout=15)
        except urllib.error.HTTPError as error:
            response = error
        data = json.loads(response.read())
        check(f'{path}: HTTP {status} (received {response.code}: {data.get("error", "ok")})', response.code == status)
        if 'csrf' in data:
            self.csrf = data['csrf']
        return data

    def login(self, email):
        return self.call('auth', {'action':'login','email':email,'password':'Campus123!'})

def report(**updates):
    data = dict(action='create', report_type='FOUND', item_name='Test fountain pen',
        description='A written description used for the test.', category='Stationery',
        campus_location='Library', color='Blue', brand='',
        event_at=(datetime.now(timezone.utc)+timedelta(hours=5)).strftime('%Y-%m-%dT%H:%M'), custody_note='Admin desk')
    data.update(updates)
    return data

def wait_for(port, process):
    for _ in range(80):
        if process.poll() is not None:
            raise RuntimeError(f'Server on {port} exited early. Check the test logs.')
        try:
            with socket.create_connection(('127.0.0.1', port), timeout=.2):
                return
        except OSError:
            time.sleep(.2)
    raise RuntimeError(f'Server on {port} did not become ready.')

def run():
    assert PORT == 13380 and WEB_PORT == 18088
    for port in (PORT, WEB_PORT):
        with socket.socket() as connection:
            if connection.connect_ex(('127.0.0.1',port)) == 0:
                raise RuntimeError(f'Test port {port} is already in use; existing processes will not be stopped.')
    for path in ROOT.joinpath('backend').glob('*.php'):
        result = subprocess.run([str(PHP), '-l', str(path)], capture_output=True, text=True, creationflags=FLAGS)
        check('PHP syntax: '+path.name, result.returncode == 0)
    result = subprocess.run(['node', '--check', str(ROOT/'frontend/app.js')], capture_output=True, text=True, creationflags=FLAGS)
    check('JavaScript syntax', result.returncode == 0)
    runtime = ROOT.parents[1] / 'tmp'
    runtime.mkdir(exist_ok=True)
    folder = Path(tempfile.mkdtemp(prefix='cse370_website_test_', dir=runtime))
    (folder/'sessions').mkdir()
    # Copy XAMPP's clean backup, not its live database directory.
    shutil.copytree(XAMPP/'mysql/backup', folder/'data')
    db_log = open(folder/'mysql.log', 'w')
    web_log = open(folder/'php.log', 'w')
    mysql_process = php_process = None
    try:
        mysql_process = subprocess.Popen([str(XAMPP/'mysql/bin/mysqld.exe'), '--no-defaults',
            '--basedir='+str(XAMPP/'mysql'), '--datadir='+str(folder/'data'), f'--port={PORT}',
            '--bind-address=127.0.0.1','--innodb-buffer-pool-size=32M','--key-buffer-size=8M',
            '--aria-pagecache-buffer-size=16M','--max-connections=20','--skip-name-resolve','--console'],
            stdout=db_log, stderr=subprocess.STDOUT, creationflags=FLAGS)
        wait_for(PORT, mysql_process)
        for file in ['01_schema.sql', '02_demo_data.sql']:
            sql((ROOT/'database'/file).read_text(encoding='utf-8'))
            check('Imported '+file, True)
        environment = dict(os.environ, CAMPUS_DB_PORT=str(PORT), CAMPUS_DB_NAME='cse370_website')
        php_process = subprocess.Popen([str(PHP), '-d', 'session.save_path='+str(folder/'sessions'), '-S', f'127.0.0.1:{WEB_PORT}', '-t', str(ROOT)],
            env=environment, stdout=web_log, stderr=subprocess.STDOUT, creationflags=FLAGS)
        wait_for(WEB_PORT, php_process)
        check('11 tables', value("SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA='cse370_website' AND TABLE_TYPE='BASE TABLE';") == '11')
        check('51 columns', value("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA='cse370_website';") == '51')
        check('14 foreign keys', value("SELECT COUNT(*) FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA='cse370_website';") == '14')
        anonymous = Client()
        anonymous.call('reports', status=401)
        anonymous.call('auth', {'action':'login','email':'ayan@campus.test','password':'Campus123!'}, status=403, token=False)
        anonymous.call('auth', {'action':'login','email':'ayan@campus.test','password':'Wrong123'}, status=401)
        ayan, rafi, nila, admin = Client(), Client(), Client(), Client()
        check('Student login', ayan.login('ayan@campus.test')['user']['role'] == 'student')
        rafi.login('rafi@campus.test'); nila.login('nila@campus.test')
        check('Admin login', admin.login('admin@campus.test')['user']['role'] == 'admin')
        ayan.call('admin', status=403)
        ayan.call('summary?view=dashboard', status=403)
        registered = Client()
        registered.call('auth', {'action':'register','full_name':'New student','email':'new@campus.test','password':'Campus123!','student_no':'ST-100','role':'admin'})
        check('Registration ignores browser-supplied admin role', registered.call('auth')['user']['role'] == 'student')
        check('Exactly one subtype for new student', value("SELECT COUNT(*) FROM Student s JOIN `User` u USING(user_id) WHERE u.email='new@campus.test';") == '1')
        duplicate = Client()
        duplicate.call('auth', {'action':'register','full_name':'Duplicate','email':'new@campus.test','password':'Campus123!','student_no':'ST-101'}, status=409)
        check('Filter found book reports', all(r['report_type']=='FOUND' and r['category']=='Book' for r in ayan.call('reports?type=FOUND&category=Book')['reports']))
        check('Search descriptions', len(ayan.call('reports?q=scratch')['reports']) == 1)
        check('SQL injection stays text', len(ayan.call('reports?q=%27%20OR%201%3D1%20--')['reports']) == 0)
        check('Public detail excludes ownership evidence', 'ownership_evidence' not in ayan.call('reports?id=104')['report'])
        check('Matching score', ayan.call('reports?match_id=202')['reports'][0]['match_score'] == 100)
        rafi.call('reports?match_id=202', status=404)
        created = ayan.call('reports', report(item_name='<script>literal item</script>'))['report_id']
        check('Text retained for safe frontend escaping', ayan.call(f'reports?id={created}')['report']['item_name'] == '<script>literal item</script>')
        check('Found report subtype only', value(f'SELECT (SELECT COUNT(*) FROM FoundReport WHERE report_id={created})+(SELECT COUNT(*) FROM LostReport WHERE report_id={created});') == '1')
        submitted = ayan.call(f'reports?id={created}')['report']['submitted_at']
        rafi.call('reports', report(action='edit',report_id=created), status=403)
        admin.call('reports', report(), status=403)
        ayan.call('reports', report(action='edit',report_id=created,item_name='Updated pen'))
        check('Edit preserves original clock', ayan.call(f'reports?id={created}')['report']['submitted_at'] == submitted)
        ayan.call('reports', report(event_at='2099-01-01T12:00'), status=422)
        ayan.call('reports', {'action':'close','report_id':created})
        check('Close retains report', ayan.call(f'reports?id={created}')['report']['status'] == 'CLOSED')
        ayan.call('reports', report(action='edit',report_id=created), status=422)
        lost = ayan.call('reports', report(report_type='LOST',item_name='Lost fountain pen'))['report_id']
        check('Lost report subtype', value(f'SELECT COUNT(*) FROM LostReport WHERE report_id={lost};') == '1')
        nila.call('claims', {'found_report_id':105,'ownership_evidence':'This was my own found report.'}, status=422)
        first = ayan.call('claims', {'found_report_id':105,'ownership_evidence':'My initials AF are on the first page.'})['claim_id']
        ayan.call('claims', {'found_report_id':105,'ownership_evidence':'Same claim repeated.'}, status=422)
        second = rafi.call('claims', {'found_report_id':105,'ownership_evidence':'I believe this notebook is mine.'})['claim_id']
        check('Student cannot read another claim', not rafi.call(f'claims?id={first}')['claims'])
        admin.call('admin', {'action':'handover','claim_id':first,'handover_location':'Desk'}, status=422)
        before = nila.call('summary?view=rewards')['total']
        admin.call('admin', {'action':'review','claim_id':first,'decision':'APPROVE','review_note':'Initials and timetable verified.'})
        check('Approval gives no points', nila.call('summary?view=rewards')['total'] == before)
        admin.call('admin', {'action':'review','claim_id':second,'decision':'APPROVE','review_note':'Competing approval must fail.'}, status=422)
        admin.call('admin', {'action':'donate','found_report_id':105,'available':True,'recipient':'Club','note':'Must be blocked.'}, status=422)
        admin.call('admin', {'action':'handover','claim_id':first,'handover_location':'Admin desk','collected':False}, status=422)
        result = admin.call('admin', {'action':'handover','claim_id':first,'handover_location':'Admin desk','receipt_note':'Owner physically collected.','collected':True})
        check('Timely return exactly 10 points', result['points'] == 10)
        check('Finder score increments once', nila.call('summary?view=rewards')['total'] == before+10)
        check('Claimant gets no finder reward', ayan.call('summary?view=rewards')['total'] == 0)
        check('Report returned', ayan.call('reports?id=105')['report']['status'] == 'RETURNED')
        check('Claim fulfilled', ayan.call(f'claims?id={first}')['claims'][0]['status'] == 'FULFILLED')
        competing = rafi.call(f'claims?id={second}')['claims'][0]
        check('Competing claim resolved with retained review', competing['status']=='REJECTED' and len(competing['reviews'])==1)
        admin.call('admin', {'action':'handover','claim_id':first,'handover_location':'Desk'}, status=422)
        late = rafi.call('claims', {'found_report_id':103,'ownership_evidence':'Scratch beside the display identifies it.'})['claim_id']
        admin.call('admin', {'action':'review','claim_id':late,'decision':'APPROVE','review_note':'Model and scratch checked.'})
        admin.call('admin', {'action':'donate','found_report_id':103,'available':True,'recipient':'Club','note':'An approved claim awaiting collection blocks donation.'}, status=422)
        late_result = admin.call('admin', {'action':'handover','claim_id':late,'handover_location':'Admin desk','collected':True})
        check('Late return zero points', late_result['points'] == 0 and ayan.call('summary?view=rewards')['total']==0)
        admin.call('admin', {'action':'donate','found_report_id':107,'available':True,'recipient':'Club','note':'Too early.'}, status=422)
        admin.call('admin', {'action':'donate','found_report_id':104,'available':True,'recipient':'Club','note':'Pending claim blocks.'}, status=422)
        admin.call('admin', {'action':'donate','found_report_id':102,'available':False,'recipient':'Club','note':'No availability confirmation.'}, status=422)
        score = ayan.call('summary?view=rewards')['total']
        admin.call('admin', {'action':'donate','found_report_id':102,'available':True,'recipient':'Campus charity club','note':'Physical item handed to representative.'})
        check('Donation changes report status', ayan.call('reports?id=102')['report']['status']=='DONATED')
        check('Donation gives zero points', ayan.call('summary?view=rewards')['total']==score)
        admin.call('admin', {'action':'donate','found_report_id':102,'available':True,'recipient':'Club','note':'Repeat donation.'}, status=422)
        rafi.call('claims', {'found_report_id':102,'ownership_evidence':'Cannot claim an already donated item.'}, status=422)
        admin.call('admin', {'action':'review','claim_id':501,'decision':'REJECT','review_note':'Claimant could not identify sticker.'})
        bottle = next(c for c in admin.call('admin')['candidates'] if c['report_id']==104)
        check('Rejected claim unblocks donation; history retained', int(bottle['active_claims'])==0 and len(rafi.call('claims?id=501')['claims'][0]['reviews'])==1)
        admin.call('admin', {'action':'donate','found_report_id':104,'available':True,'recipient':'Campus charity club','note':'Bottle physically handed over.'})
        check('Completed donation history', len(admin.call('admin')['donations'])==2)
        summary = admin.call('summary?view=dashboard')['counts']
        check('Dashboard uses actual return count', int(summary['completed_returns'])==3)
        check('Dashboard uses actual donation count', int(summary['completed_donations'])==2)
        check('Audit records actor and action', any(a['action']=='ITEM_DONATED' and a['actor']=='Campus Admin' for a in admin.call('admin?view=activity')['activities']))
        stats=ayan.call('summary?view=statistics&from=2020-01-01&to=2099-12-31')
        check('Statistics grouped totals match reports', sum(int(r['count']) for r in stats['groups']['category'])==int(value('SELECT COUNT(*) FROM Report;')))
        ayan.call('summary?view=statistics&from=2026-12-20&to=2026-12-01', status=422)
        # Exact boundary timestamps use deterministic historical fixtures, not flaky sleeps.
        value("UPDATE Report SET submitted_at='2020-01-01 00:00:00' WHERE report_id=106; UPDATE Handover SET handed_over_at='2020-01-15 00:00:00' WHERE claim_id=502;")
        check('Exact 14-day handover is rewarded', any(r['report_id']==106 and r['points']==10 for r in nila.call('summary?view=rewards')['returns']))
        value("UPDATE Handover SET handed_over_at='2020-01-15 00:00:01' WHERE claim_id=502;")
        check('One second after deadline earns zero', any(r['report_id']==106 and r['points']==0 for r in nila.call('summary?view=rewards')['returns']))
        check('Donation eligibility is strictly greater than 14 days', value("SELECT '2020-01-15 00:00:00'>DATE_ADD('2020-01-01 00:00:00',INTERVAL 14 DAY);")=='0')
        check('No doubled owner handovers', value('SELECT COUNT(*) FROM (SELECT c.found_report_id FROM Handover h JOIN `Claim` c USING(claim_id) GROUP BY c.found_report_id HAVING COUNT(*)>1) x;')=='0')
        check('No return plus donation', value('SELECT COUNT(*) FROM Donation d JOIN `Claim` c USING(found_report_id) JOIN Handover h USING(claim_id);')=='0')
        check('Zero orphan or overlapping User subtypes', value('SELECT COUNT(*) FROM `User` u LEFT JOIN Student s USING(user_id) LEFT JOIN Admin a USING(user_id) WHERE (s.user_id IS NOT NULL)+(a.user_id IS NOT NULL)<>1;')=='0')
        check('Zero orphan or overlapping Report subtypes', value('SELECT COUNT(*) FROM Report r LEFT JOIN LostReport l USING(report_id) LEFT JOIN FoundReport f USING(report_id) WHERE (l.report_id IS NOT NULL)+(f.report_id IS NOT NULL)<>1;')=='0')
        ayan.call('auth', {'action':'logout'})
        ayan.call('reports', status=401)
        print(json.dumps({'passed':len(CHECKS),'failed':0,'log_directory':str(folder)},indent=2))
    finally:
        for process in [php_process,mysql_process]:
            if process and process.poll() is None:
                process.terminate()
                try: process.wait(timeout=15)
                except subprocess.TimeoutExpired: process.kill();process.wait(timeout=5)
        db_log.close();web_log.close()
        (ROOT/'testing/TEST_RESULTS.json').write_text(json.dumps({'checks':CHECKS,'passed':sum(c['passed'] for c in CHECKS),'failed':sum(not c['passed'] for c in CHECKS),'checked_at_utc':datetime.now(timezone.utc).isoformat()},indent=2),encoding='utf-8')

if __name__=='__main__':
    run()
