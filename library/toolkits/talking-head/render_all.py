"""Step 5: check template variety across plans, then render every scene (in parallel).

usage: python3 render_all.py WORKDIR [-j 3] [--only 2,5,7] [--check]
Each plan WORKDIR/plans/sNN.py declares MAIN = 'Txx' and ACCENTS = [...].
Rules checked: neighbouring scenes never share MAIN; no MAIN used more than 3 times (T19 punch-in and C1 are exempt).
"""
import sys, os, re, glob, argparse, subprocess, collections
from concurrent.futures import ThreadPoolExecutor

EXEMPT = {'T19', 'C1'}


def read_mains(wd):
    mains = {}
    for p in sorted(glob.glob(os.path.join(wd, 'plans', 's*.py'))):
        n = int(re.findall(r'(\d+)', os.path.basename(p))[-1])
        m = re.search(r"^MAIN\s*(?:,\s*ACCENTS)?\s*=\s*['\"](\w+)['\"]", open(p).read(), re.M)
        mains[n] = (m.group(1) if m else None, p)
    return mains


def check(mains):
    problems = []
    ns = sorted(mains)
    for a, b in zip(ns, ns[1:]):
        if mains[a][0] and mains[a][0] == mains[b][0] and mains[a][0] not in EXEMPT:
            problems.append('scenes %d and %d both use %s' % (a, b, mains[a][0]))
    cnt = collections.Counter(v[0] for v in mains.values() if v[0] and v[0] not in EXEMPT)
    problems += ['%s used %d times (max 3)' % (k, c) for k, c in cnt.items() if c > 3]
    problems += ['scene %d has no MAIN declared' % n for n, v in mains.items() if not v[0]]
    return problems


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('workdir'); ap.add_argument('-j', type=int, default=3)
    ap.add_argument('--only', default=''); ap.add_argument('--check', action='store_true')
    a = ap.parse_args()
    mains = read_mains(a.workdir)
    probs = check(mains)
    print('templates:', ' '.join('%d:%s' % (n, mains[n][0]) for n in sorted(mains)))
    for p in probs:
        print('VARIETY:', p)
    if a.check:
        sys.exit(1 if probs else 0)
    only = {int(x) for x in a.only.split(',') if x}
    todo = [mains[n][1] for n in sorted(mains) if not only or n in only]
    os.makedirs(os.path.join(a.workdir, 'out', 'logs'), exist_ok=True)
    env = dict(os.environ, REEL_WORKDIR=os.path.abspath(a.workdir))

    def run(p):
        log = os.path.join(a.workdir, 'out', 'logs', os.path.basename(p) + '.log')
        r = subprocess.run([sys.executable, p], env=env, stdout=open(log, 'w'), stderr=subprocess.STDOUT)
        print(('ok   ' if r.returncode == 0 else 'FAIL ') + os.path.basename(p), flush=True)
        return r.returncode
    with ThreadPoolExecutor(a.j) as ex:
        codes = list(ex.map(run, todo))
    sys.exit(1 if any(codes) else 0)


if __name__ == '__main__':
    main()
