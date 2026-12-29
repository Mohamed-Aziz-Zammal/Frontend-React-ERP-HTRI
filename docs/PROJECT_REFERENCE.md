# HTRI ERP — مرجع واجهات React

## 1. كيف نبدأ محادثة جديدة؟

اقرأ تعليمات المشروع ثم [الحالة الحالية](CURRENT_STATE.md) والقسم المعني من هذا الملف. اتبع الخطوات في القسم 6. تجد برومبت أول مهمّة في القسم 7. راجع [دليل التشغيل](../README.md) للفحوص المحلية.

يلخّص هذا الملف قرارات الواجهة. يظلّ كود Django مرجع البيانات والصلاحيات، ويشرح [مرجع الخادم](../../HTRI_ERP/docs/PROJECT_REFERENCE.md) قواعد الحسابات في §6.1 وعقد API في §6.9. عند اختلاف التوثيق والكود، سجّل الفرق قبل بناء الواجهة.

## 2. خريطة المشروع

الهيكل التالي يجمع الملفات الأساسية الحالية والوجهة المقترحة. العلامة (+) تعني أن المجلد لم يُنشأ بعد. تُضاف الملفات عند تنفيذ الشاشة التي تحتاجها.

```text
src/
├── api/
│   ├── client.ts
│   └── errors.ts
├── auth/
│   ├── auth.api.ts
│   ├── auth.types.ts
│   ├── AuthProvider.tsx
│   ├── useAuth.ts
│   ├── ProtectedRoute.tsx
│   ├── permissions.ts
│   ├── sessionTabs.ts
│   └── useSessionActivity.ts
├── app/
│   └── router.tsx
├── layouts/
│   ├── AppLayout.tsx
│   ├── Sidebar.tsx
│   ├── navigation.ts
│   └── workspace.css
├── pages/
│   └── LoginPage.tsx
├── features/
│   └── dashboard/
│       ├── Dashboard.tsx
│       └── data.ts
├── modules/ (+)
│   ├── customers/ (+)
│   ├── logistics/ (+)
│   ├── operations/ (+)
│   ├── fleet/ (+)
│   ├── maintenance/ (+)
│   └── inventory/ (+)
├── App.tsx
├── main.tsx
├── App.css
└── index.css
```

| المسؤولية المطلوبة | مكانها الحالي | قاعدة التطوير |
|---|---|---|
| api/auth.ts | [auth/auth.api.ts](../src/auth/auth.api.ts) | مرّر الطلبات عبر [client.ts](../src/api/client.ts) واحتفظ بمعالجة الأخطاء المركزية. |
| MainLayout وHeader | [AppLayout.tsx](../src/layouts/AppLayout.tsx) | حافظ على الهيكل المشترك. افصل Header عند وجود حاجة واضحة. |
| DashboardPage | [Dashboard.tsx](../src/features/dashboard/Dashboard.tsx) | اجمع المكوّنات المشتركة وافصل محتوى كل دور حين يختلف. |
| AccessDeniedPage | [router.tsx](../src/app/router.tsx) | يعرض الرفض داخل المسار. يمكن استخراج صفحة مستقلّة عند إعادة الاستخدام. |
| صفحات العمل | modules/<domain>/ | اجمع الصفحة والأنواع واستدعاءات API والاختبارات حسب المجال، مثال CustomersPage.tsx وcustomers.api.ts وCustomersPage.test.tsx. |

تبدأ الواجهة من [main.tsx](../src/main.tsx) مع BrowserRouter وAuthProvider. يحدّد App والمسارات ما يظهر بعد التثبّت من الجلسة. تبقى اختبارات كل ميزة بجانبها. لا تستوجب الخريطة نقل الملفات الحالية أو إنشاء نسخ موازية.

## 3. الشاشات التي تعمل اليوم

| المسار | ماذا يرى المستخدم؟ |
|---|---|
| `/login` | صفحة Design C بالبريد وكلمة المرور. يحدد الخادم الحساب والأدوار. |
| `/` و`/dashboard` | لوحة مشتركة تتغيّر بياناتها واختصاراتها حسب الصلاحيات. تعرض أربع بطاقات، رسماً للصفحة الأولى وجدولاً لأوّل خمسة سجلات. |
| `/no-access` | حساب متصل دون مساحة عمل. يمكنه تسجيل الخروج. |
| رابط محمي | يعود المستخدم بعد الدخول إلى وجهة داخلية معروفة. يظهر «Accès refusé» عند غياب الصلاحية. |
| رابط غير معروف | تظهر «Page introuvable». |

