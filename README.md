# نبض — لعبة تفاعلية أوفلاين

تطبيق Android أصلي مبني بـ **React Native CLI**، من دون Expo. يتيح اختيار اللعبة الزرقاء أو الزهرية، واستيراد ملف بيانات مستقل لكل لون. تُقرأ ملفات Excel/CSV/TSV/JSON على الجهاز، وتُحفظ البيانات محليًا لتعمل اللعبة لاحقًا بلا إنترنت. لا تُرسل أي عبارة إلى خادم، ولا توجد صور.

## المتطلبات

- Node.js 22 أو أحدث وnpm.
- JDK 21.
- Android SDK Command-line Tools، ومنصة Android API 37، وBuild Tools 37.0.0.
- NDK 27.1.12297006 وCMake 3.22.1.
- لا يلزم تثبيت Gradle عالميًا؛ `android/gradlew` ينزّل إصدار المشروع المحدد (Gradle 9.4.1) عند أول بناء.

على Linux، اضبطي `ANDROID_HOME` و`ANDROID_SDK_ROOT` على مجلد SDK وأضيفي `platform-tools` و`cmdline-tools/latest/bin` إلى `PATH`. بعد تنزيل SDK وقبول تراخيصه، ثبتي الاعتماديات:

```bash
npm install
```

يُثبّت محلل Excel من حزمة SheetJS الرسمية 0.20.3 على CDN، بدل إصدار npm القديم 0.18.5. يحتاج التنزيل إلى الإنترنت وقت إعداد المشروع فقط؛ قراءة الملفات واللعب يجريان محليًا بعد تثبيت التطبيق.

## التشغيل على Android

وصّلي جهاز Android مع تفعيل USB debugging أو شغّلي محاكيًا، ثم نفّذي:

```bash
npm run android
```

لإنشاء APK تصحيح قابل للتثبيت:

```bash
cd android
./gradlew assembleDebug
```

يُحفظ الناتج في `android/app/build/outputs/apk/debug/app-debug.apk`. يحتاج **أول بناء** إلى الإنترنت لتنزيل Gradle واعتماديات البناء؛ بعد تثبيت التطبيق واستيراد الملفين، تعمل اللعبة نفسها دون اتصال.

لإنشاء APK من نوع Release للتثبيت والاختبار:

```bash
cd android
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
```

يُحفظ في `android/app/build/outputs/apk/release/app-release.apk`. هذه النسخة تستهدف هواتف ARM64 الحديثة ولا تعمل على أجهزة 32 بت أو معمارية x86. يوقّعها الإعداد الحالي بمفتاح Debug للتجربة على الجهاز؛ يلزم مفتاح إصدار خاص قبل النشر العام.

## صيغة ملف Excel

أنشئي ورقة تحتوي الأعمدة التالية، ويمكن تغيير أسماء بعض الأعمدة إلى المرادفات الموضحة في شاشة الاستيراد:

| العمود | القيمة |
|---|---|
| `input_type` | `SHORT_TAP` أو `LONG_PRESS` أو `SWIPE` |
| `min_level` | الحد الأدنى للمستوى (0–100) |
| `max_level` | الحد الأعلى للمستوى (0–100) |
| `data_string` | العبارة التي ستُعرض، وتُقرأ كما هي |

يمكن استخدام `intensity` بدل النطاق: `LOW` (0–25)، `MODERATE` (26–50)، `INTENSE` (51–75)، أو `PEAK` (76–100). يدعم التطبيق ملفات `.xlsx` و`.xls` و`.csv` و`.tsv` و`.json`، ويستخدم أول ورقة في ملف Excel.

يوجد قالب فارغ قابل للتحرير في `templates/game-data-template.csv`.

## سلوك المستوى الافتراضي

- `SHORT_TAP`: +3.
- `LONG_PRESS`: +8.
- `SWIPE`: −5.

يُحدّث المستوى أولًا ويُحصر بين 0 و100، ثم يُبحث عن الصف الذي يطابق نوع الفعل ومستوى اللعبة الجديد. القيم الافتراضية موضّحة داخل التطبيق وقابلة للتخصيص لاحقًا في المصدر.

## تحقق سريع

```bash
npm test -- --runInBand
npx tsc --noEmit
```
