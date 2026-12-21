"""MIB Qidiruv: ilova va saytni yig'ib, tayyor veb-sayt papkasini (dist/) yaratadi.

  python3 build_dist.py                      -> dist/ (GitHub Pages yoki istalgan hostingga)
  python3 build_dist.py --only-app-assets X  -> Android APK uchun oflayn fayllar (android/build.sh chaqiradi)
"""
import os, re, shutil, subprocess, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
J = lambda *p: os.path.join(ROOT, *p)

def build():
    subprocess.run([sys.executable, J('ilova', 'build.py')], check=True)
    subprocess.run([sys.executable, J('sayt', 'build.py')], check=True)

def copy_tree(src, dst):
    if os.path.isdir(dst):
        shutil.rmtree(dst)
    shutil.copytree(src, dst)

def app_assets(out):
    """Android uchun: Google Fonts o'rniga ichki shriftlar, tarmoqqa hech qanday so'rov yo'q."""
    os.makedirs(out, exist_ok=True)
    s = open(J('ilova', 'index.html'), encoding='utf-8').read()
    css = open(J('android', 'fonts', 'fonts.css'), encoding='utf-8').read()
    s = re.sub(r'<link rel="preconnect"[^>]*>\s*', '', s)
    s = re.sub(r'<link rel="stylesheet" href="https://fonts.googleapis.com[^>]*>', '<style>' + css + '</style>', s)
    s = s.replace('Prototip: kamera', 'Namoyish ilovasi: kamera').replace('Прототип: камера', 'Демо-приложение: камера')
    s = s.replace('</style>', '.homebar{display:none!important}</style>', 1)
    assert 'googleapis' not in s
    open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(s)
    shutil.copy(J('ilova', 'xlsx.full.min.js'), out)
    copy_tree(J('ilova', 'img'), os.path.join(out, 'img'))
    copy_tree(J('ilova', 'videos'), os.path.join(out, 'videos'))
    copy_tree(J('android', 'fonts'), os.path.join(out, 'fonts'))
    copy_tree(J('ilova', 'ocr'), os.path.join(out, 'ocr'))
    os.remove(os.path.join(out, 'img', 'cars.json'))

def dist():
    out = J('dist')
    for name in os.listdir(out) if os.path.isdir(out) else []:
        if name in ('CNAME', '.nojekyll') or name.endswith('.apk'):
            continue
        p = os.path.join(out, name)
        shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)
    os.makedirs(J('dist', 'ilova', 'img'), exist_ok=True)
    shutil.copy(J('sayt', 'index.html'), out)
    shutil.copy(J('ilova', 'xlsx.full.min.js'), out)
    copy_tree(J('sayt', 'img'), J('dist', 'img'))
    copy_tree(J('sayt', 'shots'), J('dist', 'shots'))
    copy_tree(J('ilova', 'videos'), J('dist', 'videos'))
    a = open(J('ilova', 'index.html'), encoding='utf-8').read().replace('videos/${g.v}', '../videos/${g.v}')
    open(J('dist', 'ilova', 'index.html'), 'w', encoding='utf-8').write(a)
    shutil.copy(J('ilova', 'xlsx.full.min.js'), J('dist', 'ilova'))
    copy_tree(J('ilova', 'ocr'), J('dist', 'ilova', 'ocr'))
    for f in os.listdir(J('ilova', 'img')):
        if f.endswith(('.jpg', '.png')):
            shutil.copy(J('ilova', 'img', f), J('dist', 'ilova', 'img'))
    open(J('dist', '.htaccess'), 'w').write('Options -Indexes\nAddType application/vnd.android.package-archive .apk\n')
    print('dist/ tayyor')

if __name__ == '__main__':
    build()
    if '--only-app-assets' in sys.argv:
        app_assets(os.path.abspath(sys.argv[sys.argv.index('--only-app-assets') + 1]))
    else:
        dist()
