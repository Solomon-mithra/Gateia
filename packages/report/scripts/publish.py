"""Publish a verified Engineer Bench result to GitHub and Cloudflare, then verify the live evidence."""

import argparse
import json
import os
import subprocess
import tempfile
import time
from pathlib import Path
from urllib.request import Request, urlopen

from snapshot import OUTPUT, ROOT, collect, update

REPO = ROOT.parents[1]
DATA = OUTPUT.relative_to(REPO)
SITE = 'https://smallmodelsbenchmark.com'


def git(directory, *args):
    return subprocess.check_output(['git', *args], cwd=directory, text=True).strip()


def node_env():
    env = os.environ.copy()
    # A non-interactive Python process can inherit an older default Node from nvm.
    nvm = Path(env.get('NVM_DIR', Path.home() / '.nvm')) / 'versions/node'
    bins = [p.parent for p in nvm.glob('v24.*/bin/node')]
    if bins:
        env['PATH'] = str(max(bins, key=lambda p: p.parent.stat().st_mtime)) + os.pathsep + env['PATH']
    return env


def validate(directory):
    env = node_env()
    for args in (
        ['ci', '--no-audit', '--no-fund', '--prefer-offline'],
        ['test', '-w', '@gateia/report'],
        ['run', 'build', '-w', '@gateia/report'],
    ):
        subprocess.run(['npm', *args], check=True, cwd=directory, env=env)


def publish(incoming):
    # Only build origin/main and the data change. Never stage the user's working tree.
    git(REPO, 'fetch', 'origin', 'main')
    base = git(REPO, 'rev-parse', 'origin/main')
    with tempfile.TemporaryDirectory(prefix='gateia-') as tmp:
        checkout = Path(tmp) / 'report'
        git(REPO, 'worktree', 'add', '--detach', str(checkout), base)
        try:
            expected = update(incoming, checkout / DATA)
            validate(checkout)
            if git(checkout, 'status', '--porcelain', '--', str(DATA)):
                git(
                    checkout,
                    'commit',
                    '--only',
                    '-m',
                    'data: publish graded engineering results',
                    '--',
                    str(DATA),
                )
                git(checkout, 'push', 'origin', 'HEAD:refs/heads/main')
                print('Pushed', git(checkout, 'rev-parse', '--short', 'HEAD'), flush=True)
            else:
                print('Results already on main. Refreshing Cloudflare.', flush=True)
            commit = git(checkout, 'rev-parse', 'HEAD')
            if git(checkout, 'ls-remote', 'origin', 'refs/heads/main').split()[0] != commit:
                raise SystemExit('The main branch advanced during publication. Retry with the saved evidence.')
            # Upload only the static pages built from this verified snapshot.
            subprocess.run(
                ['npm', 'run', 'deploy:built', '-w', '@gateia/report'],
                cwd=checkout, check=True, env=node_env(),
            )
        finally:
            git(REPO, 'worktree', 'remove', '--force', str(checkout))
    # Follow the release only when the checkout was already on the unmodified base.
    if (
        git(REPO, 'branch', '--show-current') == 'main'
        and not git(REPO, 'status', '--porcelain')
        and git(REPO, 'rev-parse', 'HEAD') == base
        and git(REPO, 'rev-parse', 'origin/main') != base
    ):
        git(REPO, 'merge', '--ff-only', 'origin/main')
    return expected


def fetch_public(url):
    headers = {'User-Agent': 'SmallModelsBenchmark/1.0 (+https://smallmodelsbenchmark.com/about/)'}
    return urlopen(Request(url, headers=headers), timeout=15)


def verify(expected, incoming):
    requested = {m['tag'].lower() for m in incoming['models']}
    targets = [m for m in expected['models'] if m['tag'].lower() in requested]
    deadline = time.monotonic() + 300
    issue = 'waiting for the new dataset'
    while time.monotonic() < deadline:
        try:
            with fetch_public(SITE + '/results.json') as response:
                live = json.load(response)
            if live['tasks'] == expected['tasks'] and all(
                m in live['models'] for m in expected['models']
            ):
                for model in targets:
                    url = SITE + '/models/' + model['id'] + '/'
                    with fetch_public(url) as page:
                        if ('datetime="' + model['started'] + '"').encode() not in page.read():
                            raise ValueError('Model page out of date at ' + url)
                print('Verified', len(live['models']), 'live models at', SITE)
                for model in targets:
                    print(SITE + '/models/' + model['id'] + '/')
                return
        except (OSError, ValueError, KeyError) as error:
            issue = str(error)
        time.sleep(5)
    raise SystemExit(
        'Benchmark deployment unverified (' + issue + '). Check Cloudflare and retry this command.'
    )


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('results', type=Path)
    incoming = collect(parser.parse_args().results.resolve())
    verify(publish(incoming), incoming)
