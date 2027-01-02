# كيف تضيف واجبًا جديدًا (HA2، HA3، …)

لا يحتاج أي واجب جديد كودًا جديدًا. يكفي **ملف أسئلة** و**صور** و**صوت**.

---

## الطريقة السهلة

أرسل لي هذه الملفات في المحادثة، وأنا أجهّز الباقي:

1. **ملف الأسئلة** بصيغة GIFT، بنفس شكل الواجب الأول.
2. **الصور:** ملف ZIP، بأسماء مثل `HA2_01_…jpg`، مع جدول يقول أي صورة لأي سؤال.
3. **ملف الصوت المدموج**، مع جدول ترتيب المقاطع.
4. **سطر مساعدة بالدارجة** لكل جزء (Teil).

أعيد لك ثلاثة أشياء:
- ملف `lektion.sql`
- مجلد `bilder`
- مجلد `audio`

ثم تقوم بالخطوات الثلاث في الأسفل.

---

## الخطوات في Supabase (تقوم بها أنت، 5 دقائق)

1. **الأسئلة:**
   - في Supabase، افتح **SQL Editor** ثم **New query**.
   - الصق محتوى `lektion.sql` واضغط **Run**.
   - يظهر الواجب مباشرة للطلبة. يمكنك تشغيل الملف مرة ثانية لتصحيح خطأ، ولن تضيع نتائج الطلبة.
2. **الصور والصوت:**
   - افتح **Storage** ثم bucket **medien**.
   - أنشئ مجلدًا باسم الواجب، مثل `w1-ha2`.
   - ارفع داخله المجلدين `bilder` و`audio` كما هما.
3. **التجربة:** ادخل بحساب الطالب التجريبي وافتح الواجب.

---

## ما يحدث في الخلفية (للمرجع)

ملفات كل واجب في مجلد خاص **خارج GitHub**، لأن فيها الأجوبة الصحيحة:

```
HA2/
  Sprachweg_HA_W1_Do.gift   ← الأسئلة (Moodle GIFT)
  lektion.json              ← العنوان، الأجزاء، الدارجة، أي صورة وأي صوت لأي سؤال، نص alt بالألمانية
  bilder/                   ← الصور (jpg، عرض 1200 بكسل)
  audio/                    ← المقاطع (mp3)
```

الأمر:

```
python3 tools/lektion.py HA2
```

- **ماذا يفعل:**
  - يقرأ ملف GIFT ويحوّله إلى `lektion.sql`.
  - يتحقق أن كل صورة وكل صوت موجود.
  - يتحقق أن لكل صورة نص alt.
- **أنواع الأسئلة المدعومة:**
  - **الربط (matching):** `=أ -> ب`
  - **الاختيار من متعدد:** `=صحيح ~خطأ`
  - **الكتابة (الإملاء):** `=جواب =جواب2`. التصحيح لا يهتم بالأحرف الكبيرة والصغيرة ولا بالمسافات.
- **الصوت داخل الأسئلة:** `[AUDIO 1]` في نص السؤال تصير مشغّل صوت. الربط بالملفات في `lektion.json` ← `"audio"`.
- **حوار "رتّب":** إذا كانت أسطر الحوار في السؤال بالشكل `A „…“`، يظهر الحوار مرتّبًا بعد الإجابة تلقائيًا. صوته يُضاف في `"audio_danach"`.
- **قواعد الأسماء:**
  - لا تضع جواب الإملاء في اسم أي ملف.
  - الصورة المرجعية للشخصيات (`HA?_00_…`) لا تُرفع.