تأتي الصلاحيات من [permissions.ts](../src/auth/permissions.ts) وتُعرض عبر [navigation.ts](../src/layouts/navigation.ts). تبقى الجلسة والخروج والمزامنة مسؤولية AuthProvider. لا تجعل قراءة اللوحة أو تحديثها التلقائي إشارة نشاط.

## 4. الهدف لكل دور

الشاشات التخصّصية التالية مقترحة. المسارات الثمانية محجوزة حالياً بصفحات مؤقتة. يُستعمل رابط واحد للوحة وتُحدّد الأولويات حسب العمل، دون تخصيص برمجي لشخص بعينه.

| الدور | الروابط المتاحة حالياً | محتوى اللوحة المقترح |
|---|---|---|
| Agent de saisie · `data_entry` | /customers، /logistics | Clients، Dossiers، Bookings، Conteneurs وربط الحاويات بالحجوزات |
| Planificateur · `planner` | /logistics، /operations، /operations/new | مراجعة الحجوزات والعمليات والتخطيط لعملية جديدة |
| Répartiteur · `dispatcher` | /logistics، /operations، /fleet | متابعة العمليات والمركبات والسائقين |
| Gestionnaire de parc · `fleet_manager` | /fleet، /fleet/monitoring، /maintenance، /inventory | المركبات والصيانة والمخزون ومتابعة الاستهلاك |

عند تعدّد الأدوار تُجمع الروابط دون تكرار. حافظ على اللوحة المشتركة لهذه الحالة وللمستخدم الفائق إلى أن يُعتمد تصميم آخر. لا تمنح صلاحية كتابة اعتماداً على ظهور رابط أو إمكان قراءة المورد.

### هوية Geoplot

استعمل [workspace.css](../src/layouts/workspace.css) وSidebar والشريط العلوي والقائمة المتنقّلة. حافظ على الخطوط المحلية Manrope وDM Sans والألوان والمسافات وشكل البطاقات والجداول. الواجهة بالفرنسية والكود بالإنجليزية. يمكن تحديث ترتيب المحتوى حسب المهمة. نموذج العرض القديم في Downloads مرجع بصري اختياري، ولا تُنقل منه بيانات أو قواعد عمل.

## 5. أول مساحة عمل — زينب

**الحساب** — استعمل الدور الموجود `data_entry`. افصل الحساب الحقيقي عن بيانات الاختبار. تحقّق من وجود الحساب قبل إنشائه عبر إدارة الحسابات المعتمدة، باستعمال اسم المستخدم والبريد المؤكدين، دون صلاحيات إدارة. لا تضع كلمات المرور أو البيانات الشخصية في المستودع أو المحادثة. الحساب الحقيقي لم يُنشأ ضمن هذا التوثيق.

**ترتيب العمل المقترح** — اختيار الحريف أو إدخاله، فتح ملف Dossier مرتبط به، تسجيل Booking للملف، اختيار الحاوية أو إدخالها، ثم ربط الحجز بالحاوية. راجع قواعد إعادة الربط في Django قبل السماح بتغيير علاقة قائمة.

| الشاشة | مورد القراءة النسبي تحت /api/v1/ | ما يحتاجه المستخدم |
|---|---|---|
| Clients | `customers/` | الاسم والرمز والهاتف والبريد والعنوان وتاريخ الإنشاء. ترتيب الاسم ثم المعرّف. |
| Dossiers | `dossiers/` | مرجع الملف والحريف المرتبط به |
| Bookings | `bookings/` | مرجع الحجز ومرجع الملف واسم الحريف |
| Conteneurs | `containers/` | الرقم والنوع والحالة وتاريخ آخر تغيير |
| Affectations | `booking-containers/` | مرجع الحجز ورقم الحاوية ونوعها وحالتها |
| Historique | `container-movements/` | قراءة انتقالات حالة الحاوية |

