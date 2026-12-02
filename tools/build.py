# Genera la versión de un solo archivo (TIDELIGHT_un_archivo.html) incrustando los scripts.
# Uso:  python tools/build.py
import os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(ROOT, 'index.html'), encoding='utf-8-sig').read()

def inline(m):
    path = os.path.join(ROOT, m.group(1))
    code = open(path, encoding='utf-8-sig').read()
    if '</script' in code.lower():
        raise SystemExit('El script %s contiene "</script" y no puede incrustarse' % path)
    return '<script>/* %s */\n%s\n</script>' % (m.group(1), code)

out, n = re.subn(r'<script src="([^"]+)"[^>]*></script>', inline, src)
dst = os.path.join(ROOT, 'TIDELIGHT_un_archivo.html')
open(dst, 'w', encoding='utf-8', newline='\n').write(out)
print('Incrustados %d scripts -> %s (%d KB)' % (n, dst, os.path.getsize(dst) // 1024))
