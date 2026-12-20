"""Saytni index.html ga yig'adi: python3 build.py"""
import base64, os
d=os.path.dirname(os.path.abspath(__file__))+'/'
APP='ilova/'
s=open(d+'src.html',encoding='utf-8').read()
P=[('Raqamni tekshirish','Kamera, galereya, qo‘lda',[1,1,1,1]),('Yozuv tafsilotlari','Egasi, asos, ijro ishi, qarz summasi',[1,1,1,0]),('O‘z jurnali','Faqat o‘z tekshiruvlari',[1,1,1,0]),('Umumiy jurnal','Barcha xodimlarning tekshiruvlari',[1,1,0,0]),('Excel bazani yuklash','Fayl va amal qilish muddati',[1,0,0,0]),('Xodimlarni boshqarish','Hisob ochish, bloklash, parol tiklash',[1,0,0,0]),('Rollarni sozlash','Rol berish va huquqlarni o‘zgartirish',[1,0,0,0]),('Xavfsizlik sozlamalari','Urinishlar soni, avtomatik qulf',[1,0,0,0])]
rows=''
for i,(n,dd,v) in enumerate(P):
    rows+=f'<tr><th scope="row"><b>{n}</b><small>{dd}</small></th>'+''.join(f'<td class="y"><span style="transition-delay:{(i*4+j)*35}ms"><svg aria-label="bor"><use href="#i-check"/></svg></span></td>' if x else '<td class="n" aria-label="yo‘q">—</td>' for j,x in enumerate(v))+'</tr>\n'
G=[('kirish','Kirish','Login va parol'),('skaner','Skaner','Raqam ramkada aniqlanadi'),('topildi','Topildi','Bazadagi barcha ustunlar'),('topilmadi','Topilmadi','O‘xshash raqam taklifi'),('jurnal','Jurnal','Har tekshiruv yoziladi'),('boshqaruv','Boshqaruv','Baza, xodimlar, statistika'),('xodimlar','Xodimlar','Hisob, rol, blok'),('rollar','Rollar','8 ta huquq'),('baza','Excel yuklash','Raqam ustuni o‘zi topiladi'),('rus','Uch tilda','O‘zbekcha, Ўзбекча, Русский')]
figs=''.join(f'<figure><div class="ph"><img src="shots/{f}.jpg" alt="Ilova ekrani: {t}" loading="lazy" width="780" height="1688"></div><figcaption>{t}<span>{x}</span></figcaption></figure>' for f,t,x in G)
V=[('skaner','Kamera bilan tekshirish','Uch avtomobil: chiroq, ikki ish, galereya',21),('kirish','Kirish va parol','Xato parol, to‘g‘ri parol, barmoq izi',17),('qolda','Qo‘lda kiritish','Bitta belgi xato — ilova to‘g‘risini topadi',16),('xodimlar','Xodim va rollar','Hisob ochish, rol berish, huquq',24),('baza','Excel baza','Fayl, ustun, muddat, jurnal',17)]
vids=''.join(f'<article class="vcard" data-r><div class="v"><span class="d">{n} s · ovozli</span><video src="videos/{f}.mp4" poster="videos/{f}.jpg" controls playsinline preload="none" aria-label="Video: {t}"></video></div><div class="t"><h3>{t}</h3><p>{x}</p></div></article>' for f,t,x,n in V)
s=s.replace('__APP__',APP).replace('__ROWS__',rows).replace('__FIGS__',figs).replace('__VIDS__',vids).replace('/*B64*/',base64.b64encode(open(d+'baza.xlsx','rb').read()).decode())
open(d+'index.html','w',encoding='utf-8').write(s)
print('sayt/index.html:', len(s), 'bayt')