موارد الجدول متاحة للقائمة والتفصيل بالمعرّف عبر GET. راجع `customers/views.py` و`logistics/views.py` وملفات serializers وpermissions قبل التنفيذ. لا توجد حالياً كتابة لهذه الموارد عبر API. لكل عملية إدخال، حدّد الحقول وقواعد التحقّق وصلاحية الكتابة ثم نفّذ واختبر عقد Django في مهمّة منفصلة قبل ربط النموذج. لا تعرض زراً يوحي بحفظ غير متاح.

**أول تسليم مقترح** — لوحة Agent de saisie تركّز على Clients وDossiers وBookings وConteneurs. استخدم أعداد API الحقيقية، ووضّح نطاق أيّ معاينة. لا تعرض قائمة «الأحدث» دون ترتيب مؤكد. حدّد وجهة كل اختصار وتجنّب توجيهه إلى شاشة فارغة. بعد اعتماد اللوحة، ابدأ بقائمة الحرفاء وبطاقة الحريف ثم عقد الإنشاء.

## 6. طريقة العمل في كل محادثة

1. حدّد دوراً ومهمّة واحدة ومعيار إتمام واضحاً. اقرأ الملفات المرتبطة بالمهمّة فقط بعد التعليمات والحالة. افحص Git في المستودعين.
2. ابدأ من Django. طابق URLs وviews وserializers وpermissions وقواعد الخدمات والاختبارات مع الحاجة. فرّق بين القراءة والكتابة. إن غاب عقد، سجّل المطلوب للـBackend ولا تخترع endpoint.
3. اعرض تصميماً عملياً يبيّن البيانات والأزرار والوجهات والحالات وقائمة الملفات. انتظر موافقة المستخدم على تصميم الشاشة قبل تغيير الكود.
4. بعد الموافقة نفّذ ضمن النطاق. اعتمد pagination الخادم وميّز بين الإجمالي والصفحة الحالية. لا تحوّل بحث الصفحة إلى بحث شامل. استخدم Africa/Tunis للتواريخ، وحافظ على الدقة العشرية.
5. اختبر التحميل والفراغ والأخطاء وإعادة المحاولة ورفض الصلاحية والجلسة المنتهية، والرابط المباشر وتعدّد الأدوار والهاتف. عند الكتابة اختبر أخطاء الحقول وCSRF. استعمل حسابات اختبار معزولة.
6. شغّل فحوص README. حدّث هذا المرجع للسلوك المنجز وCURRENT_STATE.md للمهمّة التالية. عند تعديل الخادم حدّث مرجعه أيضاً. اذكر الفحوص الفعلية والحدود ورسالة Commit لكل مستودع تغيّر. يتولى صاحب المشروع Commit وPush من VS Code.

## 7. برومبت محادثة جديدة — Phase 4 / Step 1

```text
Start HTRI ERP Phase 4, Step 1. Work in S:\ERP. Reply in Tunisian Arabic, use French UI labels and English code. This chat covers one deliverable: the Agent de saisie dashboard for Zineb's workflow.

Read the root and relevant repository AGENTS.md files, Frontend-React-ERP-HTRI/docs/CURRENT_STATE.md and docs/PROJECT_REFERENCE.md (especially sections 4–6). Inspect Git status in both repos. Consult only the relevant parts of HTRI_ERP/docs/PROJECT_REFERENCE.md and verify the actual Django URLs, views, serializers, permissions and business relationships for customers, dossiers, bookings, containers and booking-container links.

First explain in plain language how Zineb will work. Check the existing data_entry account setup process. Ask only for missing non-secret account details if needed. Use a synthetic account for tests. Never request a password in chat, create a real account without explicit authorization, or hardcode a person in React.

Compare the existing dashboard with her needs. Show one visual mockup using the current Geoplot-inspired layout and local styles. Include real API-backed metrics, useful previews and clear destinations. Identify missing screens and write APIs. Do not invent endpoints, write permissions, working shortcuts or production data. Preserve the other roles, multiple roles, superuser and no-access behavior.

Show the focused plan and file list, then wait for my design approval. After approval, finish the dashboard in this chat, test it on desktop and mobile, update the frontend reference and current state, and give me a commit message and a short handoff for a new chat about Clients. No backend edits, new dependencies, commit or push in this task.
```
