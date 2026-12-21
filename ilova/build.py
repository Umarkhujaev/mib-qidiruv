"""Ilovani bitta index.html faylga yig'adi: python3 build.py"""
import base64, json, os
d = os.path.dirname(os.path.abspath(__file__)) + '/'
s = open(d + 'src.html', encoding='utf-8').read()
s = s.replace('<!--THEME-->', open(d + 'theme.css', encoding='utf-8').read())
s = s.replace('<!--SPRITE-->', open(d + 'sprite.svg', encoding='utf-8').read())
s = s.replace('/*I18N*/', open(d + 'i18n.js', encoding='utf-8').read())
cars=json.load(open(d + 'img/cars.json'))
s=s.replace('/*CARS*/[]',json.dumps(cars,ensure_ascii=False))
import base64
s=s.replace('/*B64*/',base64.b64encode(open(d + 'baza.xlsx','rb').read()).decode())
s=s.replace('<script src="ocr.js"></script>','<script>\n'+open(d + 'ocr.js',encoding='utf-8').read()+'\n</script>')
s=s.replace('<script src="app.js"></script>','<script>\n'+open(d + 'app.js',encoding='utf-8').read()+'\n</script>')
open(d + 'index.html', 'w', encoding='utf-8').write(s)
print('ilova/index.html:', len(s), 'bayt')