## أنواع جديدة (منذ تصحيحات HA1)
- **ترتيب الحوار (order):** في `lektion.json` تحت `fragen` اكتب للسؤال: `"typ": "ordnen"` و`"satz_audio": [...]` (ملف صوت لكل جملة، بترتيب الحل). في GIFT يبقى السؤال كما هو: أسطر `A „…“` والجواب الصحيح مثل `=B – A – D – C`.
- **حروف الأبجدية:** `"letters": {"A": "a02_A", …}` داخل `media` من نوع `alphabet`. كل حرف يشغّل ملفه فقط.
- **لا صوت للمتصفح أبدًا:** كلمة أو حرف بلا ملف صوت يظهر بدون زر تشغيل، ويُكتب في `fehlende_audios.txt` عند تشغيل `tools/lektion.py`.
- تقطيع الصوت: `python3 tools/schnitt.py` داخل مجلد الدرس، ويكتب `zeitmarken.json`.
- **ترجمة بالدارجة لكل سؤال (اختيارية):** في `lektion.json` أضف `"darija": {"HA2-T1-1": "…", …}`. تُترجم السؤال فقط، لا الأجوبة. `tools/lektion.py` يذكر الأسئلة التي ليست لها ترجمة.

## Neu ab HA2
- **Fragen ohne GIFT:** `lektion.json` → `"fragen_liste": [...]` (siehe `HA2/make.py` im privaten Ordner). Jede Frage: `id, teil, type, prompt, data, key`, optional `bild, audio, after, mischen`.
- **Typ `multi`:** mehrere Auswahlfelder in einer Frage (`data.fields = [{label, options}]`, `key = [..]`), halber Punkt pro Feld.
- **Flaggen:** `data.flags = {"Marokko": "ma"}` → SVG aus `img/flags/` (keine Emoji).
- **Feedback:** `after.text` (immer nach dem Prüfen), `after.wrong` (nur bei Fehler, z. B. die Regel).
- **Zuordnen** funktioniert per Tippen (links, dann Antwort) – für alle Hausaufgaben.
- **Video ohne Fragen:** `media.optional` + `media.task` → Knopf „Ich habe das Video gesehen“.
- **Schreiben:** `media.type = "write"` (Text an die Lehrkraft, Häkchen-Prüfung, Mustertext nach dem Senden).
- **Mehrere Aufnahmen:** `media.type = "speak"` mit `items: [{slot, de, help, min, max, choose}]`.
- **Unveröffentlicht testen:** `"veroeffentlicht": false` → nur die Lehrkraft sieht die Hausaufgabe (mit Hinweis „مسودة“).

## Video-Übungen (Regel für alle Hausaufgaben)
- Video-Teil: `media = {type:"video", youtube, credit, start, uebungen:[{de, aufgabe, hilfe}]}`.
- Fragen des Video-Teils bekommen `data.uebung` (1, 2, …). Ohne `uebungen` = eine Übung.
- Ablauf: Startbildschirm mit Video → „Los geht’s“ → Übung k von n (Video bleibt oben stehen, Aufgabe fett, „Frage i / n“) → „Du hast x von y Punkten.“ + „Übung wiederholen“.
- `data.alles: true` bei `order`: 1 Punkt nur, wenn die ganze Reihenfolge stimmt.

## KI-Korrektur (Schreiben)
- Edge Function `supabase/functions/korrigiere-text` (Deploy über die Management-API, `verify_jwt=false`, die Funktion prüft den Login selbst).
- Secrets in Supabase: `GEMINI_API_KEY` (aus Google AI Studio, ohne Billing; Groß-/Kleinschreibung egal), `KI_ANBIETER` = `gemini` oder `languagetool`, optional `GEMINI_MODELL` (Standard: gemini-3.1-flash-lite; bei Überlastung werden andere Flash-Modelle probiert). Diagnose für Lehrkräfte: `{"diagnose":true}`.
- Ersatz ohne Schlüssel: LanguageTool (öffentliche API). Höchstens 3 Korrekturen pro Schüler und Aufgabe, Text höchstens 600 Zeichen.
- Texte und KI-Antworten stehen in `submissions` (Spalte `ki`), die Lehrkraft-Ansicht zeigt sie.
- Nach jeder Änderung an CSS/JS: `tools/version.sh` ausführen (Cache der Handys umgehen).
