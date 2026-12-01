#!/usr/bin/env python3
"""手机端（proot/Linux）发布打包：与 tools/build-release.mjs 对齐的 zip + tgz + SHA256SUMS。
差异：Windows 的 Compress-Archive 换成 Python zipfile；其余跳过规则、校验、产物名完全一致。"""
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import zipfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
OUT_DIR = os.path.join(os.path.dirname(ROOT), '03-发布包')
SKIP = {'.git', 'node_modules', '08-备份', 'code-motion', 'docs', '02-文档', '03-发布包'}

ZIP_OUT = os.path.join(OUT_DIR, 'dsh-boot-suite-win.zip')
TGZ_OUT = os.path.join(OUT_DIR, 'dsh-boot-suite.tgz')


def fail(msg):
    print('FAIL ' + msg, file=sys.stderr)
    sys.exit(1)


def validate_pkg(path, label):
    buf = open(path, 'rb').read()
    if len(buf) >= 3 and buf[0] == 0xEF and buf[1] == 0xBB and buf[2] == 0xBF:
        fail(label + ' 的 package.json 带 UTF-8 BOM，DSH 会拒绝加载')
    pkg = json.loads(buf.decode('utf-8'))
    if not pkg.get('version'):
        fail(label + ' 的 package.json 缺少 version')
    return pkg


def collect(src, rel=''):
    out = []
    for name in sorted(os.listdir(src)):
        full = os.path.join(src, name)
        if not rel and name in SKIP:
            continue
        if os.path.isdir(full):
            out.extend(collect(full, os.path.join(rel, name) if rel else name))
        else:
            if name.lower().endswith(('.zip', '.tgz')):
                continue
            out.append((full, os.path.join(rel, name) if rel else name))
    return out


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    pkg = validate_pkg(os.path.join(ROOT, 'package.json'), '源目录')
    version = pkg['version']

    for required in ['lib/index.js', 'lib/splash.js', 'lib/client.js',
                     'lib/assets/default-background.jpg', 'templates',
                     '安装.cmd', 'tools/install.ps1', 'tools/update-apply.ps1']:
        if not os.path.exists(os.path.join(ROOT, required)):
            fail('发布包缺少 ' + required)

    # 对称性保护：lib/tools/test/templates 里不允许夹带归档
    for rel_dir in ['lib', 'tools', 'test', 'templates']:
        abs_dir = os.path.join(ROOT, rel_dir)
        if not os.path.isdir(abs_dir):
            continue
        for base, dirs, files in os.walk(abs_dir):
            for f in files:
                if re.search(r'\.(zip|tgz)$', f, re.I):
                    fail('打包内容里夹带了归档文件（会导致 zip/tgz 不对称）：' + os.path.join(base, f))

    files = collect(ROOT)
    if os.path.exists(ZIP_OUT):
        os.rename(ZIP_OUT, re.sub(r'\.zip$', '', ZIP_OUT) + '-bak-%d.zip' % int(__import__('time').time()))
    with zipfile.ZipFile(ZIP_OUT, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for full, rel in files:
            z.write(full, rel)
    print('ZIP   OK entries=%d size=%d -> %s' % (len(files), os.path.getsize(ZIP_OUT), ZIP_OUT))

    # 回读校验
    with zipfile.ZipFile(ZIP_OUT) as z:
        bad = z.testzip()
        if bad:
            fail('zip 校验失败：' + bad)
        if 'package.json' not in z.namelist():
            fail('zip 内缺 package.json')
        zpkg = json.loads(z.read('package.json').decode('utf-8'))
    if zpkg['version'] != version:
        fail('zip 内版本 %s 与源目录 %s 不一致' % (zpkg['version'], version))

    if os.path.exists(TGZ_OUT):
        os.rename(TGZ_OUT, re.sub(r'\.tgz$', '', TGZ_OUT) + '-bak-%d.tgz' % int(__import__('time').time()))
    pack = subprocess.run(['npm', 'pack', '--silent', '--pack-destination', OUT_DIR],
                          cwd=ROOT, capture_output=True, text=True)
    if pack.returncode != 0:
        fail('npm pack 失败：' + (pack.stderr or pack.stdout))
    name = [l for l in pack.stdout.strip().splitlines() if l.strip()][-1].strip()
    packed = os.path.join(OUT_DIR, name)
    if not os.path.exists(packed):
        fail('npm pack 没有产出 tgz: ' + name)
    shutil.move(packed, TGZ_OUT)
    tsize = os.path.getsize(TGZ_OUT)
    head = open(TGZ_OUT, 'rb').read(2)
    if head != b'\x1f\x8b':
        fail('dsh-boot-suite.tgz 不是合法的 gzip')
    if tsize < 1024 * 1024:
        fail('dsh-boot-suite.tgz 太小（%d B），疑似打包不完整' % tsize)
    print('TGZ   OK version=%s size=%d -> %s' % (version, tsize, TGZ_OUT))

    def sha256(p):
        h = hashlib.sha256()
        with open(p, 'rb') as f:
            for chunk in iter(lambda: f.read(1 << 20), b''):
                h.update(chunk)
        return h.hexdigest()

    sums = '%s  %s\n%s  %s\n' % (sha256(ZIP_OUT), os.path.basename(ZIP_OUT),
                                sha256(TGZ_OUT), os.path.basename(TGZ_OUT))
    open(os.path.join(OUT_DIR, 'SHA256SUMS.txt'), 'w', encoding='utf-8').write(sums)
    print('SHA256SUMS OK -> ' + os.path.join(OUT_DIR, 'SHA256SUMS.txt'))
    print(sums.strip())
    print('RELEASE OK version=%s zip=%d tgz=%d' % (version, os.path.getsize(ZIP_OUT), tsize))


if __name__ == '__main__':
    main()
