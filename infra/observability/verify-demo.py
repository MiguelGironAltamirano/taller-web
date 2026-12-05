"""Verify an already running isolated Compose demo; optionally exercise outage/recovery.

Uses Python's standard library and Docker CLI. Does not read or publish credentials.
"""
import argparse
import datetime as dt
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request


def get(url):
    with urllib.request.urlopen(url, timeout=5) as response:
        return json.load(response)


def wait_for(check, description, timeout=120):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        try:
            result = check()
            if result:
                print(description, flush=True)
                return result
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            pass
        time.sleep(5)
    raise RuntimeError(f'Timed out: {description}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--project', default='taller-web-acceptance')
    parser.add_argument('--app', default='http://localhost:8090')
    parser.add_argument('--prometheus', default='http://localhost:9090')
    parser.add_argument('--jaeger', default='http://localhost:16686')
    parser.add_argument('--exercise-alert', action='store_true', help='Stop and restart ONLY this isolated demo backend')
    parser.add_argument('--output', default='infra/observability/results/demo-verification.json')
    args = parser.parse_args()
    docker = shutil.which('docker') or str(Path(os.environ['LOCALAPPDATA']) / 'Programs/DockerDesktop/resources/bin/docker.exe')
    backend = f'{args.project}-backend-1'
    prometheus = f'{args.project}-prometheus-1'
    report = {'checkedAt': dt.datetime.now(dt.timezone.utc).isoformat(), 'project': args.project, 'checks': {}}
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)

    def cli(*command):
        return subprocess.check_output([docker, *command], text=True, encoding='utf-8', errors='replace', timeout=45)

    def query(expression):
        data = get(args.prometheus + '/api/v1/query?' + urllib.parse.urlencode({'query': expression}))
        assert data['status'] == 'success', data
        return data['data']['result']

    def up():
        return any(r['value'][1] == '1' for r in query('up{job="servicios"}'))

    try:
        report['docker'] = cli('version', '--format', '{{.Server.Version}}').strip()
        report['health'] = get(args.app + '/healthz')
        with urllib.request.urlopen(args.app + '/api/v1/system/info', timeout=10) as response:
            trace_id = response.headers.get('X-Trace-Id', '')
            report['system'] = json.load(response)
        assert re.fullmatch('[0-9a-f]{32}', trace_id), 'Missing HTTP trace ID'
        report['traceId'] = trace_id
        wait_for(up, 'Authenticated Prometheus scrape is UP')
        report['targets'] = get(args.prometheus + '/api/v1/targets')['data']['activeTargets']
        report['checks']['authenticatedScrape'] = True
        status = cli('exec', backend, 'bash', '-c',
                     "exec 3<>/dev/tcp/127.0.0.1/8080; printf 'GET /actuator/prometheus HTTP/1.0\\r\\nHost: localhost\\r\\n\\r\\n' >&3; head -n 1 <&3").strip()
        assert '401' in status, status
        report['unauthenticatedMetricsStatus'] = status
        report['checks']['metricsRequireAuthentication'] = True
        metrics = query('http_server_requests_seconds_count{job="servicios"}')
        assert metrics, 'No HTTP metrics'
        report['httpMetricSeries'] = len(metrics)
        report['checks']['httpMetrics'] = True
        report['queries'] = {}
        for expression in [
            'sum(rate(http_server_requests_seconds_count{job="servicios"}[5m]))',
            'sum(rate(http_server_requests_seconds_count{job="servicios",status=~"5.."}[5m])) or vector(0)',
            'histogram_quantile(0.95, sum by (le) (rate(http_server_requests_seconds_bucket{job="servicios"}[5m])))',
            'sum(jvm_memory_used_bytes{job="servicios"})',
        ]:
            report['queries'][expression] = query(expression)
        trace = wait_for(lambda: get(args.jaeger + '/api/traces/' + trace_id).get('data'), 'Matching HTTP trace arrived in Jaeger')
        assert trace[0]['traceID'] == trace_id and trace[0]['spans']
        report['trace'] = trace[0]
        report['checks']['matchingHttpTrace'] = True
        logs = cli('logs', '--since', '10m', backend)
        events = []
        for line in logs.splitlines():
            try:
                event = json.loads(line)
            except json.JSONDecodeError:
                continue
            if trace_id in line and event.get('message', '').startswith('HTTP '):
                events.append(event)
        assert events, 'HTTP trace not correlated with structured logs'
        report['correlatedLogs'] = events
        report['checks']['structuredLogsCorrelated'] = True
        report['ruleValidation'] = cli('exec', prometheus, 'promtool', 'check', 'rules', '/etc/prometheus/alerts.yml').strip()
        assert '3 rules found' in report['ruleValidation']
        rules = get(args.prometheus + '/api/v1/rules')['data']['groups']
        report['rules'] = rules
        assert sum(len(g['rules']) for g in rules) == 3
        assert all(r['health'] == 'ok' for g in rules for r in g['rules'])
        report['checks']['threeHealthyAlertRules'] = True
        # Inspect an unauthorized request without emitting any token or password.
        try:
            urllib.request.urlopen(args.app + '/api/v1/me', timeout=10)
            raise AssertionError('Expected an unauthorized response')
        except urllib.error.HTTPError as error:
            assert error.code == 401
            report['unauthorizedTraceId'] = error.headers.get('X-Trace-Id')
            report['checks']['unauthorizedRequestDiagnosable'] = bool(report['unauthorizedTraceId'])
        assert report['checks']['unauthorizedRequestDiagnosable']
        unauthorized_id = report['unauthorizedTraceId']
        report['unauthorizedTrace'] = wait_for(lambda: get(args.jaeger + '/api/traces/' + unauthorized_id).get('data'), 'Unauthorized request can be located in Jaeger')[0]
        unauthorized_logs = []
        for line in cli('logs', '--since', '5m', backend).splitlines():
            if unauthorized_id in line:
                try:
                    event = json.loads(line)
                except json.JSONDecodeError:
                    continue
                if 'status=401' in event.get('message', ''):
                    unauthorized_logs.append(event)
        assert unauthorized_logs, 'Unauthorized request could not be located in structured logs'
        report['unauthorizedLogs'] = unauthorized_logs
        if args.exercise_alert:
            assert args.project == 'taller-web-acceptance', 'Outage is restricted to the isolated acceptance project'
            started = dt.datetime.now(dt.timezone.utc).isoformat()
            print('Starting controlled outage of the isolated backend', flush=True)
            try:
                cli('stop', '--time', '10', backend)
                wait_for(lambda: any(r['value'][1] == '0' for r in query('up{job="servicios"}')), 'Scrape outage detected')
                def firing():
                    alerts = get(args.prometheus + '/api/v1/alerts')['data']['alerts']
                    return [a for a in alerts if a['labels'].get('alertname') == 'BackendMetricsUnavailable' and a['state'] == 'firing']
                report['incident'] = {'startedAt': started, 'alert': wait_for(firing, 'BackendMetricsUnavailable is FIRING', timeout=180)}
            finally:
                cli('start', backend)
            wait_for(up, 'Backend metrics recovered', timeout=150)
            wait_for(lambda: get(args.app + '/healthz').get('status') == 'UP', 'Application health recovered')
            wait_for(lambda: not any(a['labels'].get('alertname') == 'BackendMetricsUnavailable' for a in get(args.prometheus + '/api/v1/alerts')['data']['alerts']), 'Outage alert cleared')
            report['incident']['recoveredAt'] = dt.datetime.now(dt.timezone.utc).isoformat()
            report['checks']['controlledAlertAndRecovery'] = True
        report['passed'] = True
    except Exception as error:
        report['passed'] = False
        report['error'] = str(error)
        raise
    finally:
        output.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
        print(f'Evidence saved to {output}', flush=True)


if __name__ == '__main__':
    main()
