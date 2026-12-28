# تشغيل الـtick الخارجي للـSEO (Cloudflare Worker)

الفكرة: GitHub أحيانًا بيتجاهل الـcron بتاع `seo-watch` ساعات طويلة (حصل يوم ٢٦ ديسمبر: مفيش run اشتغل من ٠٥:٣٧ ولا ٠٦:١١). الـWorker ده بيبعت طلب كل نص ساعة في نافذة الصبح إن الـwatchdog يقيّم من جديد، فالـwatchdog هو اللي بيقرر يشغّل scan أو لأ. الـWorker نفسه مش بيشغّل scan ولا بيلمس أي حاجة في الريبو.

## ١) اعمل التوكن (GitHub)
1. افتح <https://github.com/settings/personal-access-tokens/new>.
2. **Token name**: `jessica-seo-tick`.
3. **Expiration**: 90 يوم (وحطّ تذكير في التقويم قبل ما يخلص).
4. **Resource owner**: `bishoynabilanis` — **Repository access**: Only select repositories → `jessica`.
5. **Permissions** → Repository permissions → **Actions: Read and write** وبس. سيب كل الباقي No access.
6. **Generate token** وانسخه فورًا (بيظهر مرة واحدة).

## ٢) اعمل الـWorker
1. من <https://dash.cloudflare.com>: **Workers & Pages** → **Create** → **Worker**.
2. سمّيه `jessica-seo-tick` → **Deploy**.
3. **Edit code**، امسح اللي موجود، والصق كل محتوى `worker.js` → **Deploy**.

## ٣) حط التوكن كـSecret
1. في صفحة الـWorker: **Settings** → **Variables and Secrets**.
2. **Add** → Type: **Secret** → Name: `GITHUB_DISPATCH_TOKEN` → Value: التوكن → **Save**.

## ٤) فعّل الـCron
1. **Settings** → **Triggers** → **Cron Triggers** → **Add cron trigger**.
2. القيمة: `*/30 9-14 * * *`. الـCron في Cloudflare بيتنفّذ بتوقيت **UTC**، فالنافذة دي معناها ١١:٠٠–١٦:٣٠ بتوقيت القاهرة و١٣:٠٠–١٨:٣٠ بتوقيت دبي — مش ٩ الصبح لـ٣ العصر.
3. **Add**.

## ٥) اختبر
1. في **Triggers** غيّر الـcron مؤقتًا لـ`*/5 * * * *` واحفظ.
2. افتح **Logs** → **Real-time** واستنى دقيقة.
3. افتح <https://github.com/bishoynabilanis/jessica/actions/workflows/seo-watchdog.yml>: لازم يظهر run جديد حدثه **workflow_dispatch** والفاعل **bishoynabilanis**.
4. **مهم**: ممكن الـrun يطلع أخضر ووظيفة الإرسال (dispatch) متخطية — ده صح، معناه إن فيه scan حقيقي موجود بالفعل في النافذة. الـtick بيطلب تقييم، مش scan.
5. رجّع الـcron لـ`*/30 9-14 * * *`.

## ملاحظات
- **التكلفة**: صفر. خطة Cloudflare Free، مفيش KV ولا قاعدة بيانات ولا كارت.
- **الأمان**: التوكن مسموح له بس يشغّل/يلغي/يعيد تشغيل workflows في ريبو `jessica`. مش بيقدر يدفع كود ولا يقرأ أسرار الريبو. الـWorker مالوش أي HTTP endpoint، فمحدش يقدر يناديه من بره.
- **لو التوكن انتهى أو اتشال**: الـtick بيرمي خطأ 401 وبيظهر في الـLogs. بدّل الـSecret بتوكن جديد وخلاص.
- **مفيش ازدواجية**: لو الـcron بتاع GitHub اشتغل متأخر بعد ما الـtick شغّل scan، الـguard بتاع `seo-watch` بيشوف العلامة وبيتخطى الـscan.
- **الرجوع**: امسح الـcron trigger أو الـWorker — الريبو مش بيتغير، والـworkflows هتفضل شغالة زي دلوقتي بالظبط.
