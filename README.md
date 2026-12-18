# موقع سراج — نسخة بمحرر محتوى

الصفحة بتتبني من ملفات `content/*.json`، وصاحب الصفحة يعدّلها من `/admin` على الموبايل.

## الملفات
- `content/site.json` — النصوص (العنوان، الوصف، الفوتر، لينك الواتساب…)
- `content/services.json` — «اللي بعمله»
- `content/prices.json` — الأسعار (جنيه + دينار + اللي بيغيّر السعر)
- `content/pay.json` — وسايل الدفع وبلوك الفاتورة
- `content/work.json` — صور «شغل مختار» و«شغل العملاء»
- `templates/index.html` — قالب الصفحة (فيه الـCSS والماركب، فيه علامات `data-c` و`data-work`)
- `assets/` — الصور والخطوط والفاتورة. الصور الجديدة بتترفع في `assets/img/uploads`
- `admin/` — لوحة التحكم (Decap CMS) + `config.yml`
- `build.js` — بيبني `dist/` من غير أي مكتبات (`node build.js`)
- `netlify.toml` — أمر البناء ومجلد النشر

## التشغيل محلياً
```
node build.js          # يطلع dist/
npx serve dist         # أو أي سيرفر ستاتيك
```

## النشر على Netlify (مرة واحدة)
1. ريبو على GitHub فيه الملفات دي.
2. Netlify → Add new site → Import from GitHub → اختار الريبو. أمر البناء والمجلد جايين من `netlify.toml`.
3. Netlify → Site configuration → Identity → Enable Identity.
4. Identity → Registration → Invite only.
5. Identity → Services → Git Gateway → Enable.
6. Identity → Invite users → اكتب إيميله. هيجيله لينك، يكتب باسورد، وبعدها يدخل `/admin` من الموبايل.

بعد كده أي تعديل بيعمله في `/admin` بيتحفظ في الريبو، و Netlify بيعيد البناء تلقائياً في نص دقيقة.

## بدايل
- لو بقى عنده حساب GitHub ومتربط: بدّل `backend` في `admin/config.yml` لـ`name: github` + `repo`، وخلاص.
- لو عايز محرر أسهل على الموبايل: Sveltia CMS بديل متوافق مع نفس `config.yml` (بيحتاج GitHub OAuth، مش بيدعم Git Gateway).

## ملاحظات
- لو صفحة `/admin` فتحت على شاشة بيضاء أو رسالة خطأ، يعني `admin/config.yml` فيه مشكلة.
- صفحة الفاتورة (`invoice.html`) لسه ملف ثابت ومش داخلة في المحرر.
- الصور القديمة في `assets/img/`، والجديدة في `assets/img/uploads/` — الكود بيحوّل المسارين لـ`/img/...` وقت البناء.
