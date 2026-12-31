# متجر حناين بوتيك

## الروابط المنشورة
- Firebase: https://hanayen-boutique.web.app
- Netlify: https://hanayen-boutique.netlify.app
- GitHub Pages: https://anwaralbasri.github.io/hanayen-boutique/
- المستودع: https://github.com/anwaralbasri/hanayen-boutique

## تحديث الموقع بعد أي تعديل
```bash
git add . && git commit -m "تحديث" && git push          # GitHub Pages يتحدث تلقائياً
netlify deploy --prod --dir . --no-build                 # Netlify (المجلد مربوط بالموقع)
firebase deploy --only hosting --project hanayen-boutique # Firebase
```

موقع متجر ثابت (HTML + CSS + JavaScript) — ما يحتاج سيرفر ولا قاعدة بيانات، ويشتغل على Firebase وNetlify وGitHub Pages.

## الملفات
| الملف | الوصف |
|---|---|
| `index.html` | الصفحة الرئيسية |
| `css/style.css` | التصميم |
| `js/app.js` | التفاعل: الأقسام، البحث، الفلاتر، السلة، المفضلة، الطلب بالواتساب |
| `js/config.js` | **عدّل هنا** رقم الواتساب والانستغرام والعنوان |
| `data/products.js` | كل المنتجات (الاسم، السعر، الكمية، القسم) من ملف المواد |
| `images/products/` | صور المنتجات (`p{رقم}.webp`) |

## قبل النشر
رقم الواتساب (07857500005) مضبوط بملف `js/config.js`. باقي: رابط الانستغرام والعنوان بنفس الملف.

## النشر

### Firebase Hosting
```bash
npm install -g firebase-tools
firebase login
firebase use --add        # اختار مشروعك أو غيّر الاسم داخل .firebaserc
firebase deploy --only hosting
```

### Netlify
- اسحب المجلد كله على https://app.netlify.com/drop
- أو اربطه بمستودع GitHub — الإعدادات موجودة بـ `netlify.toml`.

### GitHub Pages
```bash
git init && git add . && git commit -m "Hanayen store"
git branch -M main
git remote add origin https://github.com/USERNAME/hanayen-store.git
git push -u origin main
```
بعدها من GitHub: **Settings → Pages → Deploy from branch → main / root**.

## تغيير صورة منتج
بدّل الملف `images/products/p{رقم المنتج}.webp` بصورة جديدة بنفس الاسم.

## بكجات "السعر عند الطلب"
المنتج اللي عنده `"ask":1` بملف `data/products.js` ينعرض بدون سعر وبزر واتساب. حتى يصير ينباع عادي، حط السعر بـ `p` والكمية بـ `q` واحذف `"ask":1`.

## لوحة الطلبات

`admin.html` — الطلبات تنحفظ بـ Firestore (مجموعة `orders`) وتطلع باللوحة مباشرة.

- لإضافة مدير: Firebase Console ← Firestore ← مجموعة `admins` ← مستند جديد، الـ ID مالته هو الإيميل بحروف صغيرة. بعدها الشخص يفتح `admin.html` ويختار "أول مرة؟ سوّي حساب" ويأكد إيميله.
- قواعد الحماية بملف `firestore.rules`، وترفع بـ `firebase deploy --only firestore`.
