import {playwright,CHROMIUM_ARGS,OUT} from '../../../.agents/skills/teardown/paths.mjs'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
const out=OUT+'/crutch/'
const data=JSON.parse(readFileSync(out+'check.json'))
const browser=await playwright().chromium.launch({args:CHROMIUM_ARGS})
const page=await browser.newPage()
const sheet=(n,title,body)=>`<article><header>תכן ביומכני · קב אמה טלסקופי <b>CD–01 &nbsp; / &nbsp; 0${n}</b></header><h1>${title}</h1>${body}<footer>תכן מוקדם ללימוד בלבד &nbsp; • &nbsp; מידות במ״מ &nbsp; • &nbsp; אין להשתמש לייצור או לניסוי באדם</footer></article>`
const html=`<!doctype html><html dir="rtl" lang="he"><meta charset="utf-8"><style>
@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;color:#19384b;font:16px/1.52 Arial,sans-serif}article{width:210mm;height:296mm;padding:14mm 16mm;position:relative;break-after:page}article:last-child{break-after:auto}
header,footer{font-size:14px;border-bottom:2px solid #168a80;padding-bottom:8px;color:#156d68}header b{float:left;direction:ltr}footer{position:absolute;bottom:12mm;right:16mm;left:16mm;border:0;border-top:1px solid #a7c5c4;padding-top:8px}h1{font-size:29px;margin:14px 0}h2{font-size:19px;color:#006e67;margin:18px 0 6px}p{margin:6px 0 12px}table{width:100%;border-collapse:collapse}td,th{padding:7px 10px;border-bottom:1px solid #dbe4e7;text-align:right}th{background:#18394c;color:white}tr:nth-child(odd){background:#edf5f5}
pre{direction:ltr;background:#eff5f6;padding:12px;font:14px/1.55 monospace}
img{width:100%}svg{direction:ltr;width:100%;font:15px Arial;fill:#18394c} article:nth-of-type(3) td{padding:4px 10px}.note{padding:12px;background:#e3f3ef;border-right:4px solid teal}
</style>
${sheet(1,'בחירת תצורה ומנגנון הכוונון',`
<p>המטרה היא להתאים את גובה הידית למשתמש תוך צמצום הפגיעה בחוזק הצינור באזור הכוונון. התצורה הנבחרת משלבת צינור חיצוני מאלומיניום, מוט פנימי חלול, שני כפתורים מנוגדים וקפיץ עלה. הכפתורים יושבים על ציר הכפיפה הניטרלי בעומס המתואר.</p>
<img src="assembly.png">
<h2>חלופות שנשקלו</h2>
<table><tr><th>מנגנון</th><th>יתרון</th><th>מגבלה</th></tr>
<tr><td>כפתורים מנוגדים</td><td>נעילה גאומטרית נראית לעין</td><td>ריכוז מאמצים והצורך בשילוב מלא</td></tr>
<tr><td>חבק חיכוך</td><td>כוונון רציף ללא קדחים</td><td>תלוי בכוח הידוק ובחיכוך</td></tr>
<tr><td>בורג רוחבי ואום</td><td>חיבור פשוט לפירוק</td><td>כוונון איטי וסיכון לאובדן חלקים</td></tr></table>
<h2>בסיס התכן</h2><p>מסת ייחוס 100 ק״ג. גובה הידית נמדד מהרצפה למרכז האחיזה. הכוונון נעשה ללא עומס בתשע דרגות. נדרש לוודא ששני הכפתורים בולטים ושאין החלקה. הנחת חלוקה שווה ביניהם דורשת אימות.</p>`)}
${sheet(2,'שרטוט עקרוני ומידות מרכזיות',`
<svg viewBox="0 0 680 595">
<defs><marker id="d" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto-start-reverse"><path d="M0 0L6 3L0 6Z"/></marker></defs>
<g stroke="#243e50" stroke-width="1.4">
<path d="M60 560H300" /><rect x="175" y="255.2" width="10.56" height="297.6" fill="#d0dbe1"/>
<rect x="173.56" y="44" width="13.44" height="324" fill="#a8bdc8"/>
<rect x="171" y="357" width="18" height="12" fill="#263f50"/>
<path d="M173 539H187L191 560H169Z" fill="#263f50"/>
<rect x="174" y="46" width="55" height="28" fill="#1f726f" rx="5"/>
<rect x="171" y="142" width="80" height="24" rx="6" fill="#243e50"/>
${Array.from({length:9},(_,i)=>`<circle cx="180" cy="${279.2+i*9.6}" r="2" fill="${i===4?'orange':'white'}"/>`).join('')}
<path d="M180 30V575M165 154.4H267M165 317.6H312" stroke-dasharray="6 3" stroke-width=".7"/>
<path d="M64 154.4H165M114 317.6H165M190 44H302M190 368H302" fill="none" stroke-width=".7"/>
<path d="M72 154.4V560M120 317.6V560M292 44V368" fill="none" marker-start="url(#d)" marker-end="url(#d)"/>
</g>
<text x="56" y="365" transform="rotate(-90 56 365)">845</text><text x="109" y="450" transform="rotate(-90 109 450)">505</text><text x="310" y="215" transform="rotate(-90 310 215)">675</text>
<text x="390" y="40">A–A   /   Ø28 × 2.5</text>
<g transform="translate(503 159)"><circle r="84" stroke="#87a0ae" stroke-width="15" fill="none"/><circle r="65" fill="none" stroke="#2c586b" stroke-width="12"/><rect x="-26" y="-94" width="52" height="188" fill="white"/><rect x="-25" y="42" width="50" height="62" fill="#dd973f" rx="4"/><rect x="-25" y="-104" width="50" height="62" fill="#dd973f" rx="4"/><path d="M-124 0H124M0 -120V120" stroke="#243e50" stroke-dasharray="5 4"/></g>
<text x="407" y="299">Ø22 × 2.0   /   2 × Ø7.8</text>
<text x="381" y="356">9 × Ø8 THRU   /   PITCH 20</text>
<rect x="361" y="399" width="288" height="54" fill="#d0dbe1" stroke="#243e50"/>
${Array.from({length:9},(_,i)=>`<circle cx="${391+i*24}" cy="426" r="4.8" fill="white" stroke="#243e50"/>`).join('')}
<path d="M361 460V502M391 460V502M583 460V502M361 490H391M391 490H583" fill="none" stroke="#243e50" marker-start="url(#d)" marker-end="url(#d)"/>
<text x="367" y="521">25</text><text x="449" y="521">8 × 20 = 160</text><text x="209" y="309">A–A</text></svg>
<p>מבט צד בגובה הידית האמצעי. החתך מציג את כיוון הכפתורים ביחס לציר הידית. ההגדלות סכמטיות ובקני מידה שונים. הקדח הראשון במרחק 25 מהקצה התחתון של המעטפת העליונה.</p>
<table><tr><td>מעטפת עליונה</td><td>אורך 675 · קוטר פנימי 23 · תשעה זוגות קדחים</td></tr>
<tr><td>צינור פנימי</td><td>אורך 620 · קוטר פנימי 18 · מרווח קוטרי 1</td></tr>
<tr><td>ידית וחבק</td><td>קוטר אחיזה 34 · אורך אחיזה 120 · פתח פנימי Ø104</td></tr>
<tr><td>גובה וחפיפה</td><td>גובה 765–925 · פסיעה 20 · חפיפה 155–315</td></tr></table>`)}
${sheet(3,'בדיקת חוזק והשוואה מספרית',`
<h2>מקרה עומס וחתך נטו</h2>
<p>מקטע המעטפת שמתחת לידית מיוצג כקורה רתומה בקצה התחתון. מופעלים כוח לחיצה ומומנט עקב אקסצנטריות של 55 מ״מ. חצי ממשקל גוף של 100 ק״ג נותן 490.5 ניוטון. כוח השיא אינו הערך הרגעי 458 ניוטון המופיע בהדמיית הייחוס.</p>
<pre>F = 0.5 × 100 × 9.81 = 490.5 N     M = 26,977.5 N·mm
A = 159.58 mm²     σmax = F/A + M c/I     ny = Sy/σmax
σa = σm = σwalk/2     nf = 1/[Kf (σa/Sf + σm/Su)]</pre>
<table><tr><th>גודל</th><th>קדחים צדיים</th><th>קדחים קדמיים</th></tr>
${[['מומנט התמד, מ״מ⁴','I'],['סיב קיצוני, מ״מ','c'],['מאמץ בהליכה, MPa','stress'],['מאמץ מחישוב נפרד, MPa','numerical'],['בטיחות סטטית נומינלית','staticN'],['בטיחות בעייפות בהליכה','fatigue'],['הסטה, 178 אלמנטים, מ״מ','d1'],['הסטה, 356 אלמנטים, מ״מ','d2']].map(([label,key])=>'<tr><td>'+label+'</td>'+data.map(r=>'<td>'+r[key].toFixed(3)+'</td>').join('')+'</tr>').join('')}
<tr><td>מלוא המשקל · מאמץ, MPa</td><td>52.73</td><td>78.39</td></tr>
<tr><td>מלוא המשקל · בטיחות סטטית</td><td>5.23</td><td>3.52</td></tr></table>
<h2>מה נבדק בחישוב המספרי?</h2>
<p>בממשק חושבו שטח ואינרציה באינטגרציית סימפסון. בבדיקה נפרדת חולק החתך לרצועות ברוחב 0.001 מ״מ. מודל אלמנטי קורה של אוילר־ברנולי כולל שינוי קשיחות לאורך תשעת הקדחים. מאמץ החתך שוחזר ממומנט התגובה. הכפלת מספר האלמנטים שינתה את ההסטה בפחות מ־0.2%. ההתאמה בודקת את מימוש אותו מודל קורה ואינה מאמתת מאמץ מקומי.</p>
<p class="note">בכיוון העומס שנבחר, העברת הקדחים לציר הניטרלי מורידה את המאמץ הנומינלי בכ־33%. בעומס צדי כיוון הכפיפה משתנה, ולכן יש לבדוק גם שימוש אלכסוני.</p>`)}
${sheet(4,'הנחות, סיכונים ותוכנית אימות',`
<h2>נתוני חומר משוערים</h2><p>סגסוגת 6061-T6. ערכי עבודה אופייניים לצורך לימוד בלבד. יש להחליף בערכי מינימום מתעודת החומר והפרופיל שנבחרו בפועל.</p>
<pre>E = 69 GPa    Sy = 276 MPa    Su = 310 MPa
Sf = 96 MPa at 5×10⁸ cycles    Kf = 2.3</pre>
<p>הערכת גודמן מניחה מחזור מאפס עד שיא הליכה ומיישמת את מקדם העייפות הנתון גם על גודל המאמץ הממוצע באופן שמרני. לאלומיניום אין גבול עייפות קבוע. מספר המחזורים הוא נקודת ייחוס לנתון החומר בלבד. אם חוזק העייפות המתוקן הוא 60 מגפ״ס, המקדמים יורדים ל־1.66 ול־1.12.</p>
<h2>העברת כוח בנעילה</h2>
<p>בחלוקה שווה וללא מומנט נוסף, גזירה ממוצעת בכל כפתור בקוטר 7.8 היא 5.13 מגפ״ס בהליכה. לחץ מעיכה מוקרן במעטפת לפי קוטר הכפתור ועובי 2.5 הוא 12.58 מגפ״ס. נשיאה בכפתור אחד מכפילה את שני הערכים. בעומס מלא הם מוכפלים שוב. אין כאן אימות לכפיפת הכפתור, לתכן הקפיץ או לקריעת שפת הקדח.</p>
<h2>השלמות לקראת סקר תכן</h2>
<table><tr><th>סיכון</th><th>בדיקה נדרשת</th></tr>
<tr><td>כניעה וסדיקה בקדח</td><td>מגע תלת־ממדי עם פין ומרווח, עידון רשת והשוואה למדי עיבור</td></tr>
<tr><td>השתחררות הכפתורים</td><td>מהלך לחיצה, כוח קפיץ, שחיקה, חדירת לכלוך ונעילה חלקית</td></tr>
<tr><td>יציבות וקריסה</td><td>עומס נטוי בגובה המרבי, חופש בחיבור, תגובת האמה וחיכוך ברצפה</td></tr>
<tr><td>מגע עם המשתמש</td><td>התאמת חבק ואחיזה, פיזור לחצים, שחרור מהיר ואחיזת הסוליה</td></tr></table>
<h2>מקורות והיקף</h2>
<p>נתוני היסוד מתוך הנחיות התרגיל שצורפו. להצלבת תכונות החומר יש לעיין בגיליון MatWeb עבור Aluminum 6061-T6 / 6061-T651. לתכנון ניסויי קבי אמה יש לבדוק את המהדורה החלה של ISO 11334-1. לא נטענת עמידה בתקן.</p>`)}`
await page.setContent(html.replace("assembly.png","data:image/png;base64,"+readFileSync(out+"assembly.png").toString("base64")))
await page.pdf({path:out+'Crutch-Design.pdf',preferCSSPageSize:true,printBackground:true})
await browser.close()
